"""Pack labelled smallTalk conversations (JSONL) into a textVSA training pack using syntacticChunker (no reader).
usage: pack-talk.py INPUT.jsonl OUT_DIR [--labels LABELS.json] [--chunker CHUNKER.sc.gz] [--overwrite]

Writes OUT_DIR/pack-0/{input4.npz, input4.json, input4.jsonl, words.jsonl, said.npz, said.json, stats.json}.
Rows with an argument whose text is not in the message are left out and counted."""
from collections import Counter
from pathlib import Path
import argparse, importlib.util, json, shutil, subprocess, sys
import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[2]
sys.path.insert(0, str(here.parent))
from fit import digest
from common.training.batches import bind, read, request

def load_textvsa():
    spec = importlib.util.spec_from_file_location('textvsa', here/'textvsa.py')
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def main():
    p = argparse.ArgumentParser(description='Pack smallTalk JSONL conversations for whole.py')
    p.add_argument('input', type=Path)
    p.add_argument('out', type=Path)
    p.add_argument('--labels', type=Path, default=root/'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
    p.add_argument('--chunker', type=Path, default=root/'models/textVSA/weights/chunker-i8.sc.gz')
    p.add_argument('--axes', type=Path, default=root.parent/'sop-llm-dataset/worlds/profiling/discovery/axes.json')
    p.add_argument('--overwrite', action='store_true')
    args = p.parse_args()

    pack_dir = args.out.resolve()/'pack-0'
    if pack_dir.exists():
        if args.overwrite: shutil.rmtree(pack_dir)
        else: raise SystemExit(f'{pack_dir} already exists (pass --overwrite to replace)')
    pack_dir.mkdir(parents=True, exist_ok=True)
    audit = pack_dir/'input4.jsonl'
    words = pack_dir/'words.jsonl'

    conversations = [json.loads(line) for line in args.input.open() if line.strip()]
    cmd = ['node', str(here/'pack-talk.mjs'),
           '--labels', str(args.labels.resolve()),
           '--chunker', str(args.chunker.resolve()),
           '--axes', str(args.axes.resolve()),
           '--audit', str(audit),
           '--words', str(words)]

    dropped = Counter()
    total_turns = 0
    memory = []
    with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as child:
        header = read(child)
        menu = header['config']
        keys = {'[0,[[0,0,0]],[]]': 0}
        for s in header['constants']: keys[s] = len(keys)
        assert len(keys) == 1 + menu['constants']
        wires, gold, lens = [], [], []
        for conv in conversations:
            data = request(child, conv)
            total_turns += data.get('turns', 0)
            dropped.update(data.get('dropped', {}))
            if data.get('empty'): continue
            memory.extend(data['memory'])
            remap = np.fromiter((keys.setdefault(s, len(keys)) for s in data['symbols']), np.int32)
            wires.append(remap[data['ids']])
            labels_arr = np.array(data['gold'], np.int32)
            labels_arr[:, 0] += len(lens)
            gold.append(labels_arr)
            lens.extend(data['lens'])
        assert lens, f'No packable smallTalk rows (dropped={dict(dropped)})'
        types, sizes, edges, offset, pairs = [], [], [], [0], []
        for s in keys:
            kind, features, links = json.loads(s)
            types.append(kind); sizes.append(len(features))
            edges.extend(links); offset.append(len(edges))
            pairs.extend(features)
        pairs = np.array(pairs, dtype=np.uint32)
        sizes = np.array(sizes, dtype=np.int32)
        vectors = bind(child, pairs, np.cumsum(sizes) - sizes, menu['dim'])
        child.stdin.close()
        if child.wait(): raise RuntimeError('pack-talk.mjs failed')

    arrays = dict(
        wire=np.concatenate(wires), gold=np.concatenate(gold), lens=np.array(lens, np.int32),
        dev=np.zeros(len(lens), bool), types=np.array(types, np.int32), sizes=sizes,
        offset=np.array(offset), terms=pairs[:, 2], vectors=vectors,
        edges=np.array(edges, np.int64).reshape(-1, 2), atoms=pairs[:, :2],
        memory=np.array(memory, np.int64)
    )
    np.savez_compressed(pack_dir/'input4.npz', **arrays)
    # Build said.npz using the exact textvsa.py prepare() function.
    textvsa = load_textvsa()
    _, said_rows, without_words, texts_not_found = textvsa.prepare(pack_dir)
    info = dict(
        menu=menu, input='input4', talk=True,
        source=digest(args.input.resolve()), labels=digest(args.labels.resolve()),
        chunker=args.chunker.name, trace=digest(audit),
        conversations=len(conversations), turns=total_turns, rows=len(lens),
        decisions=int(len(arrays['gold'])),
        dropped=dict(dropped), droppedTotal=int(sum(dropped.values())),
        withoutWords=without_words, textsNotFound=texts_not_found
    )
    (pack_dir/'input4.json').write_text(json.dumps(info, indent=2) + '\n')
    print(json.dumps({k: v for k, v in info.items() if k != 'menu'}, indent=2), flush=True)

if __name__ == '__main__':
    main()
