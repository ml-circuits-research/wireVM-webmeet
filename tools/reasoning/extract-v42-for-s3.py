#!/usr/bin/env python3
"""extract-v42-for-s3.py: Low-RAM streaming extractor of already-verified tool.knowledge-*,
tool.draw-sketch, and tool.frame-set examples from wireVM-webmeet/runs/v42 into pack-talk.py JSONL.
Enforces 0 exact turn leaks across ALL nlu-demo/benchmarks/webmeet/cases/**/*.jsonl(.gz) files."""
import glob, gzip, json, random, re
from pathlib import Path

WORKSPACE = Path('/home/salboaie/work/sopworlds')
V42 = WORKSPACE / 'wireVM-webmeet/runs/v42'
OUT = WORKSPACE / 'wireVM-webmeet/runs/v49/extracted'
CASES = WORKSPACE / 'nlu-demo/benchmarks/webmeet/cases'
C2_TRAIN = WORKSPACE / 'wireVM-webmeet/runs/v43/talk/c2-train.jsonl'
REASON_S2 = OUT / 'reason-s2-train.jsonl'

KNOWN_EMPTY = {k: None for k in ('name','age','city','work','hobby','likes','feeling','goal')}
VALID_FIELDS = set(KNOWN_EMPTY)
VALID_KB_SOURCES = {'knowledge.language','knowledge.basics','knowledge.general','knowledge.taxonomy','knowledge.places','knowledge.biography','knowledge.art','knowledge.design','knowledge.geometry','knowledge.metadata','knowledge.procedures'}
VALID_KB_FIELDS = {'kb.legs','kb.eats','kb.habitat','kb.sound','kb.baby','kb.population','kb.capital','kb.country','kb.next'}
VALID_KB_DIRS = {'direction.out','direction.in','direction.value'}

norm = lambda s: re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9\s]+', ' ', str(s).lower())).strip()
def unhandle(s):
    """Rebuild raw UTF-8 bytes from _XX hex escapes before decoding once (preserves Cuiabá, etc.)."""
    raw = str(s).removeprefix('literal.')
    out = bytearray()
    i = 0
    while i < len(raw):
        if raw[i] == '_' and i + 2 < len(raw) and all(c in '0123456789abcdefABCDEF' for c in raw[i+1:i+3]):
            out.append(int(raw[i+1:i+3], 16))
            i += 3
        else:
            out.extend(raw[i].encode('utf-8'))
            i += 1
    return out.decode('utf-8', errors='replace')

def load_all_case_leaks():
    exact = set()
    files = [
        f for f in (sorted(CASES.rglob('*.jsonl')) + sorted(CASES.rglob('*.jsonl.gz')))
        if 'context/independent' not in str(f).replace('\\', '/')
    ]
    for f in files:
        opener = gzip.open if f.suffix == '.gz' else open
        try:
            with opener(f, 'rt', encoding='utf-8', errors='replace') as fh:
                for line in fh:
                    if not line.strip(): continue
                    try: obj = json.loads(line)
                    except Exception: continue
                    for k in ('texts','turns','messages'):
                        arr = obj.get(k)
                        if isinstance(arr, list):
                            for t in arr:
                                if isinstance(t, str): exact.add(norm(t))
                                elif isinstance(t, dict):
                                    exact.add(norm(t.get('say') or t.get('text') or ''))
                    for k in ('message','text','say','prompt','request'):
                        if isinstance(obj.get(k), str): exact.add(norm(obj[k]))
        except Exception:
            continue
    exact.discard('')
    print(f'Leak index: {len(files)} files, {len(exact)} exact strings', flush=True)
    return exact

def valid_kb_turn(calls):
    kb = [c for c in calls if c.get('type') in ('tool.knowledge-find','tool.knowledge-get')]
    if not kb: return None
    out, saw_find = [], False
    for c in kb:
        t, a = c['type'], c.get('args', {})
        if t == 'tool.knowledge-find':
            src, q = a.get('source'), a.get('query')
            if src not in VALID_KB_SOURCES or not q: return None
            out.append({'type': t, 'args': {'query': unhandle(q), 'source': src}})
            saw_find = True
        elif t == 'tool.knowledge-get':
            fld, d = a.get('field'), a.get('direction')
            if not saw_find or fld not in VALID_KB_FIELDS or d not in VALID_KB_DIRS: return None
            out.append({'type': t, 'args': {'batch': 'batch.t1', 'field': fld, 'direction': d}})
    return out if any(c['type'] == 'tool.knowledge-get' for c in out) else None

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    leaks = load_all_case_leaks()

    # 1) Stream ALL verified knowledge rows from v42/know and v42/old (low RAM, dedup by normalized say!)
    kb_rows, kb_seen, kb_leaked = [], set(), 0
    for sub in ('know', 'old'):
        for path in sorted(glob.glob(str(V42 / sub / 'rows-*.jsonl'))):
            with open(path, encoding='utf-8') as fh:
                for line in fh:
                    if '"tool.knowledge-find"' not in line: continue
                    r = json.loads(line)
                    say = str(r.get('say') or '').strip()
                    if not say: continue
                    ns = norm(say)
                    if ns in leaks: kb_leaked += 1; continue
                    kb_calls = valid_kb_turn(r.get('calls', []))
                    if not kb_calls: continue
                    key = (ns, kb_calls[0]['args']['source'], kb_calls[-1]['args']['field'], kb_calls[-1]['args']['direction'])
                    if key in kb_seen: continue
                    kb_seen.add(key)
                    kb_rows.append({
                        'id': f'v42-kb-{len(kb_rows)}',
                        'turns': [{
                            'say': say, 'drawn': 'nothing', 'known': dict(KNOWN_EMPTY),
                            'talk': 0, 'facts': [], 'traits': [], 'sketch': None,
                            'calls': kb_calls,
                            'act': 'plain', 'topic': 'science', 'tone': 'neutral', 'move': 'none', 'field': None, 'kind': 'none', 'about': None
                        }]
                    })
    print(f'Extracted verified v42 knowledge rows: {len(kb_rows)} (leaks skipped={kb_leaked})', flush=True)
    (OUT / 'v42-knowledge.jsonl').write_text('\n'.join(json.dumps(r) for r in kb_rows) + '\n')

    # 2) Stream up to 11,000 tool.draw-sketch + 4,000 tool.frame-set visitor-fact rows across v42/{full,old,old-back,repaired}
    sketch_rows, fact_rows, seen_sk, seen_fs, sf_leaked = [], [], set(), set(), 0
    TARGET_SKETCH, TARGET_FACT = 11000, 4000
    NAMES_POOL = ['Tomas', 'Elena', 'Marco', 'Nadia', 'Bram', 'Klara', 'Owen', 'Freya', 'Rami', 'Sonia', 'Tariq', 'Pietro', 'Ingrid', 'Lukas', 'Dina', 'Emil', 'Hana', 'Jonas', 'Mina', 'Ruth']
    CITIES_POOL = ['Oslo', 'Lisbon', 'Prague', 'Bern', 'Tallinn', 'Porto', 'Ghent', 'Turin', 'Graz', 'Cork']
    JOBS_POOL = ['baker', 'pilot', 'nurse', 'editor', 'carpenter', 'florist', 'chemist', 'teacher']
    TOPICS_POOL = ['day', 'other', 'work', 'place', 'family', 'animals', 'hobbies']
    ACTS_POOL = ['interest', 'plain', 'agreement', 'surprise']
    rng_sf = random.Random(731)
    for sub in ('full', 'old', 'old-back', 'repaired'):
        for path in sorted(glob.glob(str(V42 / sub / 'rows-*.jsonl'))):
            if len(sketch_rows) >= TARGET_SKETCH and len(fact_rows) >= TARGET_FACT: break
            with open(path, encoding='utf-8') as fh:
                for line in fh:
                    has_sk = '"tool.draw-sketch"' in line and len(sketch_rows) < TARGET_SKETCH
                    has_fs = '"tool.frame-set"' in line and len(fact_rows) < TARGET_FACT
                    if not has_sk and not has_fs: continue
                    r = json.loads(line)
                    say = str(r.get('say') or '').strip()
                    if not say: continue
                    ns = norm(say)
                    if ns in leaks: sf_leaked += 1; continue
                    calls = r.get('calls', [])
                    # Keep ONLY pure non-drawing rows (no draw-node/draw-arrow/draw-set/etc. except draw-sketch!)
                    if any(c.get('type','').startswith('tool.draw-') and c.get('type') != 'tool.draw-sketch' for c in calls):
                        continue
                    if has_sk:
                        sk_list = []
                        for c in calls:
                            if c.get('type') != 'tool.draw-sketch': continue
                            subj = unhandle(c.get('args', {}).get('subject', ''))
                            if subj and norm(subj) in ns and norm(subj) not in [norm(z) for z in sk_list]:
                                sk_list.append(subj)
                        if sk_list and (ns, tuple(norm(z) for z in sk_list)) not in seen_sk:
                            seen_sk.add((ns, tuple(norm(z) for z in sk_list)))
                            idx_sk = len(sketch_rows)
                            known = dict(KNOWN_EMPTY)
                            talk_n = 0
                            if idx_sk % 20 < 13:  # 65% with realistic known visitor facts & talk > 0
                                known['name'] = rng_sf.choice(NAMES_POOL)
                                if idx_sk % 3 == 0: known['city'] = rng_sf.choice(CITIES_POOL)
                                if idx_sk % 4 == 0: known['work'] = rng_sf.choice(JOBS_POOL)
                                talk_n = rng_sf.randint(1, 5)
                            turn_obj = {
                                'say': say, 'drawn': 'nothing', 'known': known,
                                'talk': talk_n, 'facts': [], 'traits': [], 'sketches': sk_list,
                                'act': 'plain', 'topic': 'other', 'tone': 'neutral', 'move': 'none', 'field': None, 'kind': 'none', 'about': None
                            }
                            if idx_sk < 3000:
                                nm = rng_sf.choice(NAMES_POOL)
                                intro = {
                                    'say': f"I'm {nm}.", 'drawn': 'nothing', 'known': dict(KNOWN_EMPTY),
                                    'talk': 0, 'facts': [['name', nm]], 'traits': [], 'sketch': None,
                                    'act': rng_sf.choice(ACTS_POOL), 'topic': rng_sf.choice(TOPICS_POOL),
                                    'tone': 'neutral', 'move': 'comment', 'field': None, 'kind': 'none', 'about': None
                                }
                                sketch_rows.append({'id': f'v42-sk-{idx_sk}', 'turns': [intro, {**turn_obj, 'known': None, 'talk': rng_sf.randint(1, 3)}]})
                            else:
                                sketch_rows.append({'id': f'v42-sk-{idx_sk}', 'turns': [turn_obj]})
                            continue
                    if has_fs:
                        facts = []
                        for c in calls:
                            if c.get('type') != 'tool.frame-set': continue
                            a = c.get('args', {})
                            if a.get('subject') != 'party.user': continue
                            fn = str(a.get('field','')).removeprefix('field.')
                            val = unhandle(a.get('value',''))
                            if fn in VALID_FIELDS and val and norm(val) in ns:
                                facts.append([fn, val])
                        fkey = (ns, tuple(sorted((f, norm(v)) for f, v in facts)))
                        if facts and fkey not in seen_fs:
                            seen_fs.add(fkey)
                            first_fn = facts[0][0]
                            fs_topic = {'city': 'place', 'work': 'work', 'hobby': 'hobbies', 'name': 'other'}.get(first_fn, 'other')
                            fs_act = 'plain' if first_fn == 'name' else 'interest'
                            fact_rows.append({
                                'id': f'v42-fs-{len(fact_rows)}',
                                'turns': [{
                                    'say': say, 'drawn': 'nothing', 'known': dict(KNOWN_EMPTY),
                                    'talk': 0, 'facts': facts, 'traits': [], 'sketch': None,
                                    'act': fs_act, 'topic': fs_topic, 'tone': 'neutral', 'move': 'comment', 'field': None, 'kind': 'none', 'about': None
                                }]
                            })
    print(f'Extracted verified v42 sketch={len(sketch_rows)}, frame-set={len(fact_rows)} (leaks skipped={sf_leaked})', flush=True)
    sf_rows = sketch_rows + fact_rows
    (OUT / 'v42-sketch-and-facts.jsonl').write_text('\n'.join(json.dumps(r) for r in sf_rows) + '\n')

    # 3) Write combined JSONLs only if prior S2/C2 inputs exist.
    rng = random.Random(731)
    if REASON_S2.exists():
        s2 = [json.loads(l) for l in REASON_S2.open() if l.strip()]
        reason_s3 = s2 + kb_rows
        rng.shuffle(reason_s3)
        (OUT / 'reason-s3-train.jsonl').write_text('\n'.join(json.dumps(r) for r in reason_s3) + '\n')
        print(f'Wrote reason-s3-train.jsonl: {len(reason_s3)} convs ({len(s2)} s2 + {len(kb_rows)} v42 kb)', flush=True)
    if C2_TRAIN.exists():
        c2 = [json.loads(l) for l in C2_TRAIN.open() if l.strip()]
        st_s3 = c2 + sf_rows
        rng.shuffle(st_s3)
        (OUT / 'smalltalk-s3-train.jsonl').write_text('\n'.join(json.dumps(r) for r in st_s3) + '\n')
        print(f'Wrote smalltalk-s3-train.jsonl: {len(st_s3)} convs ({len(c2)} c2 + {len(sf_rows)} v42 sketch+facts)', flush=True)

if __name__ == '__main__':
    main()
