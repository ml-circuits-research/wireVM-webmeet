#!/usr/bin/env python3
"""Select, prepare, run and collect 3-line generalization judgements for mined {about} templates.

Subcommands:
  prepare  Filter mined templates, select ~4200 diverse candidates across act x move x kind,
           plug each into 3 other real non-holdout lines with same (act, kind, move), and write
           batched prompts (70/batch) under runs/v42/talk/program2/judge-calls/.
  collect  Parse judge-out/judge-*.txt, deduplicate near-duplicates, write:
           - runs/v42/talk/program2/templates-3of3.jsonl (kept for talk.json)
           - runs/v42/talk/program2/templates-2of3.jsonl (kept apart with counts)
           - runs/v42/talk/program2/judge-report.json
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from difflib import SequenceMatcher
import glob
import json
from pathlib import Path
import random
import re

HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]
DEFAULT_TALK_DIR = ROOT / 'runs/v42/talk'
DEFAULT_OUT_DIR = DEFAULT_TALK_DIR / 'program2'

VALID_HOLES = {'about', 'name', 'city', 'work', 'hobby', 'likes', 'goal'}
FACT_HOLES = {'name', 'city', 'work', 'hobby', 'likes', 'goal'}
HOLE_RE = re.compile(r'\{([a-zA-Z0-9_]+)\}')
WORD_RE = re.compile(r"[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*")

DET_BEFORE_ABOUT = re.compile(
    r'\b(?:a|an|the|your|my|our|their|his|her|its|this|that|these|those|some|any|such|every)\s+\{about\}',
    re.I,
)
VERB_AGREE_AFTER_ABOUT = re.compile(
    r"\{about\}(?:'s|\s+(?:is|isn't|was|wasn't|has|hasn't|are|aren't|were|weren't|does|doesn't|do|don't|"
    r"makes|make|looks|look|sounds|sound|feels|feel|seems|seem|takes|take|keeps|keep|brings|bring|"
    r"gives|give|gets|get|needs|need|comes|come|goes|go|turns|turn|hits|hit|runs|run|stays|stay|"
    r"works|work|sits|sit|stands|stand|means|mean|deserves|deserve|belongs|belong|requires|require|"
    r"calls|call|holds|hold|adds|add|leaves|leave|sets|set|pulls|pull|puts|put|shows|show|tells|tell|"
    r"breaks|break|falls|fall|beats|beat|fits|fit|carries|carry|tends|tend|helps|help|hurts|hurt|"
    r"eats|eat|plays|play|reads|read|writes|write|lives|live|loves|love|hates|hate|knows|know|wants|want))\b",
    re.I,
)
ADVICE_RE = re.compile(
    r"\b(?:you should|you ought|you must|try to|make sure you|have you tried|you need to|"
    r"remember to|don't forget to|do not forget to|see a doctor|go to the doctor|take some|"
    r"take a break|get some rest|get some sleep|rest up|worth trying|maybe try|give it a try|"
    r"you could try|best to|i recommend|i'd suggest|i suggest|be sure to|make sure to|"
    r"don't hesitate to|do not hesitate to|pace yourself|take care of yourself|treat yourself|"
    r"look after yourself|hang in there|keep your chin up)\b",
    re.I,
)
BODY_PAST_RE = re.compile(
    r"\b(?:my mother|my father|my mum|my dad|my family|my sister|my brother|my kids|my dog|my cat|"
    r"my house|my flat|my home|when i was|in my childhood|my hands|my feet|my back|my knee|my knees|"
    r"my eyes|my ears|my head|my stomach|i ate|i slept|i woke|i used to|i remember when i|"
    r"been there|makes me hungry|making me hungry|my own experience|i grew up|back in my day|"
    r"my legs|my arms|my heart|my throat|my lungs|my coffee|my tea|my commute)\b",
    re.I,
)
OFFER_RE = re.compile(r'\b(?:sketch|draw|board|canvas|picture|diagram|map|doodle|illustrate|put .* down)\b', re.I)
IAM_SHAPE_RE = re.compile(r"\b(?:i\s+am|i'm|i\s+was|i\s+have|i've|we\s+are|we're|we\s+were)\b|^i\s+", re.I)

LOWER_LEAD_DETS = {
    'The', 'A', 'An', 'My', 'Our', 'Your', 'His', 'Her', 'Its', 'Their',
    'This', 'That', 'These', 'Those', 'Some', 'Any', 'Every', 'All', 'Both',
    'Half', 'Most', 'Much', 'Many', 'Several', 'Few', 'No', 'Each',
    'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
}

JUDGE_BRIEF = """# Judge reusable smallTalk reply templates

Each JSON line gives a candidate `template` (with `{about}` and optional known-fact holes), its labels (`act`, `move`, `kind`, `tone`), and THREE tests `t1`, `t2`, `t3`. Each test shows a real visitor message `v`, the `about` phrase from it, and the reply `r` produced by plugging `about` (and known facts) into the template.

For each test (`t1`, `t2`, `t3`), decide `1` (PASS) or `0` (FAIL).
Mark `1` if `r` is a natural, warm, and true reply to `v`:
- Natural English: grammatical, smooth, no article/preposition/plural clash around `about`.
- True to `v`: fits what `v` actually said and its tone without inventing specific facts absent from `v` (like a wait, commute, weather, boss, recipe, or event `v` never mentioned).
- Follows assistant rules: not a word of advice (no "you should", "try to", "take a break", "rest up", "make sure"), no claim of having a body or a human past ("been there", "my hands", "makes me hungry"), English only, at most 2 sentences and 1 question.
- Fits `move`: `comment`/`close`/`none` has no question; `more`/`ask`/`offer` asks an appropriate question; `offer` offers to draw/sketch.

Mark `0` if any of the above fails on that test.

Output: one JSON object per line in the exact same order, nothing else (no markdown, no explanation):
{"id":"...","ok":[1,1,1]}
"""

POSITIVE_TONES = {'cheerful', 'playful'}
HEAVY_TONES = {'low', 'worried', 'annoyed'}
PRONOUN_CLASH_RE = re.compile(r'\b(?:it|its|itself|them|themselves|he|him|his|she|her|hers)\b', re.I)
NARROW_SETTING_RE = re.compile(
    r'\b(?:wait|waiting|queue|commute|morning|tonight|overnight|midnight|lunch|breakfast|dinner|'
    r'oven|kitchen|fridge|recipe|table|plate|boss|manager|meeting|press release|desk|ward|shift|'
    r'traffic|train|bus|flight|weather|rain|storm|snow|crowd|audience|stage|hospital|doctor|'
    r'phone|screen|app|email|inbox|mail|password|battery|wifi|neighbours?|landlord|rent|bills?)\b',
    re.I,
)


def tone_group(tone: str) -> str:
    if tone in POSITIVE_TONES:
        return 'pos'
    if tone in HEAVY_TONES:
        return 'heavy'
    return 'neu'


def generality_score(c: dict) -> tuple:
    """Lower tuple = more likely to be genuinely general across other real lines."""
    t = c['template']
    nwords = len(words_of(t))
    narrow = len(NARROW_SETTING_RE.findall(t))
    pron = len(PRONOUN_CLASH_RE.findall(t))
    # Prefer concise (4..14 words), zero narrow-setting words, zero pronoun-number traps
    length_pen = max(0, nwords - 12) + (2 if nwords > 18 else 0)
    return (narrow > 0, narrow, pron > 0, length_pen, nwords)


def norm_text(s: str) -> str:
    s = (
        s.replace('’', "'")
        .replace('‘', "'")
        .replace('“', '"')
        .replace('”', '"')
        .replace('—', ' - ')
        .replace('–', ' - ')
        .replace('…', '...')
    )
    return re.sub(r'\s+', ' ', s).strip()


def norm_key(s: str) -> str:
    s = norm_text(s).lower()
    s = re.sub(r'\{[a-z]+\}', '{x}', s)
    s = re.sub(r"[^a-z0-9{}' ]+", ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def words_of(s: str) -> list[str]:
    return WORD_RE.findall(HOLE_RE.sub('hole', s))


def count_sentences(s: str) -> int:
    s = re.sub(r'\.{2,}', '.', s.strip())
    parts = [p.strip() for p in re.split(r'[.!?]+', s) if p.strip()]
    return max(1, len(parts))


def format_about(raw: str, at_start: bool) -> str | None:
    s = norm_text(raw)
    if not s or IAM_SHAPE_RE.search(s):
        return None
    # Rewrite first-person possessives/reflexives while preserving case pattern
    def repl(m):
        w = m.group(0)
        lw = w.lower()
        mp = {
            'my': 'your',
            'our': 'your',
            'myself': 'yourself',
            'ourselves': 'yourselves',
            'mine': 'yours',
            'ours': 'yours',
        }
        r = mp[lw]
        return r.capitalize() if w[0].isupper() else r

    s = re.sub(r'\b(?:my|our|myself|ourselves|mine|ours)\b', repl, s, flags=re.I)
    if at_start:
        s = s[0].upper() + s[1:]
    else:
        first_word = s.split(' ', 1)[0]
        if first_word in LOWER_LEAD_DETS:
            s = first_word.lower() + s[len(first_word):]
    return s


def fill_template(template: str, about: str, known: dict[str, str]) -> str | None:
    # Check if {about} is at start of a sentence
    at = template.find('{about}')
    if at < 0:
        return None
    prefix = template[:at]
    at_start = at == 0 or bool(re.search(r'[.!?]\s+$', prefix))
    formatted = format_about(about, at_start)
    if not formatted:
        return None
    out = template.replace('{about}', formatted, 1)
    for hole in HOLE_RE.findall(out):
        val = known.get(hole)
        if not val:
            return None
        val_s = norm_text(str(val))
        idx = out.find('{' + hole + '}')
        if idx == 0 or bool(re.search(r'[.!?]\s+$', out[:idx])):
            val_s = val_s[0].upper() + val_s[1:]
        out = out.replace('{' + hole + '}', val_s)
    return out


def near_duplicate(a_key: str, a_toks: set[str], b_key: str, b_toks: set[str]) -> bool:
    if a_key == b_key:
        return True
    if a_toks and b_toks:
        inter = len(a_toks & b_toks)
        union = len(a_toks | b_toks)
        if union >= 3 and inter / union >= 0.76:
            return True
    if abs(len(a_key) - len(b_key)) <= max(6, int(0.25 * max(len(a_key), len(b_key)))):
        if SequenceMatcher(None, a_key, b_key).ratio() >= 0.85:
            return True
    return False


def load_holdout_ids(out_dir: Path) -> set[str]:
    holdout_ids: set[str] = set()
    hp = out_dir / 'fit-holdout.jsonl'
    if not hp.exists():
        return holdout_ids
    for line in hp.read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
        rid = r['id']
        holdout_ids.add(rid)
        for idx in range(len(r.get('turns') or [])):
            holdout_ids.add(f'{rid}-{idx}')
    return holdout_ids


def load_mined_pairs(talk_dir: Path, holdout_ids: set[str]):
    items = {}
    for p in sorted(glob.glob(str(talk_dir / 'mine-items-*.jsonl'))):
        for l in open(p, encoding='utf-8'):
            if l.strip():
                d = json.loads(l)
                items[d['id']] = d
    pairs = []
    skipped_holdout = 0
    for p in sorted(glob.glob(str(talk_dir / 'out/mine-*.txt'))):
        for l in open(p, encoding='utf-8'):
            s = l.strip()
            if not s.startswith('{'):
                continue
            try:
                d = json.loads(s)
            except json.JSONDecodeError:
                continue
            mid = d.get('id')
            x = items.get(mid)
            if not x:
                continue
            if mid in holdout_ids:
                skipped_holdout += 1
                continue
            pairs.append((x, d))
    return pairs, skipped_holdout


def prefilter_candidates(pairs, sensitive_topics: set[str]):
    drops = Counter()
    candidates = []
    seen_global = set()
    bucket_seen: dict[tuple, list[tuple[str, set[str]]]] = defaultdict(list)

    for x, d in pairs:
        t_raw = d.get('template')
        about = d.get('about')
        kind = d.get('kind')
        if not t_raw or not isinstance(t_raw, str) or '{about}' not in t_raw or not about or kind in (None, 'none'):
            continue
        t = norm_text(t_raw)
        if t.count('{about}') != 1:
            drops['multi_about'] += 1
            continue
        holes = HOLE_RE.findall(t)
        if any(h not in VALID_HOLES for h in holes):
            drops['bad_hole'] += 1
            continue
        if not t or t[-1] not in '.!?':
            drops['no_end_punct'] += 1
            continue
        if '!!' in t or '??' in t or '!?' in t or '?!' in t:
            drops['excess_punct'] += 1
            continue
        if not all(ord(c) < 128 for c in t):
            drops['non_ascii'] += 1
            continue
        nwords = len(words_of(t))
        if nwords < 3 or nwords > 24:
            drops['word_count'] += 1
            continue
        if DET_BEFORE_ABOUT.search(t):
            drops['det_before_about'] += 1
            continue
        if VERB_AGREE_AFTER_ABOUT.search(t):
            drops['verb_agree'] += 1
            continue
        if ADVICE_RE.search(t):
            drops['advice'] += 1
            continue
        if BODY_PAST_RE.search(t):
            drops['body_past'] += 1
            continue
        ns = count_sentences(t)
        nq = t.count('?')
        if ns > 2 or nq > 1:
            drops['sent_q_limit'] += 1
            continue
        mv = x['move']
        if mv in ('ask', 'more', 'offer') and nq != 1:
            drops['move_needs_q'] += 1
            continue
        if mv in ('comment', 'close', 'none') and nq != 0:
            drops['move_no_q'] += 1
            continue
        if mv == 'offer' and not OFFER_RE.search(t):
            drops['offer_not_sketch'] += 1
            continue
        needs = []
        for h in holes:
            if h in FACT_HOLES and h not in needs:
                needs.append(h)
        if mv == 'recall' and not needs:
            drops['recall_no_fact'] += 1
            continue
        field = x.get('field') if mv == 'ask' else None
        if mv == 'ask' and not field:
            drops['ask_no_field'] += 1
            continue
        if x.get('topic') in sensitive_topics and '!' in t:
            drops['sensitive_excl'] += 1
            continue

        nk = norm_key(t)
        if nk in seen_global:
            drops['exact_dup'] += 1
            continue
        bk = (x['act'], mv, kind, field)
        toks = set(w.lower() for w in words_of(t))
        if any(near_duplicate(nk, toks, pk, pt) for pk, pt in bucket_seen[bk]):
            drops['near_dup_pre'] += 1
            continue

        seen_global.add(nk)
        bucket_seen[bk].append((nk, toks))
        candidates.append({
            'id': d['id'],
            'template': t,
            'act': x['act'],
            'move': mv,
            'kind': kind,
            'tone': x['tone'],
            'topic': x['topic'],
            'field': field,
            'needs': needs,
            'sentences': ns,
            'questions': nq,
            'src_about': about,
            'src_line': x['line'],
        })
    return candidates, drops


def build_test_pool(pairs):
    """Build index of real non-holdout lines with valid about & kind for 3-line testing."""
    pool_amk = defaultdict(list)
    pool_ak = defaultdict(list)
    pool_k = defaultdict(list)
    for x, d in pairs:
        about = d.get('about')
        kind = d.get('kind')
        if not about or kind in (None, 'none'):
            continue
        if not format_about(about, False):
            continue
        entry = {
            'id': d['id'],
            'line': norm_text(x['line']),
            'about': norm_text(about),
            'act': x['act'],
            'move': x['move'],
            'kind': kind,
            'tone': x['tone'],
            'topic': x['topic'],
            'field': x.get('field'),
            'known': {k: norm_text(str(v)) for k, v in (x.get('known') or {}).items() if v},
        }
        pool_amk[(x['act'], x['move'], kind)].append(entry)
        pool_ak[(x['act'], kind)].append(entry)
        pool_k[kind].append(entry)
    return pool_amk, pool_ak, pool_k


def pick_three_tests(cand: dict, pool_amk, pool_ak, pool_k, rng: random.Random):
    """Pick 3 OTHER real lines with same (act, kind, move) (relaxing move only if <3)."""
    needs = cand['needs']
    field = cand['field']
    src_id = cand['id']
    src_about_lo = cand['src_about'].lower()

    def eligible(e, require_needs=True):
        if e['id'] == src_id or e['about'].lower() == src_about_lo:
            return False
        if field and e['known'].get(field):
            return False
        if require_needs and any(not e['known'].get(h) for h in needs):
            return False
        return True

    # Tiered search: exact (act, move, kind) -> (act, kind) -> (kind)
    tiers = [
        pool_amk.get((cand['act'], cand['move'], cand['kind']), []),
        pool_ak.get((cand['act'], cand['kind']), []),
        pool_k.get(cand['kind'], []),
    ]
    picked = []
    used_ids = {src_id}
    used_abouts = {src_about_lo}
    cand_tg = tone_group(cand['tone'])

    def line_rank(e):
        # Prefer clean ASCII lines, same tone polarity, different topic (so test truly checks generality!)
        clean_ascii = all(ord(ch) < 128 for ch in e['line'])
        same_tone = e['tone'] == cand['tone']
        same_tg = tone_group(e['tone']) == cand_tg
        return (not clean_ascii, not same_tg, not same_tone, e['topic'] == cand['topic'])

    # Try with real known facts on the line first
    for tier in tiers:
        opts = [e for e in tier if e['id'] not in used_ids and e['about'].lower() not in used_abouts and eligible(e, True)]
        rng.shuffle(opts)
        opts.sort(key=line_rank)
        for e in opts:
            filled = fill_template(cand['template'], e['about'], e['known'])
            if not filled:
                continue
            picked.append((e, filled, 'exact' if tier is tiers[0] else 'relaxed'))
            used_ids.add(e['id'])
            used_abouts.add(e['about'].lower())
            if len(picked) == 3:
                return picked

    # If template has fact holes and fewer than 3 lines naturally carried all those known facts,
    # borrow real known values from a deterministic sample of real profiles for testing syntax/truth.
    if len(picked) < 3 and needs:
        sample_known = {
            'name': 'Marta', 'city': 'Leeds', 'work': 'nurse',
            'hobby': 'chess', 'likes': 'jazz', 'goal': 'learn the violin',
        }
        for tier in tiers:
            opts = [e for e in tier if e['id'] not in used_ids and e['about'].lower() not in used_abouts and eligible(e, False)]
            rng.shuffle(opts)
            for e in opts:
                merged_known = {**sample_known, **e['known']}
                filled = fill_template(cand['template'], e['about'], merged_known)
                if not filled:
                    continue
                picked.append((e, filled, 'borrowed-known'))
                used_ids.add(e['id'])
                used_abouts.add(e['about'].lower())
                if len(picked) == 3:
                    return picked
    return picked


def select_diverse(candidates: list[dict], target: int, rng: random.Random) -> list[dict]:
    """Stratified round-robin selection across (act, move, kind) (and field for ask) maximizing opening variety."""
    groups = defaultdict(list)
    for c in candidates:
        key = (c['act'], c['move'], c['kind'], c['field'] if c['move'] == 'ask' else None)
        groups[key].append(c)

    for k in groups:
        rng.shuffle(groups[k])
        groups[k].sort(key=generality_score)

    selected = []
    seen_openings = Counter()
    keys = sorted(groups.keys(), key=lambda k: -len(groups[k]))
    max_per_bucket = 60
    per_bucket = Counter()

    progress = True
    while len(selected) < target and progress:
        progress = False
        for k in keys:
            if len(selected) >= target:
                break
            if per_bucket[k] >= max_per_bucket or not groups[k]:
                continue
            # Among the top-ranked (most general) candidates in this bucket, prefer an unused 3-word opening
            best_idx = 0
            search_cap = min(len(groups[k]), 8)
            for i in range(search_cap):
                c = groups[k][i]
                op3 = ' '.join(words_of(c['template'].lower())[:3])
                if seen_openings[op3] == 0:
                    best_idx = i
                    break
            c = groups[k].pop(best_idx)
            op3 = ' '.join(words_of(c['template'].lower())[:3])
            seen_openings[op3] += 1
            per_bucket[k] += 1
            selected.append(c)
            progress = True
    return selected


def cmd_prepare(args):
    rng = random.Random(args.seed)
    labels = json.loads((args.talk_dir / 'labels.json').read_text(encoding='utf-8'))
    sensitive = set(labels['sensitiveTopics'])
    holdout_ids = load_holdout_ids(args.out_dir)

    pairs, skipped_holdout = load_mined_pairs(args.talk_dir, holdout_ids)
    candidates, pre_drops = prefilter_candidates(pairs, sensitive)
    pool_amk, pool_ak, pool_k = build_test_pool(pairs)

    selected = select_diverse(candidates, args.target, rng)

    # Attach 3 test lines to each selected candidate
    prepared = []
    no_tests = 0
    tier_counts = Counter()
    for c in selected:
        tests = pick_three_tests(c, pool_amk, pool_ak, pool_k, rng)
        if len(tests) < 3:
            no_tests += 1
            continue
        for _, _, tag in tests:
            tier_counts[tag] += 1
        c['tests'] = [
            {'tid': e['id'], 'v': e['line'], 'about': e['about'], 'r': filled}
            for e, filled, _ in tests
        ]
        prepared.append(c)

    calls_dir = args.out_dir / 'judge-calls'
    calls_dir.mkdir(parents=True, exist_ok=True)
    # Clean old judge-calls files if any
    for old in calls_dir.glob('judge-*'):
        old.unlink()

    batch_size = args.batch_size
    batches = []
    for i in range(0, len(prepared), batch_size):
        chunk = prepared[i:i + batch_size]
        bname = f'judge-{i // batch_size:03d}'
        items_path = calls_dir / f'{bname}.items.jsonl'
        prompt_path = calls_dir / f'{bname}.txt'

        items_path.write_text(''.join(json.dumps(c, ensure_ascii=False) + '\n' for c in chunk), encoding='utf-8')
        prompt_lines = []
        for c in chunk:
            obj = {
                'id': c['id'],
                'act': c['act'],
                'move': c['move'],
                'kind': c['kind'],
                'tone': c['tone'],
                **({'field': c['field']} if c['field'] else {}),
                'template': c['template'],
                't1': {'v': c['tests'][0]['v'], 'about': c['tests'][0]['about'], 'r': c['tests'][0]['r']},
                't2': {'v': c['tests'][1]['v'], 'about': c['tests'][1]['about'], 'r': c['tests'][1]['r']},
                't3': {'v': c['tests'][2]['v'], 'about': c['tests'][2]['about'], 'r': c['tests'][2]['r']},
            }
            prompt_lines.append(json.dumps(obj, ensure_ascii=False))
        prompt_path.write_text(JUDGE_BRIEF + '\n# Items\n\n' + '\n'.join(prompt_lines) + '\n', encoding='utf-8')
        batches.append(bname)

    (calls_dir / 'list.txt').write_text('\n'.join(batches) + '\n', encoding='utf-8')
    prep_report = {
        'non_holdout_pairs': len(pairs),
        'skipped_holdout': skipped_holdout,
        'prefilter_kept': len(candidates),
        'prefilter_drops': dict(pre_drops),
        'selected_target': args.target,
        'prepared': len(prepared),
        'no_three_tests': no_tests,
        'test_tiers': dict(tier_counts),
        'batches': len(batches),
        'batch_size': batch_size,
        'distinct_amk_prepared': len({(c['act'], c['move'], c['kind']) for c in prepared}),
    }
    (args.out_dir / 'judge-prep.json').write_text(json.dumps(prep_report, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(prep_report, indent=2))


def cmd_collect(args):
    calls_dir = args.out_dir / 'judge-calls'
    out_dir = args.out_dir / 'judge-out'

    items_by_id = {}
    for p in sorted(calls_dir.glob('judge-*.items.jsonl')):
        for l in p.read_text(encoding='utf-8').splitlines():
            if l.strip():
                d = json.loads(l)
                items_by_id[d['id']] = d

    verdicts = {}
    parse_bad = 0
    files_read = 0
    for p in sorted(out_dir.glob('judge-*.txt')):
        files_read += 1
        for l in p.read_text(encoding='utf-8').splitlines():
            s = l.strip()
            if not s.startswith('{'):
                continue
            try:
                d = json.loads(s)
            except json.JSONDecodeError:
                parse_bad += 1
                continue
            vid = d.get('id')
            ok = d.get('ok')
            if isinstance(vid, str) and isinstance(ok, list) and len(ok) == 3 and all(v in (0, 1, True, False) for v in ok):
                verdicts[vid] = [1 if v else 0 for v in ok]
            else:
                parse_bad += 1

    score_counts = Counter()
    pass3_raw, pass2_raw = [], []
    for vid, ok in verdicts.items():
        item = items_by_id.get(vid)
        if not item:
            continue
        sc = sum(ok)
        score_counts[sc] += 1
        rec = {
            'id': item['id'],
            'text': item['template'],
            'act': item['act'],
            'move': item['move'],
            'kind': item['kind'],
            'tone': item['tone'],
            'topic': item['topic'],
            'field': item['field'],
            'needs': item['needs'],
            'sentences': item['sentences'],
            'questions': item['questions'],
            'ok': ok,
            'score': sc,
        }
        if sc == 3:
            pass3_raw.append(rec)
        elif sc == 2:
            pass2_raw.append(rec)

    def dedup(rows):
        kept = []
        seen_global = set()
        bucket_seen = defaultdict(list)
        dups = 0
        for r in rows:
            nk = norm_key(r['text'])
            if nk in seen_global:
                dups += 1
                continue
            bk = (r['act'], r['move'], r['kind'], r['field'])
            toks = set(w.lower() for w in words_of(r['text']))
            if any(near_duplicate(nk, toks, pk, pt) for pk, pt in bucket_seen[bk]):
                dups += 1
                continue
            seen_global.add(nk)
            bucket_seen[bk].append((nk, toks))
            kept.append(r)
        return kept, dups

    kept3, dups3 = dedup(pass3_raw)
    kept2, dups2 = dedup(pass2_raw)

    (args.out_dir / 'templates-3of3.jsonl').write_text(
        ''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in kept3), encoding='utf-8'
    )
    (args.out_dir / 'templates-2of3.jsonl').write_text(
        ''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in kept2), encoding='utf-8'
    )

    amk3 = Counter((r['act'], r['move'], r['kind']) for r in kept3)
    report = {
        'judge_files_read': files_read,
        'prepared_items': len(items_by_id),
        'judged_items': len(verdicts),
        'parse_bad': parse_bad,
        'scores': {str(k): score_counts[k] for k in (3, 2, 1, 0)},
        'pass3_raw': len(pass3_raw),
        'pass3_dedup_dropped': dups3,
        'pass3_kept': len(kept3),
        'pass2_raw': len(pass2_raw),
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
    p1 = sub.add_parser('prepare')
    p1.add_argument('--talk-dir', type=Path, default=DEFAULT_TALK_DIR)
    p1.add_argument('--out-dir', type=Path, default=DEFAULT_OUT_DIR)
    p1.add_argument('--target', type=int, default=4200)
    p1.add_argument('--batch-size', type=int, default=70)
    p1.add_argument('--seed', type=int, default=2026)

    p2 = sub.add_parser('collect')
    p2.add_argument('--out-dir', type=Path, default=DEFAULT_OUT_DIR)

    args = ap.parse_args()
    if args.cmd == 'prepare':
        cmd_prepare(args)
    else:
        cmd_collect(args)


if __name__ == '__main__':
    main()
