"""verify-chunker-pack.py OUT_DIR WEIGHTS [N=300]:
Prove wire-by-wire equivalence between packed textVSA training inputs (input4.npz + links.npz + said.npz)
and the live page path (syntacticChunker from raw row.say + models/textVSA/words.mjs + network.mjs) across N rows
sampled from all packed folders in OUT_DIR."""
import hashlib, json, os, subprocess, sys
from pathlib import Path
import numpy as np, torch

here = Path(__file__).resolve().parent
root = here.parents[2]
sys.path.insert(0, str(here))
sys.path.insert(0, str(here.parent))
import algebra

def sha_int32(vec):
    return hashlib.sha256(np.rint(vec).astype('<i4').tobytes()).hexdigest()[:16]

def main():
    out_dir = Path(sys.argv[1]).resolve()
    weights = Path(sys.argv[2]).resolve()
    target_n = int(sys.argv[3]) if len(sys.argv) > 3 else 300
    shown = out_dir / 'shown-words.json'

    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained('distilbert-base-uncased', local_files_only=True)
    vocab = sorted(tok.get_vocab(), key=tok.get_vocab().get)
    vocab_path = out_dir / '.verify-vocab.json'
    vocab_path.write_text(json.dumps(vocab, ensure_ascii=False, separators=(',', ':')))

    # Collect rows across all 7 folders: full (whole + parts + remark + courtesy), absent, repaired, remarks-back, know, old-back, old.
    folders = ['full', 'absent', 'repaired', 'remarks-back', 'know', 'old-back', 'old']
    quotas = {'full': 90, 'absent': 35, 'repaired': 35, 'remarks-back': 35, 'know': 35, 'old-back': 35, 'old': 35}
    picked = []
    for name in folders:
        packs_dir = out_dir / 'packs' / name
        rows_dir = out_dir / name
        packs = sorted(packs_dir.glob('pack-*'))
        want = quotas.get(name, 35)
        got = 0
        for pd in packs:
            if got >= want: break
            lane = pd.name.split('-', 1)[1]
            raw_by_id = {json.loads(l)['id']: json.loads(l) for l in (rows_dir / f'rows-{lane}.jsonl').open()}
            packed_ids = [json.loads(l)['id'] for l in (pd / 'input4.jsonl').open()]
            # Prefer a mix of whole, parts, remarks, courtesy, and history rows
            step = max(1, len(packed_ids) // max(1, want - got))
            indices = list(range(0, len(packed_ids), step))[:want - got]
            # For full, make sure we include part rows (-p0, -p1, ...) and courtesy/remark rows
            if name == 'full':
                parts_idx = [i for i, rid in enumerate(packed_ids) if '-p' in rid]
                wholes_idx = [i for i, rid in enumerate(packed_ids) if '-w' in rid]
                indices = (wholes_idx[::max(1, len(wholes_idx)//45)][:45] + parts_idx[::max(1, len(parts_idx)//45)][:45])[:want - got]
            for j in indices:
                rid = packed_ids[j]
                picked.append((name, pd, j, raw_by_id[rid]))
                got += 1
    picked = picked[:target_n]
    assert len(picked) == target_n, f'Only found {len(picked)} rows, wanted {target_n}'

    # Run live-wire-dump.mjs on all picked rows (passing raw rows; live-wire-dump runs chunker fresh from row.say)
    proc = subprocess.run(
        ['node', '--import', str(here / 'hooks.mjs'), str(here / 'live-wire-dump.mjs'), str(weights), str(shown), str(vocab_path)],
        input='\n'.join(json.dumps(r, ensure_ascii=False) for _, _, _, r in picked) + '\n',
        capture_output=True, text=True, check=True, cwd=str(root),
        env={**os.environ, 'WEBMEET_EXECUTION': '20', 'WEBMEET_CHUNKER': str(weights), 'OMP_NUM_THREADS': '1'}
    )
    live_by_id = {json.loads(l)['id']: json.loads(l) for l in proc.stdout.splitlines() if l.strip()}
    vocab_path.unlink(missing_ok=True)

    # Precompute places vectors exactly as textvsa.py Said.__init__ does
    MOST = 2048
    by_pack = {}
    for item in picked:
        by_pack.setdefault((item[0], item[1]), []).append((item[2], item[3]))

    checked = exact = 0
    total_wires = total_visible = total_gone = total_live_source = 0
    per_folder = {}
    diffs = []
    places_cache = {}

    for (folder, pd), items in by_pack.items():
        menu = json.loads((pd / 'input4.json').read_bytes())['menu']
        S, dim = menu['constants'], menu['dim']
        if dim not in places_cache:
            code = lambda names: algebra.atoms_of([algebra.seed_of(n) for n in names], dim).astype(np.float32)
            places_cache[dim] = np.concatenate((code(['rposition']) * code([f'vPLACE {k}' for k in range(MOST)]),
                                                code(['rpause']) * code(['vbefore', 'vafter'])), axis=0)
        places = places_cache[dim]
        said_meta = json.loads((pd / 'said.json').read_text())
        assert said_meta.get('noLiveSource') is True, f'{pd}/said.json missing noLiveSource=True'

        with np.load(pd / 'input4.npz', allow_pickle=False) as z:
            wire, gold, lens, types = z['wire'], z['gold'], z['lens'], z['types']
            sizes, offset, atoms, edges, memory = z['sizes'], z['offset'], z['atoms'], z['edges'], z['memory']
        with np.load(pd / 'links.npz', allow_pickle=False) as lz:
            lsizes, ledges = lz['sizes'], lz['edges']
        with np.load(pd / 'said.npz', allow_pickle=False) as sz:
            s = {k: sz[k] for k in sz.files}

        # Bundle all wires of this pack via algebra.bundle on CPU (exact same function whole.py uses!)
        vectors, b_sizes = algebra.bundle(atoms, sizes, dim, device='cpu', references=True)
        vectors = vectors.numpy().astype(np.float32)
        b_sizes = b_sizes.astype(np.int32)
        starts = np.cumsum(lens) - lens
        lstarts = np.cumsum(lsizes) - lsizes
        at_map = np.full(len(s['gone']), -1, np.int32)
        at_map[s['cell']] = np.arange(len(s['cell']))
        placed = np.cumsum(s['many'], dtype=np.int64) - s['many']
        begun = np.cumsum(s['pieces'], dtype=np.int64) - s['pieces']
        first_pos = {}
        for g in gold:
            r_idx = int(g[0])
            if r_idx not in first_pos: first_pos[r_idx] = int(g[1])

        for j, row in items:
            live = live_by_id[row['id']]
            st = int(starts[j])
            L0 = first_pos[j] + 1
            gone_arr = s['gone'][st:st + L0]
            row_wires = wire[st:st + L0]
            ls, ln = int(lstarts[j]), int(lsizes[j])
            agree = ledges[ls:ls + ln]
            agree_by_cell = {}
            for src, dst, role in agree.tolist():
                agree_by_cell.setdefault(src, []).append([S + dst, role])

            # Build by_dependency over initial L0 wires with gone stripped (exact same as algebra.by_dependency + live)
            need = [0] * L0
            used = [[] for _ in range(L0)]
            pack_cells = []
            for c in range(L0):
                w = int(row_wires[c])
                if gone_arr[c]:
                    pack_cells.append({'c': c, 'gone': True, 'type': int(types[w])})
                    continue
                vec = vectors[w].copy()
                cnt = int(b_sizes[w])
                k = int(at_map[st + c])
                pcs, wts = [], []
                if k >= 0:
                    p0, pm = int(placed[k]), int(s['many'][k])
                    if pm:
                        vec += places[s['place'][p0:p0 + pm].astype(np.int64)].sum(axis=0)
                        cnt += pm
                    t = int(s['text'][k])
                    b0, bn = int(begun[t]), int(s['pieces'][t])
                    pcs = s['piece'][b0:b0 + bn].tolist()
                    wts = s['weight'][b0:b0 + bn].tolist()
                raw_edges = edges[offset[w]:offset[w + 1]].tolist() + agree_by_cell.get(c, [])
                kept_edges = sorted([e for e in raw_edges if not (e[0] >= S and gone_arr[e[0] - S])])
                for to in {e[0] - S for e in kept_edges if e[0] >= S and e[0] - S != c}:
                    need[c] += 1
                    used[to].append(c)
                pack_cells.append({'c': c, 'gone': False, 'type': int(types[w]), 'count': cnt,
                                   'vsa': sha_int32(vec), 'pcs': pcs, 'wts': wts, 'edges': kept_edges})
            import heapq
            ready = [c for c in range(L0) if not gone_arr[c] and need[c] == 0]
            heapq.heapify(ready)
            pack_order = []
            while ready:
                c = heapq.heappop(ready)
                pack_order.append(c)
                for u in used[c]:
                    need[u] -= 1
                    if need[u] == 0: heapq.heappush(ready, u)

            # Compare packed vs live wire-by-wire!
            row_ok = True
            err = None
            if L0 != live['L'] or int(memory[j]) != live['world']:
                row_ok = False; err = f"shape L0={L0}/{live['L']} world={int(memory[j])}/{live['world']}"
            elif pack_order != live['order']:
                row_ok = False; err = f"order differs (len {len(pack_order)} vs {len(live['order'])})"
            else:
                for pc, lc in zip(pack_cells, live['cells']):
                    if pc['gone'] != lc['gone'] or pc['type'] != lc['type']:
                        row_ok = False; err = f"cell {pc['c']} gone/type {pc['gone']}/{lc['gone']} {pc['type']}/{lc['type']}"; break
                    if not pc['gone']:
                        if pc['count'] != lc['count'] or pc['vsa'] != lc['vsa']:
                            row_ok = False; err = f"cell {pc['c']} vsa/count {pc['count']}/{lc['count']} {pc['vsa']}/{lc['vsa']}"; break
                        if pc['pcs'] != lc['pcs'] or (len(pc['wts']) and max(abs(a-b) for a,b in zip(pc['wts'], lc['wts'])) > 1e-6):
                            row_ok = False; err = f"cell {pc['c']} pieces/weights mismatch"; break
                        if pc['edges'] != lc['edges']:
                            row_ok = False; err = f"cell {pc['c']} edges {pc['edges']} vs {lc['edges']}"; break

            checked += 1
            exact += int(row_ok)
            total_wires += L0
            total_gone += int(gone_arr.sum())
            total_visible += L0 - int(gone_arr.sum())
            total_live_source += live['liveSourceCount']
            pf = per_folder.setdefault(folder, [0, 0])
            pf[0] += int(row_ok); pf[1] += 1
            if not row_ok and len(diffs) < 10:
                diffs.append((folder, row['id'], row['say'][:60], err))

    print(json.dumps({
        'checkedRows': checked,
        'exactRows': exact,
        'totalWires': total_wires,
        'visibleWires': total_visible,
        'goneWires': total_gone,
        'liveSourceStripped': total_live_source,
        'perFolder': {k: f'{v[0]}/{v[1]}' for k, v in per_folder.items()},
        'diffs': diffs,
    }, indent=2))
    assert exact == checked, f'Mismatch on {checked - exact} rows'

if __name__ == '__main__':
    main()
