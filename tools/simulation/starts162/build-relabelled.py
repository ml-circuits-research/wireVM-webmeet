#!/usr/bin/env python3
"""Scan all 7 v42 row folders, write runs/v46/replaced.txt, and write all rows of replaced
parents into runs/v46/relabelled-raw/raw-{0..7}.jsonl for Node executor verification.

Non-explicit-drawing calls: tool.frame-*, tool.profile-*, tool.knowledge-*, tool.identity-*, tool.draw-sketch.
- Pure draw/reply turn in a replaced parent: kept as-is.
- Pure non-draw turn: relabelled to [{'type': 'tool.dialog-reply', 'args': {'choice': 'speech.ack', 'source': 'user'}}].
- Mixed turn (non-draw + explicit tool.draw-*): strip non-draw calls, keep explicit tool.draw-* (and tool.dialog-*).
  (Re-executed & verified in Node via verify-relabelled.mjs.)
"""
import glob
import json
from collections import Counter
from pathlib import Path

ROOT = Path('/home/salboaie/work/sopworlds/wireVM-webmeet')
OUT_DIR = ROOT / 'runs/v46'
RAW_DIR = OUT_DIR / 'relabelled-raw'
RAW_DIR.mkdir(parents=True, exist_ok=True)

FOLDERS = ['full', 'old', 'old-back', 'r28/rows', 'absent', 'repaired', 'remarks-back']
NON_DRAW_PREFIXES = ('tool.frame-', 'tool.profile-', 'tool.knowledge-', 'tool.identity-')
NON_DRAW_EXACT = {'tool.draw-sketch'}
DELEGATE = [{'type': 'tool.dialog-reply', 'args': {'choice': 'speech.ack', 'source': 'user'}}]
LANES = 8

def is_non_draw(op: str) -> bool:
    return op.startswith(NON_DRAW_PREFIXES) or op in NON_DRAW_EXACT

def main():
    # Pass 1: find all parents with ANY non-drawing call
    replaced = set()
    total_seen = 0
    for fol in FOLDERS:
        files = sorted(glob.glob(str(ROOT / f'runs/v42/{fol}/rows-*.jsonl')))
        for fn in files:
            with open(fn, 'r', encoding='utf-8') as f:
                for line in f:
                    r = json.loads(line)
                    total_seen += 1
                    calls = r.get('calls', [])
                    if any(is_non_draw(c['type']) for c in calls):
                        replaced.add(r.get('parent') or r['id'])
    replaced_sorted = sorted(replaced)
    (OUT_DIR / 'replaced.txt').write_text('\n'.join(replaced_sorted) + '\n', encoding='utf-8')
    print(f'Pass 1: scanned {total_seen} rows across {len(FOLDERS)} folders; found {len(replaced_sorted)} replaced parents', flush=True)

    # Pass 2: emit all rows of replaced parents, relabelled, across 8 lanes
    # Deduplicate exact row ids in case a row appears in more than one folder (keep last folder order)
    # Wait: check if any row id duplicates exist across folders within replaced parents!
    stats = Counter()
    seen_ids = {}
    # First count duplicate ids in replaced parents
    outs = [open(RAW_DIR / f'raw-{i}.jsonl', 'w', encoding='utf-8') for i in range(LANES)]
    rr = 0
    dup_ids = 0
    kept_non_replaced = 0
    for fol in FOLDERS:
        files = sorted(glob.glob(str(ROOT / f'runs/v42/{fol}/rows-*.jsonl')))
        for fn in files:
            with open(fn, 'r', encoding='utf-8') as f:
                for line in f:
                    r = json.loads(line)
                    p = r.get('parent') or r['id']
                    if p not in replaced:
                        kept_non_replaced += 1
                        continue
                    rid = r['id']
                    if rid in seen_ids:
                        dup_ids += 1
                        stats['dup_skipped'] += 1
                        continue
                    seen_ids[rid] = fol
                    calls = r.get('calls', [])
                    has_nd = any(is_non_draw(c['type']) for c in calls)
                    if not has_nd:
                        stats['kept_pure_draw_or_reply'] += 1
                        r['_v46_kind'] = 'keep'
                    else:
                        rem = [c for c in calls if not is_non_draw(c['type'])]
                        has_real_draw = any(c['type'].startswith('tool.draw-') for c in rem)
                        if not has_real_draw:
                            # Pure non-draw (or non-draw + dialog-reply/report): delegate cleanly to speech.ack
                            r['calls'] = DELEGATE
                            r['after'] = r['scene']
                            r['afterFocus'] = r.get('focus', '')
                            r.pop('afterDigest', None)
                            r.pop('expectedInput', None)
                            r['_v46_kind'] = 'delegate'
                            stats['relabelled_delegate'] += 1
                        else:
                            # Mixed: strip non-draw, keep explicit tool.draw-* (+ tool.dialog-* if any)
                            r['calls'] = rem
                            r.pop('afterDigest', None)
                            r.pop('expectedInput', None)
                            r['_v46_kind'] = 'mixed'
                            stats['relabelled_mixed'] += 1
                    outs[rr % LANES].write(json.dumps(r, ensure_ascii=False) + '\n')
                    rr += 1
    for o in outs:
        o.close()
    print(f'Pass 2: kept_non_replaced={kept_non_replaced}, emitted_replaced={rr}, dup_ids={dup_ids}', flush=True)
    print('Stats:', dict(stats), flush=True)
    print(f'Total expected training universe (non_replaced + relabelled): {kept_non_replaced + rr}', flush=True)

if __name__ == '__main__':
    main()
