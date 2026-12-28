#!/usr/bin/env python3
"""Gather smallTalk pieces from runs/v42/talk/out/pieces-*.txt (and optional extra/repair files)
into sop-llm-dataset/worlds/misc/editor/talk.json.

Validates every condition against runs/v42/talk/labels.json, drops duplicates, near-duplicates,
and pieces violating the brief's rules, and reports coverage / thin slots:
- every act with each of its tones must have >= 6 choices
- every topic with a good tone (cheerful/neutral) and a bad tone (low/worried/annoyed) must have >= 6 choices
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from difflib import SequenceMatcher
import glob
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]  # wireVM-webmeet
DEFAULT_TALK_DIR = ROOT / 'runs/v42/talk'
DEFAULT_OUT = ROOT.parent / 'sop-llm-dataset/worlds/misc/editor/talk.json'
DEFAULT_REPORT = DEFAULT_TALK_DIR / 'program2/book-report.json'
DEFAULT_TEMPLATES = DEFAULT_TALK_DIR / 'program2/templates-3of3.jsonl'
DEFAULT_EXTRA = DEFAULT_TALK_DIR / 'program/extra-pieces.jsonl'
DEFAULT_REMOVE = DEFAULT_TALK_DIR / 'program2/remove-pieces.json'
DEFAULT_REMOVE_TEMPLATES = DEFAULT_TALK_DIR / 'program2/remove-templates.json'

VALID_PARTS = {'reaction', 'line', 'move'}
VALID_HOLES = {'name', 'city', 'work', 'hobby', 'likes', 'goal'}
DEFAULT_KINDS = [
    'person', 'animal', 'place', 'thing', 'food', 'activity',
    'event', 'work', 'subject', 'time', 'body', 'none',
]
SOCIAL_ACTS = ['greeting', 'farewell', 'thanks', 'praise', 'apology', 'complaint', 'listen', 'plain', 'about-assistant']
ABSTRACT_TOPICS = [
    'other', 'mood', 'sleep', 'news', 'language', 'screen', 'music', 'drawing', 'assistant',
    'family', 'children', 'love', 'friends', 'day', 'place', 'home', 'work', 'shopping',
    'food', 'neighbours', 'games', 'colleagues', 'school', 'tech', 'books', 'science',
    'community', 'plans', 'memories', 'deadline', 'meeting', 'career',
]
TONE_GROUPS = {'positive': ['cheerful', 'playful'], 'heavy': ['low', 'worried', 'annoyed']}
FALLBACKS = {'ask': ['more', 'comment', 'none'], 'recall': ['comment', 'more', 'none'], 'streak': ['comment', 'recall', 'none']}
GOOD_TONES = ('cheerful', 'neutral')
BAD_TONES = ('low', 'worried', 'annoyed')

# Forbidden clichés and violations named in the brief (pieces-00.txt)
FORBIDDEN_EXACT = {
    'carry on',
    "i'm with you",
    'i am with you',
    'noted',
}
FORBIDDEN_BODY_PAST = re.compile(
    r"\b(?:my mother|my father|my mum|my dad|my family|my sister|my brother|my kids|my dog|my cat|"
    r"my house|my flat|my home|when i was a kid|when i was young|in my childhood|"
    r"my hands|my feet|my back hurts|i ate|i slept|i woke up|last night i)\b",
    re.I,
)
SENSITIVE_ADVICE = re.compile(
    r"\b(?:you should|you ought to|you must|try to|make sure you|have you tried|"
    r"see a doctor|go to the doctor|take some|take a pill|invest in|budget better|"
    r"call the police|leave them|you need to)\b",
    re.I,
)
HOLE_RE = re.compile(r'\{([a-zA-Z0-9_]+)\}')
WORD_RE = re.compile(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*")


def norm_text(s: str) -> str:
    s = s.replace('’', "'").replace('“', '"').replace('”', '"').replace('—', ' - ').replace('--', ' - ')
    return re.sub(r'\s+', ' ', s).strip()


def norm_key(s: str) -> str:
    s = norm_text(s).lower()
    s = re.sub(r'\{[a-z]+\}', '{x}', s)
    s = re.sub(r"[^a-z0-9{}' ]+", ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def words_of(s: str) -> list[str]:
    cleaned = HOLE_RE.sub('hole', s)
    return WORD_RE.findall(cleaned)


def count_sentences(s: str) -> int:
    # Count terminal sentence boundaries (. ! ?), treating ... as one
    s = s.strip()
    if not s:
        return 0
    s = re.sub(r'\.{2,}', '.', s)
    parts = [p.strip() for p in re.split(r'[.!?]+', s) if p.strip()]
    return max(1, len(parts))


def count_questions(s: str) -> int:
    return s.count('?')


def normalize_list_or_null(val, allowed: set[str], name: str):
    if val is None:
        return None, None
    if isinstance(val, str):
        val = [val]
    if not isinstance(val, list) or not val:
        return None, f'bad_{name}_type'
    bad = [x for x in val if not isinstance(x, str) or x not in allowed]
    if bad:
        return None, f'invalid_{name}'
    # Deduplicate preserving order
    seen = []
    for x in val:
        if x not in seen:
            seen.append(x)
    return seen, None


def validate_piece(raw: dict, labels: dict) -> tuple[dict | None, str | None]:
    if not isinstance(raw, dict):
        return None, 'not_object'
    part = raw.get('part')
    if part not in VALID_PARTS:
        return None, 'invalid_part'

    text = raw.get('text')
    if not isinstance(text, str) or not text.strip():
        return None, 'empty_text'
    text = norm_text(text)

    # Check punctuation and basic shape
    if text[-1] not in '.!?':
        return None, 'missing_end_punct'
    if '!!' in text or '??' in text or '!?' in text or '?!' in text:
        return None, 'excess_punct'
    if '\n' in text or '\t' in text:
        return None, 'multiline'

    acts_set = {x['value'] for x in labels['act']}
    tones_set = {x['value'] for x in labels['tone']}
    topics_set = {x['value'] for x in labels['topic']}
    moves_set = {x['value'] for x in labels['move']} - {'none'}
    fields_set = {x['value'] for x in labels['field']}
    sensitive_set = set(labels['sensitiveTopics'])

    act, err = normalize_list_or_null(raw.get('act'), acts_set, 'act')
    if err:
        return None, err
    tone, err = normalize_list_or_null(raw.get('tone'), tones_set, 'tone')
    if err:
        return None, err
    topic, err = normalize_list_or_null(raw.get('topic'), topics_set, 'topic')
    if err:
        return None, err

    move = raw.get('move')
    if move is not None:
        if not isinstance(move, str) or move not in moves_set:
            return None, 'invalid_move'

    field = raw.get('field')
    if field is not None:
        if not isinstance(field, str) or field not in fields_set:
            return None, 'invalid_field'

    needs_raw = raw.get('needs')
    if needs_raw is None:
        needs_raw = []
    if not isinstance(needs_raw, list) or any(not isinstance(x, str) or x not in VALID_HOLES for x in needs_raw):
        return None, 'invalid_needs'
    needs = []
    for x in needs_raw:
        if x not in needs:
            needs.append(x)

    beside = raw.get('beside')
    if not isinstance(beside, bool):
        return None, 'invalid_beside'

    # Part-specific structural constraints
    if part == 'reaction':
        if act is None:
            return None, 'reaction_without_act'
        if move is not None or field is not None:
            return None, 'reaction_with_move_or_field'
    elif part == 'line':
        if topic is None:
            return None, 'line_without_topic'
        if move is not None or field is not None:
            return None, 'line_with_move_or_field'
    elif part == 'move':
        if move is None:
            return None, 'move_without_move'
        if move == 'ask' and field is None:
            return None, 'ask_without_field'
        if move != 'ask' and field is not None:
            return None, 'field_without_ask'
        if move == 'recall' and not needs:
            return None, 'recall_without_needs'

    # Holes in text must match needs exactly
    holes_in_text = HOLE_RE.findall(text)
    if any(h not in VALID_HOLES for h in holes_in_text):
        return None, 'unknown_hole'
    if set(holes_in_text) != set(needs):
        return None, 'needs_hole_mismatch'
    # Also ensure no stray { or }
    cleaned_braces = HOLE_RE.sub('', text)
    if '{' in cleaned_braces or '}' in cleaned_braces:
        return None, 'malformed_braces'

    # Brief rules: word count, sentences, questions, banned clichés, voice
    words = words_of(text)
    nwords = len(words)
    if beside:
        if nwords < 1 or nwords > 5:
            return None, 'beside_word_count'
    else:
        if nwords < 2 or nwords > 16:
            return None, 'word_count'

    nsent = count_sentences(text)
    nq = count_questions(text)
    if nsent > 2:
        return None, 'too_many_sentences'
    if nq > 1:
        return None, 'too_many_questions'
    if beside and (nsent > 1 or nq > 0):
        return None, 'beside_not_single_clause'
    if part == 'move' and move == 'ask' and nq != 1:
        return None, 'ask_not_question'
    if part == 'move' and move == 'comment' and nq > 0:
        return None, 'comment_has_question'
    if part == 'move' and move == 'offer' and nq != 1:
        return None, 'offer_not_question'

    nk = norm_key(text)
    if nk in FORBIDDEN_EXACT:
        return None, 'forbidden_cliche'
    if FORBIDDEN_BODY_PAST.search(text):
        return None, 'claims_body_or_past'

    # Sensitive topic checks
    if topic and any(t in sensitive_set for t in topic):
        if tone and 'playful' in tone:
            tone = [t for t in tone if t != 'playful']
            if not tone:
                return None, 'sensitive_playful'
        if SENSITIVE_ADVICE.search(text):
            return None, 'sensitive_advice'
        if '!' in text:
            return None, 'sensitive_exclamation'

    return {
        'part': part,
        'text': text,
        'act': act,
        'tone': tone,
        'topic': topic,
        'move': move,
        'field': field,
        'needs': needs,
        'beside': beside,
        'sentences': nsent,
        'questions': nq,
    }, None


def near_duplicate(a_key: str, a_toks: set[str], b_key: str, b_toks: set[str]) -> bool:
    if a_key == b_key:
        return True
    if a_toks and b_toks:
        inter = len(a_toks & b_toks)
        union = len(a_toks | b_toks)
        if union >= 3 and inter / union >= 0.78:
            return True
    if abs(len(a_key) - len(b_key)) <= max(6, int(0.25 * max(len(a_key), len(b_key)))):
        if SequenceMatcher(None, a_key, b_key).ratio() >= 0.86:
            return True
    return False


def bucket_key(p: dict) -> tuple:
    if p['part'] == 'reaction':
        return ('reaction', tuple(sorted(p['act'] or [])))
    if p['part'] == 'line':
        return ('line', tuple(sorted(p['topic'] or [])))
    return ('move', p['move'], p['field'])


def load_jsonl_lines(path: Path):
    rows = []
    bad_json = 0
    for line in path.read_text(encoding='utf-8').splitlines():
        s = line.strip()
        if not s or not s.startswith('{'):
            continue
        try:
            rows.append(json.loads(s))
        except json.JSONDecodeError:
            bad_json += 1
    return rows, bad_json


def check_coverage(pieces: list[dict], labels: dict, min_count: int = 6):
    acts = [x['value'] for x in labels['act']]
    tones = [x['value'] for x in labels['tone']]
    topics = [x['value'] for x in labels['topic']]
    fields = [x['value'] for x in labels['field']]
    sensitive = set(labels['sensitiveTopics'])

    reactions = [p for p in pieces if p['part'] == 'reaction']
    lines = [p for p in pieces if p['part'] == 'line']
    moves = [p for p in pieces if p['part'] == 'move']

    thin = {'act_tone': [], 'act_beside': [], 'topic_good': [], 'topic_bad': [], 'ask_field': [], 'recall_need': [], 'move_kind': []}

    # Check every act x tone and beside count
    act_tone_counts = {}
    for act in acts:
        act_pieces = [p for p in reactions if p['act'] and act in p['act']]
        beside_n = sum(1 for p in act_pieces if p['beside'])
        if beside_n < min_count:
            thin['act_beside'].append({'act': act, 'count': beside_n})
        act_tone_counts[act] = {}
        for tone in tones:
            n = sum(1 for p in act_pieces if p['tone'] is None or tone in p['tone'])
            act_tone_counts[act][tone] = n
            if n < min_count:
                thin['act_tone'].append({'act': act, 'tone': tone, 'count': n})

    # Check every topic good (cheerful/neutral) and bad (low/worried/annoyed)
    topic_counts = {}
    for topic in topics:
        tp = [p for p in lines if p['topic'] and topic in p['topic']]
        good_n = sum(1 for p in tp if p['tone'] is None or any(t in p['tone'] for t in GOOD_TONES))
        bad_n = sum(1 for p in tp if p['tone'] is None or any(t in p['tone'] for t in BAD_TONES))
        # Also verify specific good (cheerful & neutral each) and specific bad (low, worried, annoyed each)
        per_tone = {t: sum(1 for p in tp if p['tone'] is None or t in p['tone']) for t in tones}
        topic_counts[topic] = {'total': len(tp), 'good': good_n, 'bad': bad_n, 'per_tone': per_tone}
        if good_n < min_count:
            thin['topic_good'].append({'topic': topic, 'count': good_n})
        if bad_n < min_count:
            thin['topic_bad'].append({'topic': topic, 'count': bad_n})
        # Check individual tones inside good/bad too
        for t in GOOD_TONES:
            if per_tone[t] < min_count:
                thin['topic_good'].append({'topic': topic, 'tone': t, 'count': per_tone[t]})
        for t in BAD_TONES:
            if per_tone[t] < min_count:
                thin['topic_bad'].append({'topic': topic, 'tone': t, 'count': per_tone[t]})

    # Moves coverage
    for f in fields:
        n = sum(1 for p in moves if p['move'] == 'ask' and p['field'] == f)
        if n < min_count:
            thin['ask_field'].append({'field': f, 'count': n})
    for need in ('city', 'work', 'hobby', 'likes', 'goal'):
        n = sum(1 for p in moves if p['move'] == 'recall' and need in p['needs'])
        if n < min_count:
            thin['recall_need'].append({'need': need, 'count': n})
    for mk in ('more', 'comment', 'offer', 'back', 'close'):
        n = sum(1 for p in moves if p['move'] == mk)
        if n < min_count:
            thin['move_kind'].append({'move': mk, 'count': n})

    return thin, act_tone_counts, topic_counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--talk-dir', type=Path, default=DEFAULT_TALK_DIR)
    ap.add_argument('--labels', type=Path, default=None)
    ap.add_argument('--templates', type=Path, default=DEFAULT_TEMPLATES)
    ap.add_argument('--out', type=Path, default=DEFAULT_OUT)
    ap.add_argument('--report', type=Path, default=DEFAULT_REPORT)
    ap.add_argument('--extra', type=Path, action='append', default=[])
    ap.add_argument('--remove', type=Path, default=DEFAULT_REMOVE, help='Optional JSON file of texts/keys to drop during reading audit')
    ap.add_argument('--remove-templates', type=Path, default=DEFAULT_REMOVE_TEMPLATES, help='Optional JSON file of template IDs or texts to drop')
    ap.add_argument('--min-count', type=int, default=6)
    args = ap.parse_args()

    labels_path = args.labels or (
        args.talk_dir / 'program2/labels.json' if (args.talk_dir / 'program2/labels.json').exists() else args.talk_dir / 'labels.json'
    )
    labels = json.loads(labels_path.read_text(encoding='utf-8'))
    kinds_list = [x['value'] if isinstance(x, dict) else x for x in labels.get('kind', [])] or list(DEFAULT_KINDS)
    piece_files = sorted(glob.glob(str(args.talk_dir / 'out/pieces-*.txt')))
    sources = [(Path(p), 'generated') for p in piece_files]
    extras = list(args.extra) if args.extra else ([DEFAULT_EXTRA] if DEFAULT_EXTRA.exists() else [])
    for extra in extras:
        if extra.exists():
            sources.append((extra, 'authored'))

    removed_keys = set()
    if args.remove and args.remove.exists():
        rem_data = json.loads(args.remove.read_text(encoding='utf-8'))
        for item in rem_data:
            removed_keys.add(norm_key(item))

    stats = Counter()
    drop_reasons = Counter()
    drop_examples = defaultdict(list)
    raw_total = 0

    kept_all = []
    seen_global = set()
    bucket_seen: dict[tuple, list[tuple[str, set[str]]]] = defaultdict(list)

    for src_path, origin in sources:
        rows, bad_json = load_jsonl_lines(src_path)
        if bad_json:
            drop_reasons['bad_json'] += bad_json
        stats[f'files_{origin}'] += 1
        for raw in rows:
            raw_total += 1
            stats[f'raw_{origin}'] += 1
            piece, err = validate_piece(raw, labels)
            if err:
                drop_reasons[err] += 1
                if len(drop_examples[err]) < 5:
                    drop_examples[err].append(raw.get('text', str(raw)[:80]))
                continue

            nk = norm_key(piece['text'])
            if nk in removed_keys:
                drop_reasons['removed_by_reading_audit'] += 1
                continue

            # Exact duplicate across whole book
            if nk in seen_global:
                drop_reasons['exact_duplicate'] += 1
                if len(drop_examples['exact_duplicate']) < 5:
                    drop_examples['exact_duplicate'].append(piece['text'])
                continue

            # Near duplicate within same bucket
            bk = bucket_key(piece)
            toks = set(w.lower() for w in words_of(piece['text']))
            is_near = False
            for prev_k, prev_toks in bucket_seen[bk]:
                if near_duplicate(nk, toks, prev_k, prev_toks):
                    is_near = True
                    break
            if is_near:
                drop_reasons['near_duplicate'] += 1
                if len(drop_examples['near_duplicate']) < 5:
                    drop_examples['near_duplicate'].append(piece['text'])
                continue

            seen_global.add(nk)
            bucket_seen[bk].append((nk, toks))
            piece['origin'] = origin
            kept_all.append(piece)

    # Assign stable deterministic IDs per part
    reactions = [p for p in kept_all if p['part'] == 'reaction']
    lines = [p for p in kept_all if p['part'] == 'line']
    moves = [p for p in kept_all if p['part'] == 'move']

    def stamp(items, prefix):
        out = []
        for idx, p in enumerate(items, 1):
            out.append({
                'id': f'{prefix}{idx:04d}',
                'text': p['text'],
                'act': p['act'],
                'tone': p['tone'],
                'topic': p['topic'],
                'move': p['move'],
                'field': p['field'],
                'needs': p['needs'],
                'beside': p['beside'],
                'sentences': p['sentences'],
                'questions': p['questions'],
            })
        return out

    # Load and validate judged {about} templates
    acts_set = {x['value'] for x in labels['act']}
    tones_set = {x['value'] for x in labels['tone']}
    topics_set = {x['value'] for x in labels['topic']}
    moves_set = {x['value'] for x in labels['move']}
    fields_set = {x['value'] for x in labels['field']}
    kinds_non_none = set(kinds_list) - {'none'}

    removed_tpl_ids = set()
    removed_tpl_keys = set()
    if args.remove_templates and args.remove_templates.exists():
        for item in json.loads(args.remove_templates.read_text(encoding='utf-8')):
            removed_tpl_ids.add(item)
            removed_tpl_keys.add(norm_key(item))

    templates = []
    tpl_drop = Counter()
    tpl_seen_global = set()
    tpl_bucket_seen: dict[tuple, list[tuple[str, set[str]]]] = defaultdict(list)
    if args.templates and args.templates.exists():
        tpl_rows, bad_t = load_jsonl_lines(args.templates)
        if bad_t:
            tpl_drop['bad_json'] += bad_t
        for raw in tpl_rows:
            if not isinstance(raw, dict):
                tpl_drop['not_object'] += 1
                continue
            src_id = raw.get('id', '')
            text = norm_text(str(raw.get('text', '')))
            if not text or '{about}' not in text or text.count('{about}') != 1:
                tpl_drop['bad_about_hole'] += 1
                continue
            if not all(ord(c) < 128 for c in text) or text[-1] not in '.!?':
                tpl_drop['bad_text'] += 1
                continue
            act_v = raw.get('act')
            move_v = raw.get('move')
            kind_v = raw.get('kind')
            tone_v = raw.get('tone')
            topic_v = raw.get('topic')
            field_v = raw.get('field') if move_v == 'ask' else None
            if act_v not in acts_set or move_v not in moves_set or kind_v not in kinds_non_none:
                tpl_drop['invalid_label'] += 1
                continue
            if move_v == 'ask' and field_v not in fields_set:
                tpl_drop['ask_without_field'] += 1
                continue
            if tone_v is not None and tone_v not in tones_set:
                tone_v = None
            if topic_v is not None and topic_v not in topics_set:
                topic_v = None
            holes = HOLE_RE.findall(text)
            if any(h != 'about' and h not in VALID_HOLES for h in holes):
                tpl_drop['unknown_hole'] += 1
                continue
            needs = []
            for h in holes:
                if h != 'about' and h not in needs:
                    needs.append(h)
            if move_v == 'recall' and not needs:
                tpl_drop['recall_without_needs'] += 1
                continue
            nsent = count_sentences(text)
            nq = count_questions(text)
            if nsent > 2 or nq > 1:
                tpl_drop['sent_or_q_limit'] += 1
                continue
            if move_v in ('ask', 'more', 'offer') and nq != 1:
                tpl_drop['move_needs_q'] += 1
                continue
            if move_v in ('comment', 'close', 'none') and nq != 0:
                tpl_drop['move_no_q'] += 1
                continue
            if FORBIDDEN_BODY_PAST.search(text) or SENSITIVE_ADVICE.search(text):
                tpl_drop['forbidden_voice'] += 1
                continue
            nk = norm_key(text)
            if src_id in removed_tpl_ids or nk in removed_tpl_keys:
                tpl_drop['removed_by_audit'] += 1
                continue
            if nk in tpl_seen_global:
                tpl_drop['exact_duplicate'] += 1
                continue
            bk = (act_v, move_v, kind_v, field_v)
            toks = set(w.lower() for w in words_of(text))
            if any(near_duplicate(nk, toks, pk, pt) for pk, pt in tpl_bucket_seen[bk]):
                tpl_drop['near_duplicate'] += 1
                continue
            tpl_seen_global.add(nk)
            tpl_bucket_seen[bk].append((nk, toks))
            templates.append({
                'src': src_id,
                'text': text,
                'act': act_v,
                'move': move_v,
                'kind': kind_v,
                'tone': [tone_v] if tone_v else None,
                'topic': [topic_v] if topic_v else None,
                'field': field_v,
                'needs': needs,
                'sentences': nsent,
                'questions': nq,
            })

    stamped_templates = [
        {
            'id': f't{idx:04d}',
            'text': t['text'],
            'act': t['act'],
            'move': t['move'],
            'kind': t['kind'],
            'tone': t['tone'],
            'topic': t['topic'],
            'field': t['field'],
            'needs': t['needs'],
            'sentences': t['sentences'],
            'questions': t['questions'],
        }
        for idx, t in enumerate(templates, 1)
    ]

    book_json = {
        'about': (
            'Written pieces and judged {about} templates for smallTalk replies (wireVMTools/misc/talk.mjs), '
            'curated against runs/v42/talk/program2/labels.json. '
            'Compiled to wireVMTools/misc/talk-book.mjs by npm run lookup-book.'
        ),
        'acts': [x['value'] for x in labels['act']],
        'tones': [x['value'] for x in labels['tone']],
        'topics': [x['value'] for x in labels['topic']],
        'moves': [x['value'] for x in labels['move']],
        'fields': [x['value'] for x in labels['field']],
        'kinds': kinds_list,
        'sensitive': list(labels['sensitiveTopics']),
        'socialActs': SOCIAL_ACTS,
        'abstractTopics': ABSTRACT_TOPICS,
        'toneGroups': TONE_GROUPS,
        'fallbacks': FALLBACKS,
        'movesAfterAct': labels['movesAfterAct'],
        'reactions': stamp(reactions, 'r'),
        'lines': stamp(lines, 'l'),
        'moves_pieces': stamp(moves, 'm'),
        'templates': stamped_templates,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(book_json, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')

    thin, act_tone_counts, topic_counts = check_coverage(kept_all, labels, args.min_count)
    tpl_amk = Counter((t['act'], t['move'], t['kind']) for t in templates)
    report = {
        'piece_files_found': len(piece_files),
        'raw_total': raw_total,
        'kept_total': len(kept_all),
        'kept_by_part': {'reaction': len(reactions), 'line': len(lines), 'move': len(moves)},
        'kept_by_origin': dict(Counter(p['origin'] for p in kept_all)),
        'dropped_total': sum(drop_reasons.values()),
        'drop_reasons': dict(drop_reasons),
        'drop_examples': dict(drop_examples),
        'templates_kept': len(stamped_templates),
        'templates_dropped': dict(tpl_drop),
        'templates_distinct_amk': len(tpl_amk),
        'templates_by_act': dict(Counter(t['act'] for t in templates).most_common()),
        'templates_by_move': dict(Counter(t['move'] for t in templates).most_common()),
        'templates_by_kind': dict(Counter(t['kind'] for t in templates).most_common()),
        'thin': thin,
        'thin_counts': {k: len(v) for k, v in thin.items()},
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

    print(f'Files: {len(piece_files)} generated, {stats["files_authored"]} authored')
    print(f'Pieces raw: {raw_total} | Kept: {len(kept_all)} (reactions={len(reactions)}, lines={len(lines)}, moves={len(moves)}) | Dropped: {sum(drop_reasons.values())}')
    print(f'Templates kept: {len(stamped_templates)} across {len(tpl_amk)} (act,move,kind) | Dropped: {dict(tpl_drop)}')
    if drop_reasons:
        print('Drop reasons:', dict(drop_reasons))
    print('Thin summary:', report['thin_counts'])
    for k, items in thin.items():
        if items:
            print(f'  thin {k} ({len(items)}):', items[:10])


if __name__ == '__main__':
    main()
