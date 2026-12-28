"""Verify exact Python vs JavaScript inference parity for a fitted smallTalk archive.
usage: parity-talk.py ARCHIVE.zip SHARED_TEXTVSA.zip PACK_DIR INPUT.jsonl [--limit 50]

Loads ARCHIVE.zip (with shared `said` from SHARED_TEXTVSA.zip) in both PyTorch (CPU) and Node.js
(models/textVSA/smalltalk.mjs -> models/common/network.mjs) and checks that every single step's
chosen op and arguments match."""
from pathlib import Path
import argparse, importlib.util, json, subprocess, sys
import numpy as np, torch

here = Path(__file__).resolve().parent
root = here.parents[2]
sys.path.insert(0, str(here.parent))

def load_mod(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def main():
    p = argparse.ArgumentParser()
    p.add_argument('archive', type=Path)
    p.add_argument('shared', type=Path)
    p.add_argument('pack_dir', type=Path)
    p.add_argument('input_jsonl', type=Path)
    p.add_argument('--labels', type=Path, default=root/'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
    p.add_argument('--chunker', type=Path, default=root/'models/textVSA/weights/chunker-i8.sc.gz')
    p.add_argument('--limit', type=int, default=50)
    args = p.parse_args()

    algebra = load_mod('algebra', here/'algebra.py'); sys.modules['algebra'] = algebra
    textvsa = load_mod('textvsa', here/'textvsa.py')
    f = load_mod('mass', here.parent/'mass38/train.py').f

    pack_dir = args.pack_dir.resolve()
    if (pack_dir/'pack-0').is_dir(): pack_dir = pack_dir/'pack-0'
    meta = json.loads((pack_dir/'input4.json').read_bytes())
    menu = {**meta['menu'], 'table': False}
    info, weights = f.unpack(args.archive.resolve())
    assert info['mode'] == 'textVSA' and info['dataset'] == menu['dataset']

    b, _, _ = f.data(pack_dir/'input4', {**info, 'dataset': menu['dataset']}, device='cpu')
    class NoTerms:
        def __getitem__(self, where): return where[:, None][:, :0]
    b.terms = NoTerms()
    with np.load(pack_dir/'input4.npz', allow_pickle=False) as z:
        b.vectors, b.sizes = algebra.bundle(z['atoms'], b.sizes, menu['dim'], device='cpu', references=True)
    said = textvsa.Said(menu, 'cpu')
    said.add(b, pack_dir)
    model = textvsa.written(f.MODELS['wireVSS'])({**menu, 'context': info['context']}, info['roles'])
    said.use_shared(args.shared.resolve(), model)
    model.load_state_dict(weights, strict=False)
    algebra.read_by_links(model)
    model.said = said
    model.eval()

    rows_audit = [json.loads(l) for l in (pack_dir/'input4.jsonl').open()]
    limit = min(args.limit, len(rows_audit))

    # Run Python on every decision prefix of the first `limit` packed rows (teacher-forced prefix = exact same wires JS gets)
    py_preds = {}
    for j in range(limit):
        js = np.array([j])
        a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None])
        whole = b.batch(js)
        L = whole[2].shape[1] - menu['constants']
        places = np.tile(np.arange(L), (1, 1))
        o = algebra.by_dependency(b, j, menu['constants'], said.hidden(b, j))
        places[0, :len(o)] = o
        model.order, model.now = torch.as_tensor(places[a], device='cpu'), whole[4][:, 1]
        said.swapped = 0.
        enc, inp, types, pos, y = said.written(b, js, whole, a)
        model.gone = said.gone
        drawn = rows_audit[j]['drawn']
        sketch_op = menu['ops'].index('tool.draw-sketch')
        with torch.no_grad():
            o_logits, _ = model(model.embed(*enc), inp, types, pos, y[:, 1], None)
            if drawn != 'nothing': o_logits[:, sketch_op] = -1e9
            chosen_ops = o_logits.argmax(-1)
            _, v_logits = model(model.embed(*enc), inp, types, pos, y[:, 1], chosen_ops)
            chosen_args = v_logits.argmax(-1)
        steps = []
        for s_idx in range(len(y)):
            op_id = int(chosen_ops[s_idx])
            op_name = menu['ops'][op_id]
            arg_idx = [int(chosen_args[s_idx, k]) for k in range(len(menu['slots'][op_id]))]
            steps.append({'op': op_name, 'args': arg_idx})
        py_preds[rows_audit[j]['id']] = steps

    # Run JS on the exact same first `limit` rows with the exact same teacher-forced prefixes!
    js_script = r"""
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {loadChunker} from './soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {emptyWorld} from './wireVM-webmeet/wireVMTools/profiling/facts.mjs'
import {openSmallTalk, encodeTalkTurn, talkCallWires, findLiteralWire} from './wireVM-webmeet/models/textVSA/smalltalk.mjs'

const [archivePath, sharedPath, labelsPath, chunkerPath, inputPath, auditPath, limitStr] = process.argv.slice(1)
const limit = Number(limitStr)
const labels = JSON.parse(readFileSync(labelsPath, 'utf8'))
const axes = JSON.parse(readFileSync('sop-llm-dataset/worlds/profiling/discovery/axes.json', 'utf8'))
const wasm = readFileSync('wireVM-webmeet/models/common/assets/kernels.wasm')
const chunker = await loadChunker(readFileSync(chunkerPath), {wasm})
const toBuf = p => Uint8Array.from(readFileSync(p)).buffer
const st = await openSmallTalk({
  item: {name: 'smallTalk', mode: 'textVSA', variant: 'twice'},
  load: async name => name === 'kernels.wasm' ? Uint8Array.from(wasm).buffer : name === 'smallTalk.zip' ? toBuf(archivePath) : toBuf(sharedPath),
  labels, axes, chunker
})
const wanted = new Map(readFileSync(auditPath, 'utf8').split('\n').filter(Boolean).slice(0, limit).map(l => { const r = JSON.parse(l); return [r.id, r] }))
const convs = readFileSync(inputPath, 'utf8').split('\n').filter(Boolean).map(JSON.parse)
const out = {}
for (const conv of convs) {
  let session = {world: emptyWorld(), index: 0, talk: {sinceDraw: 0}}
  const turns = conv.turns ?? []
  for (const [ti, turn] of turns.entries()) {
    const rowId = turns.length > 1 ? `${conv.id}-${ti}` : String(conv.id)
    if (turn.known && typeof turn.known === 'object') {
      const j = [...session.world.journal]
      for (const [f, v] of Object.entries(turn.known)) {
        if (v != null && String(v).trim() && !j.some(x => x.subject === 'user' && x.field === f && x.positive && x.value === String(v)))
          j.push({subject: 'user', category: 'person', field: f, value: String(v), turn: 0, speaker: 'user', positive: true})
      }
      session = {...session, world: {...session.world, journal: j}}
    }
    if (turn.talk !== undefined) session = {...session, talk: {...session.talk, sinceDraw: Number(turn.talk) | 0}}
    if (typeof turn.before === 'string' && turn.before.trim()) session = {...session, talk: {...session.talk, lastQuestion: turn.before.trim()}}
    const audit = wanted.get(rowId)
    if (audit) {
      const encoded = encodeTalkTurn(st.config, session, turn.say, turn.drawn ?? 'nothing', chunker)
      const choose = st.model.begin()
      const steps = []
      for (let k = 0; k <= audit.calls.length; k++) {
        const pred = choose(encoded.enc)
        if (!pred) steps.push({op: null, args: []})
        else {
          const opId = st.config.ops.indexOf(pred.type)
          steps.push({op: pred.type, args: st.config.slots[opId].map(slot => encoded.enc.handles.indexOf(pred.args[slot]))})
        }
        if (k < audit.calls.length) encoded.enc.add(talkCallWires(k + 1, audit.calls[k]))
      }
      out[rowId] = steps
    }
    const nextJ = [...session.world.journal]
    for (const pair of (turn.facts ?? [])) {
      const [f, v] = Array.isArray(pair) ? pair : [pair?.field, pair?.value]
      if (f && v) nextJ.push({subject: 'user', category: 'person', field: f, value: String(v), turn: session.index, speaker: 'user', positive: true})
    }
    session = {
      index: session.index + 2,
      world: {...session.world, journal: nextJ},
      talk: {topic: turn.topic, lastAct: turn.act, lastMove: turn.move, lastField: turn.move === 'ask' ? turn.field : null, lastQuestion: turn.move === 'ask' ? turn.field : null, sinceDraw: (turn.drawn ?? 'nothing') === 'changed' ? 0 : session.talk.sinceDraw + 1}
    }
  }
}
console.log(JSON.stringify(out))
"""
    res = subprocess.run(
        ['node', '--input-type=module', '-e', js_script,
         str(args.archive.resolve()), str(args.shared.resolve()), str(args.labels.resolve()),
         str(args.chunker.resolve()), str(args.input_jsonl.resolve()), str(pack_dir/'input4.jsonl'), str(limit)],
        cwd=str(root.parent), capture_output=True, text=True
    )
    if res.returncode != 0:
        raise RuntimeError(f'JS parity helper failed ({res.returncode}):\n{res.stderr}')
    js_preds = json.loads(res.stdout)

    total_rows, exact_rows, total_steps, exact_steps, mismatches = 0, 0, 0, 0, []
    for rid, py_steps in py_preds.items():
        js_steps = js_preds[rid]
        assert len(py_steps) == len(js_steps), (rid, len(py_steps), len(js_steps))
        total_rows += 1
        row_ok = True
        for k, (ps, js_s) in enumerate(zip(py_steps, js_steps)):
            total_steps += 1
            if ps == js_s: exact_steps += 1
            else:
                row_ok = False
                if len(mismatches) < 5: mismatches.append({'id': rid, 'step': k, 'py': ps, 'js': js_s})
        if row_ok: exact_rows += 1

    print(json.dumps({
        'rows': total_rows, 'exactRows': exact_rows,
        'steps': total_steps, 'exactSteps': exact_steps,
        'mismatches': mismatches
    }, indent=2))
    assert exact_rows == total_rows, f'Parity mismatch: {mismatches}'

if __name__ == '__main__':
    main()
