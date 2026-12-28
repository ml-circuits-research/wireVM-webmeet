#!/usr/bin/env python3
"""Turn ALL runs/v42/talk/out/label-*.txt and out/write-*.txt into fit lines joined with
about and kind from out/mine-*.txt by id:
  {"id","turns":[{"say","before","known","talk","facts","traits","sketch","drawn","act","topic","tone","move","field","kind","about"}]}

Repairs & rules:
- Joins about and kind from out/mine-*.txt by id (rNNNNN for label-*, cNNNNN-k for write-*).
  Non-talk/beside-drawing/plain turns without a mined entry get kind="none", about=null.
  Unmined talk turns get kind=null, about=null so pack-talk masks those slots (-1).
- If a fact's value is not literally in the message, drops ONLY that fact (never the whole
  conversation) and never teaches that fact as known on later turns unless it was literally said.
- drawn is always one of nothing|changed|answered|refused (never a boolean).
- Strips emoji first; leaves out lines/conversations whose characters the word table cannot read.
- Keeps 1 in 20 records out of the fit by sha256(id) into fit-holdout.jsonl.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import glob
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata
import zipfile

HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]
DEFAULT_TALK_DIR = ROOT / 'runs/v42/talk'
DEFAULT_OUT_DIR = DEFAULT_TALK_DIR / 'program2'
DEFAULT_VOCAB_ZIP = ROOT / 'models/textVSA/weights/starts162.zip'

VALID_SCORES = {1, 2, 4, 5}
VALID_DIDS = {'nothing', 'changed', 'answered', 'refused'}
DEFAULT_KINDS = [
    'person', 'animal', 'place', 'thing', 'food', 'activity',
    'event', 'work', 'subject', 'time', 'body', 'none',
]


def parse_axes(axes_md: Path) -> set[str]:
    axes = set()
    for line in axes_md.read_text(encoding='utf-8').splitlines():
        if line.startswith('| ') and not line.startswith('| axis') and not line.startswith('| ---'):
            axis = line.split('|')[1].strip()
            if axis:
                axes.add(axis)
    return axes


def fold_for_match(s: str) -> str:
    return (
        s.replace('’', "'")
        .replace('‘', "'")
        .replace('“', '"')
        .replace('”', '"')
        .lower()
    )


def strip_emoji(s: str) -> str:
    """Remove emoji, variation selectors, ZWJ, skin-tone modifiers, and control/format chars."""
    out = []
    for ch in s:
        cp = ord(ch)
        cat = unicodedata.category(ch)
        if cat in ('Cf', 'Cs', 'Co', 'Cn', 'Cc') or (0xFE00 <= cp <= 0xFE0F) or (0xE0100 <= cp <= 0xE01EF) or cp == 0x20E3:
            if ch in ('\n', '\t', '\r'):
                out.append(' ')
            continue
        if cat in ('So', 'Sk'):
            continue
        out.append(ch)
    return re.sub(r'\s+', ' ', ''.join(out)).strip()


def load_word_table(zip_path: Path) -> dict[str, int]:
    with zipfile.ZipFile(zip_path) as z:
        vocab_list = json.loads(z.read('vocab.json'))
    return {piece: i for i, piece in enumerate(vocab_list)}


def _is_punct_or_symbol(ch: str) -> bool:
    return unicodedata.category(ch).startswith('P') or ch in '$+<=>^`|~'


def _is_cjk(ch: str) -> bool:
    return 0x4E00 <= ord(ch) <= 0x9FFF


def word_pieces(word: str, vocab: dict[str, int]) -> list[int]:
    """Exact mirror of models/textVSA/words.mjs pieces(word, vocab) & BERT BasicTokenizer+WordPiece."""
    plain = word.replace('\u0000', '').replace('\ufffd', '').lower()
    plain = ''.join(c for c in unicodedata.normalize('NFD', plain) if unicodedata.category(c) != 'Mn')
    unk = vocab['[UNK]']
    runs: list[str] = []
    cur: list[str] = []
    for ch in plain:
        cat = unicodedata.category(ch)
        if ch.isspace() or cat.startswith('C'):
            if cur:
                runs.append(''.join(cur))
                cur = []
        elif _is_punct_or_symbol(ch) or _is_cjk(ch):
            if cur:
                runs.append(''.join(cur))
                cur = []
            runs.append(ch)
        else:
            cur.append(ch)
    if cur:
        runs.append(''.join(cur))

    out: list[int] = []
    for run in runs:
        if len(run) > 100:
            out.append(unk)
            continue
        cut: list[int] = []
        i = 0
        while i < len(run):
            j = len(run)
            found = None
            while j > i:
                sub = ('##' if i else '') + run[i:j]
                if sub in vocab:
                    found = vocab[sub]
                    break
                j -= 1
            if found is None:
                cut = [unk]
                break
            cut.append(found)
            i = j
        out.extend(cut)
    return out


def readable_by_word_table(text: str, vocab: dict[str, int]) -> bool:
    """Return True iff every whitespace token produces >=1 piece and NO [UNK] in the word table."""
    unk = vocab['[UNK]']
    tokens = text.split()
    if not tokens:
        return False
    for tok in tokens:
        pids = word_pieces(tok, vocab)
        if not pids or unk in pids:
            return False
    return True


def is_holdout(item_id: str) -> bool:
    digest = sha256(item_id.encode('utf-8')).hexdigest()
    return int(digest[:8], 16) % 20 == 0


def load_jsonl(path: Path):
    rows = []
    bad = 0
    for line in path.read_text(encoding='utf-8').splitlines():
        s = line.strip()
        if not s or not s.startswith('{'):
            continue
        try:
            rows.append(json.loads(s))
        except json.JSONDecodeError:
            bad += 1
    return rows, bad


def load_mined(talk_dir: Path, valid_kinds: set[str]) -> tuple[dict[str, tuple[str | None, str]], Counter]:
    mined: dict[str, tuple[str | None, str]] = {}
    stats = Counter()
    for p in sorted(glob.glob(str(talk_dir / 'out/mine-*.txt'))):
        rows, bad = load_jsonl(Path(p))
        stats['bad_json'] += bad
        for d in rows:
            if not isinstance(d, dict):
                continue
            mid = d.get('id')
            if not isinstance(mid, str) or not mid:
                continue
            kind = d.get('kind')
            about = d.get('about')
            if kind not in valid_kinds:
                stats['invalid_kind'] += 1
                continue
            if kind == 'none' or not isinstance(about, str) or not about.strip():
                mined[mid] = (None, 'none')
                stats['none'] += 1
            else:
                about_clean = strip_emoji(about)
                if not about_clean:
                    mined[mid] = (None, 'none')
                    stats['none'] += 1
                else:
                    mined[mid] = (about_clean, kind)
                    stats['with_about'] += 1
    return mined, stats


def validate_turn(
    *,
    turn_id: str,
    expected_text: str | None,
    segments,
    before: str,
    known: dict,
    prior_told_fields: set[str],
    talk: int,
    act,
    topic,
    tone,
    move,
    field,
    did,
    closed: dict,
    vocab: dict[str, int],
    mined: dict[str, tuple[str | None, str]],
    counters: Counter,
) -> tuple[dict | None, str | None, dict[str, str]]:
    # 1. Segments structure & sum-to-text check
    if not isinstance(segments, list) or not segments:
        return None, 'segments_do_not_add_up', {}
    seg_texts = []
    for seg in segments:
        if not isinstance(seg, dict) or not isinstance(seg.get('text'), str) or not isinstance(seg.get('request'), bool):
            return None, 'segments_do_not_add_up', {}
        seg_texts.append(seg['text'])
    raw_say = ''.join(seg_texts)
    if not raw_say.strip():
        return None, 'segments_do_not_add_up', {}
    if expected_text is not None and raw_say != expected_text:
        return None, 'segments_do_not_add_up', {}

    # Strip emoji first, then check word table readability
    say = strip_emoji(raw_say)
    if say != re.sub(r'\s+', ' ', raw_say).strip():
        counters['emoji_stripped_turns'] += 1
    if not say or not readable_by_word_table(say, vocab):
        return None, 'unreadable_word_table', {}

    # 2. Closed label checks
    if act not in closed['act']:
        return None, 'label_outside_closed_list', {}
    if topic not in closed['topic']:
        return None, 'label_outside_closed_list', {}
    if tone not in closed['tone']:
        return None, 'label_outside_closed_list', {}
    if move not in closed['move']:
        return None, 'label_outside_closed_list', {}
    if field is not None and field not in closed['field']:
        return None, 'label_outside_closed_list', {}
    if did is not None and did not in VALID_DIDS:
        return None, 'label_outside_closed_list', {}

    # 3. Move ask vs field checks
    if move == 'ask' and not field:
        return None, 'ask_without_field', {}
    if move != 'ask' and field is not None:
        return None, 'field_without_ask', {}

    # 4. Known dict check (already filtered by caller for conversations)
    if not isinstance(known, dict):
        return None, 'bad_known', {}
    clean_known = {}
    for f in closed['field_order']:
        v = known.get(f)
        if v is not None and not isinstance(v, str):
            v = str(v)
        clean_known[f] = strip_emoji(v) if isinstance(v, str) and strip_emoji(v) else None

    # 5. drawn enum: always nothing|changed|answered|refused, never boolean
    has_request = any(seg['request'] for seg in segments)
    if did in ('answered', 'refused'):
        drawn = did
    elif has_request:
        drawn = 'changed'
    else:
        drawn = 'nothing'

    # 6. Facts, traits, sketch across segments
    # Repair: if a fact's value is not literally in say, drop ONLY that fact (keep the turn/conv).
    facts = []
    traits = []
    sketch = None
    say_folded = fold_for_match(say)
    told_now: dict[str, str] = {}

    for seg in segments:
        for fact in seg.get('facts') or []:
            if not isinstance(fact, dict):
                return None, 'label_outside_closed_list', {}
            ff = fact.get('field')
            fv = fact.get('value')
            if ff not in closed['field']:
                return None, 'label_outside_closed_list', {}
            fv_clean = strip_emoji(fv) if isinstance(fv, str) else ''
            if not fv_clean or fold_for_match(fv_clean) not in say_folded:
                counters['dropped_facts_not_in_text'] += 1
                continue
            facts.append({'field': ff, 'value': fv_clean})
            told_now[ff] = fv_clean

        for trait in seg.get('traits') or []:
            if not isinstance(trait, dict):
                return None, 'label_outside_closed_list', {}
            ax = trait.get('axis')
            sc = trait.get('score')
            if ax not in closed['axis'] or sc not in VALID_SCORES or isinstance(sc, bool):
                return None, 'label_outside_closed_list', {}
            traits.append({'axis': ax, 'score': sc})

        sk = seg.get('sketch')
        if sk is not None:
            if not isinstance(sk, str) or not sk.strip():
                continue
            if drawn != 'nothing':
                counters['dropped_sketch_when_drawn'] += 1
                continue
            if sketch is None:
                sk_clean = strip_emoji(sk)
                if sk_clean and fold_for_match(sk_clean) in say_folded:
                    sketch = sk_clean
                else:
                    counters['dropped_sketch_not_in_text'] += 1

    # 7. Question about a fact that is already known or just told
    if move == 'ask':
        if clean_known.get(field) or field in told_now or field in prior_told_fields:
            return None, 'ask_known_or_just_told', {}

    if not isinstance(talk, int) or isinstance(talk, bool) or talk < 0:
        return None, 'bad_talk_count', {}

    # 8. Join about and kind from mined data by id
    if turn_id in mined:
        about, kind = mined[turn_id]
        if drawn != 'nothing':
            about, kind = None, 'none'
        elif kind != 'none' and about:
            counters['joined_with_about'] += 1
        else:
            counters['joined_kind_none'] += 1
    elif drawn != 'nothing' or topic == 'drawing' or act == 'plain':
        about, kind = None, 'none'
        counters['inferred_kind_none'] += 1
    else:
        # Unmined talk turn: leave unlabelled so pack-talk masks kind & about (-1)
        about, kind = None, None
        counters['unmined_talk_turns'] += 1

    turn = {
        'say': say,
        'before': strip_emoji(before) if isinstance(before, str) else '',
        'known': clean_known,
        'talk': talk,
        'facts': facts,
        'traits': traits,
        'sketch': sketch,
        'drawn': drawn,
        'act': act,
        'topic': topic,
        'tone': tone,
        'move': move,
        'field': field,
        'kind': kind,
        'about': about,
    }
    return turn, None, told_now


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--talk-dir', type=Path, default=DEFAULT_TALK_DIR)
    ap.add_argument('--labels', type=Path, default=None)
    ap.add_argument('--vocab-zip', type=Path, default=DEFAULT_VOCAB_ZIP)
    ap.add_argument('--out-dir', type=Path, default=DEFAULT_OUT_DIR)
    args = ap.parse_args()

    labels_path = args.labels or (
        args.out_dir / 'labels.json' if (args.out_dir / 'labels.json').exists() else args.talk_dir / 'labels.json'
    )
    labels = json.loads(labels_path.read_text(encoding='utf-8'))
    axes = parse_axes(args.talk_dir / 'axes.md')
    kinds_list = [x['value'] if isinstance(x, dict) else x for x in labels.get('kind', [])] or list(DEFAULT_KINDS)
    closed = {
        'act': {x['value'] for x in labels['act']},
        'topic': {x['value'] for x in labels['topic']},
        'tone': {x['value'] for x in labels['tone']},
        'move': {x['value'] for x in labels['move']},
        'field': {x['value'] for x in labels['field']},
        'field_order': [x['value'] for x in labels['field']],
        'kind': set(kinds_list),
        'axis': axes,
    }
    vocab = load_word_table(args.vocab_zip)
    mined, mined_stats = load_mined(args.talk_dir, closed['kind'])

    # Load source lines by id
    lines_by_id = {}
    for line in (args.talk_dir / 'lines.jsonl').read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        lines_by_id[row['id']] = row

    label_files = sorted(glob.glob(str(args.talk_dir / 'out/label-*.txt')))
    write_files = sorted(glob.glob(str(args.talk_dir / 'out/write-*.txt')))

    train_rows = []
    holdout_rows = []
    seen_ids = set()

    label_stats = Counter()
    label_drop = Counter()
    write_stats = Counter()
    write_drop = Counter()
    counters = Counter()
    examples = defaultdict(list)

    # Process ALL label-*.txt
    for path_str in label_files:
        rows, bad = load_jsonl(Path(path_str))
        if bad:
            label_drop['malformed_json'] += bad
        for row in rows:
            label_stats['raw'] += 1
            if not isinstance(row, dict):
                label_drop['malformed_json'] += 1
                continue
            item_id = row.get('id')
            if not isinstance(item_id, str) or not item_id:
                label_drop['missing_id'] += 1
                continue
            if 'skip' in row:
                label_drop['skipped_by_writer'] += 1
                continue
            if item_id in seen_ids:
                label_drop['duplicate_id'] += 1
                continue
            src = lines_by_id.get(item_id)
            if src is None:
                label_drop['unknown_id'] += 1
                continue

            turn, err, _ = validate_turn(
                turn_id=item_id,
                expected_text=src['text'],
                segments=row.get('segments'),
                before=src.get('before', ''),
                known=src.get('known', {}),
                prior_told_fields=set(),
                talk=src.get('talk', 0),
                act=row.get('act'),
                topic=row.get('topic'),
                tone=row.get('tone'),
                move=row.get('move'),
                field=row.get('field'),
                did=row.get('did'),
                closed=closed,
                vocab=vocab,
                mined=mined,
                counters=counters,
            )
            if err:
                label_drop[err] += 1
                if len(examples['label:' + err]) < 5:
                    examples['label:' + err].append({'id': item_id, 'text': src['text'][:100]})
                continue

            seen_ids.add(item_id)
            rec = {'id': item_id, 'turns': [turn]}
            if is_holdout(item_id):
                holdout_rows.append(rec)
                label_stats['holdout'] += 1
            else:
                train_rows.append(rec)
                label_stats['train'] += 1
            label_stats['kept'] += 1

    # Process ALL write-*.txt
    for path_str in write_files:
        rows, bad = load_jsonl(Path(path_str))
        if bad:
            write_drop['malformed_json'] += bad
        for row in rows:
            write_stats['raw'] += 1
            if not isinstance(row, dict):
                write_drop['malformed_json'] += 1
                continue
            card_id = row.get('card') or row.get('id')
            if not isinstance(card_id, str) or not card_id:
                write_drop['missing_id'] += 1
                continue
            if 'skip' in row:
                write_drop['skipped_by_writer'] += 1
                continue
            if card_id in seen_ids:
                write_drop['duplicate_id'] += 1
                continue
            msgs = row.get('messages')
            if not isinstance(msgs, list) or not msgs:
                write_drop['empty_messages'] += 1
                continue

            # Track true known facts: turn 0 initial known + ONLY literally-said kept facts.
            first_known = msgs[0].get('known') if isinstance(msgs[0], dict) else None
            if not isinstance(first_known, dict):
                write_drop['bad_known'] += 1
                continue
            allowed_known: dict[str, str | None] = {}
            for f in closed['field_order']:
                v = first_known.get(f)
                if v is not None and not isinstance(v, str):
                    v = str(v)
                allowed_known[f] = strip_emoji(v) if isinstance(v, str) and strip_emoji(v) else None

            turns = []
            prior_told: set[str] = set()
            prev_assistant = ''
            conv_err = None
            for idx, msg in enumerate(msgs):
                if not isinstance(msg, dict):
                    conv_err = 'malformed_turn'
                    break
                raw_known = msg.get('known')
                if not isinstance(raw_known, dict):
                    conv_err = 'bad_known'
                    break
                # Strip any unsaid fact from msg['known']: only facts in allowed_known may appear as known.
                filtered_known = {}
                for f in closed['field_order']:
                    rv = raw_known.get(f)
                    if rv and not allowed_known.get(f):
                        counters['stripped_unsaid_known'] += 1
                    filtered_known[f] = allowed_known.get(f)

                turn, err, told_now = validate_turn(
                    turn_id=f'{card_id}-{idx}',
                    expected_text=msg.get('text') if isinstance(msg.get('text'), str) else None,
                    segments=msg.get('segments'),
                    before=prev_assistant,
                    known=filtered_known,
                    prior_told_fields=prior_told,
                    talk=msg.get('talk', 0),
                    act=msg.get('act'),
                    topic=msg.get('topic'),
                    tone=msg.get('tone'),
                    move=msg.get('move'),
                    field=msg.get('field'),
                    did=msg.get('did'),
                    closed=closed,
                    vocab=vocab,
                    mined=mined,
                    counters=counters,
                )
                if err:
                    conv_err = err
                    break
                turns.append(turn)
                for ff, fv in told_now.items():
                    allowed_known[ff] = fv
                    prior_told.add(ff)
                prev_assistant = msg.get('assistant', '') if isinstance(msg.get('assistant'), str) else ''

            if conv_err:
                write_drop[conv_err] += 1
                if len(examples['write:' + conv_err]) < 5:
                    examples['write:' + conv_err].append({'id': card_id})
                continue

            seen_ids.add(card_id)
            rec = {'id': card_id, 'turns': turns}
            if is_holdout(card_id):
                holdout_rows.append(rec)
                write_stats['holdout'] += 1
                write_stats['holdout_turns'] += len(turns)
            else:
                train_rows.append(rec)
                write_stats['train'] += 1
                write_stats['train_turns'] += len(turns)
            write_stats['kept'] += 1
            write_stats['kept_turns'] += len(turns)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    train_path = args.out_dir / 'fit-train.jsonl'
    holdout_path = args.out_dir / 'fit-holdout.jsonl'
    report_path = args.out_dir / 'fit-report.json'

    train_path.write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in train_rows), encoding='utf-8')
    holdout_path.write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in holdout_rows), encoding='utf-8')

    report = {
        'label_files': len(label_files),
        'write_files': len(write_files),
        'mined_loaded': len(mined),
        'mined_stats': dict(mined_stats),
        'counters': dict(counters),
        'labels': {
            'raw': label_stats['raw'],
            'kept': label_stats['kept'],
            'train': label_stats['train'],
            'holdout': label_stats['holdout'],
            'dropped': sum(label_drop.values()),
            'drop_reasons': dict(label_drop),
        },
        'writes': {
            'raw': write_stats['raw'],
            'kept': write_stats['kept'],
            'kept_turns': write_stats['kept_turns'],
            'train': write_stats['train'],
            'train_turns': write_stats['train_turns'],
            'holdout': write_stats['holdout'],
            'holdout_turns': write_stats['holdout_turns'],
            'dropped': sum(write_drop.values()),
            'drop_reasons': dict(write_drop),
        },
        'totals': {
            'train_records': len(train_rows),
            'holdout_records': len(holdout_rows),
            'train_turns': sum(len(r['turns']) for r in train_rows),
            'holdout_turns': sum(len(r['turns']) for r in holdout_rows),
        },
        'drop_examples': dict(examples),
    }
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

    print(f'Files: {len(label_files)} label-*.txt, {len(write_files)} write-*.txt, mined={len(mined)}')
    print(f'Labels: raw={label_stats["raw"]} kept={label_stats["kept"]} (train={label_stats["train"]}, holdout={label_stats["holdout"]}) dropped={sum(label_drop.values())} {dict(label_drop)}')
    print(f'Writes: raw={write_stats["raw"]} kept={write_stats["kept"]} ({write_stats["kept_turns"]} turns; train={write_stats["train"]}, holdout={write_stats["holdout"]}) dropped={sum(write_drop.values())} {dict(write_drop)}')
    print(f'Counters: {dict(counters)}')
    print(f'Output: {train_path} ({len(train_rows)} records / {report["totals"]["train_turns"]} turns), {holdout_path} ({len(holdout_rows)} records / {report["totals"]["holdout_turns"]} turns)')


if __name__ == '__main__':
    main()
