#!/usr/bin/env python3
"""Generate purpose-built general {about} templates for thin/common (act, move, kind) cells
using gemini-4-hydrogen-medium, then prepare 3-real-line judging batches for gemini-helium-medium.

Subcommands:
  prep-write   Create batched writing prompts under runs/v42/talk/program2/write-calls/
  prep-judge   Pre-filter written templates from write-out/, plug each into 3 real non-holdout lines,
               and write judge batches under runs/v42/talk/program2/judge2-calls/
  merge        Merge mined judge-out/ and written judge2-out/ verdicts into unified:
               - templates-3of3.jsonl
               - templates-2of3.jsonl
               - judge-report.json
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import importlib.util
import json
from pathlib import Path
import random
import re
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEFAULT_TALK_DIR = ROOT / 'runs/v42/talk'
DEFAULT_OUT_DIR = DEFAULT_TALK_DIR / 'program2'

# Reuse exact validation/formatting/dedup helpers from judge-templates.py
spec = importlib.util.spec_from_file_location('judge_templates', HERE / 'judge-templates.py')
JT = importlib.util.module_from_spec(spec)
spec.loader.exec_module(JT)

WRITE_BRIEF = """# Write genuinely reusable smallTalk reply templates with {about}

WebMeet's assistant answers small talk using pre-written templates where `{about}` is filled with a 1-to-5 word noun phrase or -ing phrase copied from the visitor's message (already carrying the visitor's articles or possessives, e.g., "the slugs", "your knee", "a new stand", "sourdough", "sketching faces", "my old friend Bram" -> "your old friend Bram").

CRITICAL RULES — EVERY template will be tested by plugging it into THREE UNRELATED real visitor messages of the same (act, move, kind). It MUST sound completely natural, warm, and TRUE on ALL THREE:
1. ZERO invented context: NEVER mention time of day (morning/night/today/weekend), weather, commute, waiting, queues, kitchens, ovens, recipes, bosses, crowds, trips, or any detail the visitor might not have said.
2. SINGULAR & PLURAL SAFE: NEVER put a verb that agrees with `{about}` right after `{about}` (NO "{about} is/was/has/are/were/makes/sounds/looks/takes..."), and NEVER put a determiner before `{about}` (NO "a {about}", "the {about}", "your {about}"). AVOID referring back to `{about}` with "it/its/them/their/he/she" — use neutral framing ("regarding {about}", "with {about}", "around {about}", "bringing up {about}", "hearing about {about}", "{about} - ...", "that sort of thing", "that side of things", "what is the story there?", "how did that come up?").
3. TENSE SAFE: Avoid assuming past-only or future-only when `act` could be either (e.g., for `interest`, prefer "What is the story with {about}?" over "What happened yesterday?").
4. ASSISTANT VOICE: Warm, natural, conversational, lightly witty where appropriate. NOT A SINGLE WORD OF ADVICE (no "you should", "try to", "make sure", "take a break", "rest up", "hang in there", "worth trying"). NO claim of having a body, physical senses, or a human past (no "been there", "my hands", "makes me hungry", "I used to"). English ASCII only (straight quotes and hyphens).
5. LENGTH & MOVE: At most 2 short sentences (4 to 16 words total).
   - `comment`, `close`, `none`: ZERO question marks (0 `?`).
   - `more`: EXACTLY 1 open question (`?`) inviting the visitor to say more about `{about}`.
   - `ask`: EXACTLY 1 question (`?`) asking for the requested `field` (name/age/city/work/hobby/likes/feeling/goal), after briefly taking up `{about}`.
   - `offer`: EXACTLY 1 question (`?`) offering to sketch or draw `{about}` on the board/canvas.
   - `recall`: Must include the requested known-fact hole (`{name}`, `{city}`, `{work}`, `{hobby}`, `{likes}`, or `{goal}`) naturally alongside `{about}` (0 or 1 `?`).
   - `back`: Briefly takes up `{about}` and turns back to the drawing/board (0 or 1 `?`).
6. VARIETY: No two templates in your entire output may start with the same three words. Include `{about}` EXACTLY ONCE in every template.
7. Set `tone` to one of: "cheerful", "neutral", "low", "worried", "annoyed", "playful", or null (if it fits multiple tones of that act).

Output: one JSON object per line, nothing else (no markdown, no commentary):
{"act":"...","move":"...","kind":"...","field":null,"tone":null,"text":"..."}
"""

ALL_FIELDS = ['name', 'age', 'city', 'work', 'hobby', 'likes', 'goal', 'feeling']
RECALL_HOLES = ['name', 'city', 'work', 'hobby', 'likes', 'goal']


def cmd_prep_write(args):
    labels = json.loads((args.out_dir / 'labels.json').read_text(encoding='utf-8'))
    sens = set(labels['sensitiveTopics'])

    # Count (act, move, kind) frequencies in fit-train.jsonl
    freq = Counter()
    ask_fields = defaultdict(Counter)
    for l in (args.out_dir / 'fit-train.jsonl').open(encoding='utf-8'):
        for t in json.loads(l)['turns']:
            if t['drawn'] != 'nothing' or t['topic'] in sens or not t.get('about') or t.get('kind') in (None, 'none'):
                continue
            freq[(t['act'], t['move'], t['kind'])] += 1
            if t['move'] == 'ask' and t.get('field'):
                ask_fields[(t['act'], t['kind'])][t['field']] += 1

    # Existing mined 3/3 counts
    kept3 = Counter()
    p3 = args.out_dir / 'templates-3of3.jsonl'
    if p3.exists():
        for l in p3.open(encoding='utf-8'):
            if l.strip():
                r = json.loads(l)
                kept3[(r['act'], r['move'], r['kind'])] += 1

    # Compute how many new templates to write for each cell
    specs = []
    for (act, move, kind), cnt in freq.most_common():
        if cnt >= 120:
            want = 22
        elif cnt >= 60:
            want = 16
        elif cnt >= 25:
            want = 12
        elif cnt >= 12:
            want = 9
        elif cnt >= 5:
            want = 7
        elif cnt >= 2:
            want = 5
        else:
            continue
        have = kept3[(act, move, kind)]
        need = max(0, want - have)
        if need == 0:
            continue
        if move == 'ask':
            # Distribute across the fields that occur (or all 8 fields if common)
            f_counts = ask_fields[(act, kind)]
            fields = [f for f, _ in f_counts.most_common()] or ['name', 'city', 'work', 'hobby']
            if cnt >= 20:
                for f in ALL_FIELDS:
                    if f not in fields:
                        fields.append(f)
            per_f = max(2, (need + len(fields) - 1) // len(fields))
            for f in fields[:min(len(fields), 8)]:
                specs.append({'act': act, 'move': 'ask', 'kind': kind, 'field': f, 'hole': None, 'n': min(per_f, 3)})
        elif move == 'recall':
            holes = RECALL_HOLES[:min(len(RECALL_HOLES), max(3, need // 2))]
            per_h = max(2, (need + len(holes) - 1) // len(holes))
            for h in holes:
                specs.append({'act': act, 'move': 'recall', 'kind': kind, 'field': None, 'hole': h, 'n': min(per_h, 3)})
        else:
            specs.append({'act': act, 'move': move, 'kind': kind, 'field': None, 'hole': None, 'n': need})

    # Pack specs into batches of ~95-110 requested templates each
    calls_dir = args.out_dir / 'write-calls'
    calls_dir.mkdir(parents=True, exist_ok=True)
    for old in calls_dir.glob('write-*'):
        old.unlink()

    batches = []
    cur, cur_n = [], 0
    for sp in specs:
        if cur and cur_n + sp['n'] > 105:
            batches.append(cur)
            cur, cur_n = [], 0
        cur.append(sp)
        cur_n += sp['n']
    if cur:
        batches.append(cur)

    total_req = sum(sp['n'] for sp in specs)
    for bi, batch in enumerate(batches):
        bname = f'write-{bi:03d}'
        lines = []
        for sp in batch:
            extra = ''
            if sp['field']:
                extra = f", ask field=\"{sp['field']}\""
            elif sp['hole']:
                extra = f", must include hole {{{sp['hole']}}}"
            lines.append(
                f"- Write {sp['n']} distinct templates for act=\"{sp['act']}\", move=\"{sp['move']}\", kind=\"{sp['kind']}\"{extra}."
            )
        prompt = WRITE_BRIEF + f'\n# Assignments (write {sum(x["n"] for x in batch)} templates total)\n\n' + '\n'.join(lines) + '\n'
        (calls_dir / f'{bname}.txt').write_text(prompt, encoding='utf-8')
        (calls_dir / f'{bname}.spec.json').write_text(json.dumps(batch, indent=2) + '\n', encoding='utf-8')

    print(json.dumps({
        'cells_targeted': len({(s['act'], s['move'], s['kind']) for s in specs}),
        'spec_rows': len(specs),
        'total_templates_requested': total_req,
        'write_batches': len(batches),
    }, indent=2))


def cmd_prep_judge(args):
    rng = random.Random(args.seed)
    labels = json.loads((args.out_dir / 'labels.json').read_text(encoding='utf-8'))
    acts_set = {x['value'] for x in labels['act']}
    moves_set = {x['value'] for x in labels['move']}
    tones_set = {x['value'] for x in labels['tone']}
    fields_set = {x['value'] for x in labels['field']}
    kinds_set = {x['value'] for x in labels['kind']} - {'none'}

    holdout_ids = JT.load_holdout_ids(args.out_dir)
    pairs, _ = JT.load_mined_pairs(args.talk_dir, holdout_ids)
    pool_amk, pool_ak, pool_k = JT.build_test_pool(pairs)

    # Also exclude duplicates of already-kept mined 3/3 templates
    seen_global = set()
    p3 = args.out_dir / 'templates-3of3.jsonl'
    if p3.exists():
        for l in p3.open(encoding='utf-8'):
            if l.strip():
                seen_global.add(JT.norm_key(json.loads(l)['text']))

    write_out = args.out_dir / 'write-out'
    drops = Counter()
    candidates = []
    bucket_seen = defaultdict(list)
    raw_n = 0
    seq = 0

    for p in sorted(write_out.glob('write-*.txt')):
        for l in p.read_text(encoding='utf-8').splitlines():
            s = l.strip()
            if not s.startswith('{'):
                continue
            try:
                d = json.loads(s)
            except json.JSONDecodeError:
                drops['bad_json'] += 1
                continue
            raw_n += 1
            t_raw = d.get('text') or d.get('template')
            act = d.get('act')
            mv = d.get('move')
            kind = d.get('kind')
            tone = d.get('tone')
            field = d.get('field') if mv == 'ask' else None
            if not isinstance(t_raw, str) or act not in acts_set or mv not in moves_set or kind not in kinds_set:
                drops['invalid_label'] += 1
                continue
            if tone is not None and tone not in tones_set:
                tone = None
            if mv == 'ask' and field not in fields_set:
                drops['ask_no_field'] += 1
                continue
            t = JT.norm_text(t_raw)
            if t.count('{about}') != 1:
                drops['about_hole'] += 1
                continue
            holes = JT.HOLE_RE.findall(t)
            if any(h not in JT.VALID_HOLES for h in holes):
                drops['bad_hole'] += 1
                continue
            if not t or t[-1] not in '.!?' or '!!' in t or '??' in t or '!?' in t or '?!' in t:
                drops['punct'] += 1
                continue
            if not all(ord(c) < 128 for c in t):
                drops['non_ascii'] += 1
                continue
            nw = len(JT.words_of(t))
            if nw < 3 or nw > 22:
                drops['word_count'] += 1
                continue
            if JT.DET_BEFORE_ABOUT.search(t):
                drops['det_before_about'] += 1
                continue
            if JT.VERB_AGREE_AFTER_ABOUT.search(t):
                drops['verb_agree'] += 1
                continue
            if JT.ADVICE_RE.search(t):
                drops['advice'] += 1
                continue
            if JT.BODY_PAST_RE.search(t):
                drops['body_past'] += 1
                continue
            ns = JT.count_sentences(t)
            nq = t.count('?')
            if ns > 2 or nq > 1:
                drops['sent_q_limit'] += 1
                continue
            if mv in ('ask', 'more', 'offer') and nq != 1:
                drops['move_needs_q'] += 1
                continue
            if mv in ('comment', 'close', 'none') and nq != 0:
                drops['move_no_q'] += 1
                continue
            if mv == 'offer' and not JT.OFFER_RE.search(t):
                drops['offer_not_sketch'] += 1
                continue
            needs = []
            for h in holes:
                if h in JT.FACT_HOLES and h not in needs:
                    needs.append(h)
            if mv == 'recall' and not needs:
                drops['recall_no_fact'] += 1
                continue
            nk = JT.norm_key(t)
            if nk in seen_global:
                drops['exact_dup'] += 1
                continue
            bk = (act, mv, kind, field)
            toks = set(w.lower() for w in JT.words_of(t))
            if any(JT.near_duplicate(nk, toks, pk, pt) for pk, pt in bucket_seen[bk]):
                drops['near_dup'] += 1
                continue
            seen_global.add(nk)
            bucket_seen[bk].append((nk, toks))
            seq += 1
            candidates.append({
                'id': f'w{seq:05d}',
                'template': t,
                'act': act,
                'move': mv,
                'kind': kind,
                'tone': tone or 'neutral',
                'tone_raw': tone,
                'topic': None,
                'field': field,
                'needs': needs,
                'sentences': ns,
                'questions': nq,
                'src_about': '',
                'src_line': '',
            })

    # Pick 3 real non-holdout lines for every candidate
    prepared = []
    no_tests = 0
    for c in candidates:
        tests = JT.pick_three_tests(c, pool_amk, pool_ak, pool_k, rng)
        if len(tests) < 3:
            no_tests += 1
            continue
        c['tests'] = [
            {'tid': e['id'], 'v': e['line'], 'about': e['about'], 'r': filled}
            for e, filled, _ in tests
        ]
        prepared.append(c)

    calls_dir = args.out_dir / 'judge2-calls'
    calls_dir.mkdir(parents=True, exist_ok=True)
    for old in calls_dir.glob('judge2-*'):
        old.unlink()

    bs = args.batch_size
    batches = []
    for i in range(0, len(prepared), bs):
        chunk = prepared[i:i + bs]
        bname = f'judge2-{i // bs:03d}'
        (calls_dir / f'{bname}.items.jsonl').write_text(
            ''.join(json.dumps(c, ensure_ascii=False) + '\n' for c in chunk), encoding='utf-8'
        )
        plines = []
        for c in chunk:
            obj = {
                'id': c['id'],
                'act': c['act'],
                'move': c['move'],
                'kind': c['kind'],
                'tone': c['tone_raw'],
                **({'field': c['field']} if c['field'] else {}),
                'template': c['template'],
                't1': {'v': c['tests'][0]['v'], 'about': c['tests'][0]['about'], 'r': c['tests'][0]['r']},
                't2': {'v': c['tests'][1]['v'], 'about': c['tests'][1]['about'], 'r': c['tests'][1]['r']},
                't3': {'v': c['tests'][2]['v'], 'about': c['tests'][2]['about'], 'r': c['tests'][2]['r']},
            }
            plines.append(json.dumps(obj, ensure_ascii=False))
        (calls_dir / f'{bname}.txt').write_text(JT.JUDGE_BRIEF + '\n# Items\n\n' + '\n'.join(plines) + '\n', encoding='utf-8')
        batches.append(bname)

    print(json.dumps({
        'written_raw': raw_n,
        'prefilter_kept': len(candidates),
        'prefilter_drops': dict(drops),
        'prepared_for_judge': len(prepared),
        'no_three_tests': no_tests,
        'judge2_batches': len(batches),
    }, indent=2))


def cmd_merge(args):
    """Collect both mined (judge-out/) and written (judge2-out/) judgements into unified files."""
    def collect_one(calls_dir: Path, out_dir: Path, prefix: str, origin: str):
        items_by_id = {}
        for p in sorted(calls_dir.glob(f'{prefix}-*.items.jsonl')):
            for l in p.read_text(encoding='utf-8').splitlines():
                if l.strip():
                    d = json.loads(l)
                    items_by_id[d['id']] = d
        verdicts = {}
        bad = 0
        for p in sorted(out_dir.glob(f'{prefix}-*.txt')):
            for l in p.read_text(encoding='utf-8').splitlines():
                s = l.strip()
                if not s.startswith('{'):
                    continue
                try:
                    d = json.loads(s)
                except json.JSONDecodeError:
                    bad += 1
                    continue
                vid = d.get('id')
                ok = d.get('ok')
                if isinstance(vid, str) and isinstance(ok, list) and len(ok) == 3 and all(v in (0, 1, True, False) for v in ok):
                    verdicts[vid] = [1 if v else 0 for v in ok]
                else:
                    bad += 1
        scores = Counter()
        p3, p2 = [], []
        for vid, ok in verdicts.items():
            it = items_by_id.get(vid)
            if not it:
                continue
            sc = sum(ok)
            scores[sc] += 1
            rec = {
                'id': it['id'],
                'origin': origin,
                'text': it['template'],
                'act': it['act'],
                'move': it['move'],
                'kind': it['kind'],
                'tone': it.get('tone_raw') if origin == 'written' else it.get('tone'),
                'topic': it.get('topic'),
                'field': it.get('field'),
                'needs': it['needs'],
                'sentences': it['sentences'],
                'questions': it['questions'],
                'ok': ok,
                'score': sc,
            }
            if sc == 3:
                p3.append(rec)
            elif sc == 2:
                p2.append(rec)
        return {'judged': len(verdicts), 'bad': bad, 'scores': {str(k): scores[k] for k in (3, 2, 1, 0)}}, p3, p2

    s1, m3, m2 = collect_one(args.out_dir / 'judge-calls', args.out_dir / 'judge-out', 'judge', 'mined')
    s2, w3, w2 = collect_one(args.out_dir / 'judge2-calls', args.out_dir / 'judge2-out', 'judge2', 'written')

    def dedup(rows):
        kept = []
        seen_global = set()
        bucket_seen = defaultdict(list)
        dups = 0
        for r in rows:
            nk = JT.norm_key(r['text'])
            if nk in seen_global:
                dups += 1
                continue
            bk = (r['act'], r['move'], r['kind'], r['field'])
            toks = set(w.lower() for w in JT.words_of(r['text']))
            if any(JT.near_duplicate(nk, toks, pk, pt) for pk, pt in bucket_seen[bk]):
                dups += 1
                continue
            seen_global.add(nk)
            bucket_seen[bk].append((nk, toks))
            kept.append(r)
        return kept, dups

    kept3, dups3 = dedup(m3 + w3)
    kept2, dups2 = dedup(m2 + w2)

    (args.out_dir / 'templates-3of3.jsonl').write_text(
        ''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in kept3), encoding='utf-8'
    )
    (args.out_dir / 'templates-2of3.jsonl').write_text(
        ''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in kept2), encoding='utf-8'
    )

    amk3 = Counter((r['act'], r['move'], r['kind']) for r in kept3)
    report = {
        'mined_judge': s1,
        'written_judge': s2,
        'total_judged': s1['judged'] + s2['judged'],
        'pass3_raw': len(m3) + len(w3),
        'pass3_dedup_dropped': dups3,
        'pass3_kept': len(kept3),
        'pass3_by_origin': dict(Counter(r['origin'] for r in kept3)),
        'pass2_raw': len(m2) + len(w2),
        'pass2_dedup_dropped': dups2,
        'pass2_kept_apart': len(kept2),
        'distinct_amk_3of3': len(amk3),
        'amk_ge3': sum(1 for v in amk3.values() if v >= 3),
        'amk_ge5': sum(1 for v in amk3.values() if v >= 5),
        'by_act_3of3': dict(Counter(r['act'] for r in kept3).most_common()),
        'by_move_3of3': dict(Counter(r['move'] for r in kept3).most_common()),
        'by_kind_3of3': dict(Counter(r['kind'] for r in kept3).most_common()),
    }
    (args.out_dir / 'judge-report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report, indent=2))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    for name in ('prep-write', 'prep-judge', 'merge'):
        sp = sub.add_parser(name)
        sp.add_argument('--talk-dir', type=Path, default=DEFAULT_TALK_DIR)
        sp.add_argument('--out-dir', type=Path, default=DEFAULT_OUT_DIR)
        sp.add_argument('--batch-size', type=int, default=70)
        sp.add_argument('--seed', type=int, default=2027)
    args = ap.parse_args()
    if args.cmd == 'prep-write':
        cmd_prep_write(args)
    elif args.cmd == 'prep-judge':
        cmd_prep_judge(args)
    else:
        cmd_merge(args)


if __name__ == '__main__':
    main()
