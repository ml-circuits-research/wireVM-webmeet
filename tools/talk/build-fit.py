#!/usr/bin/env python3
"""Turn runs/v42/talk/out/label-*.txt and out/write-*.txt into fit lines:
  {"id","turns":[{"say","before","known","talk","facts","traits","sketch","drawn","act","topic","tone","move","field"}]}

Leaves out and counts:
- labels outside the closed lists (act, topic, tone, move, field, fact field, trait axis/score)
- segments that do not add up to the text
- facts whose value is not in the text
- a question (move=ask) about a fact that is known or just told
- move ask without a field (or field without move ask)
- writer skips and malformed records

Keeps 1 in 20 lines/conversations out of the fit, chosen by a sha256 hash of its id, in a separate file.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import glob
from hashlib import sha256
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]
DEFAULT_TALK_DIR = ROOT / 'runs/v42/talk'
DEFAULT_OUT_DIR = DEFAULT_TALK_DIR / 'program'

VALID_SCORES = {1, 2, 4, 5}
VALID_DIDS = {'nothing', 'changed', 'answered', 'refused'}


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


def validate_turn(
    *,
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
) -> tuple[dict | None, str | None, set[str]]:
    # 1. Segments structure & sum-to-text check
    if not isinstance(segments, list) or not segments:
        return None, 'segments_do_not_add_up', set()
    seg_texts = []
    for seg in segments:
        if not isinstance(seg, dict) or not isinstance(seg.get('text'), str) or not isinstance(seg.get('request'), bool):
            return None, 'segments_do_not_add_up', set()
        seg_texts.append(seg['text'])
    say = ''.join(seg_texts)
    if not say.strip():
        return None, 'segments_do_not_add_up', set()
    if expected_text is not None and say != expected_text:
        return None, 'segments_do_not_add_up', set()

    # 2. Closed label checks
    if act not in closed['act']:
        return None, 'label_outside_closed_list', set()
    if topic not in closed['topic']:
        return None, 'label_outside_closed_list', set()
    if tone not in closed['tone']:
        return None, 'label_outside_closed_list', set()
    if move not in closed['move']:
        return None, 'label_outside_closed_list', set()
    if field is not None and field not in closed['field']:
        return None, 'label_outside_closed_list', set()
    if did is not None and did not in VALID_DIDS:
        return None, 'label_outside_closed_list', set()

    # 3. Move ask vs field checks
    if move == 'ask' and not field:
        return None, 'ask_without_field', set()
    if move != 'ask' and field is not None:
        return None, 'field_without_ask', set()

    # 4. Known dict check
    if not isinstance(known, dict):
        return None, 'bad_known', set()
    clean_known = {}
    for f in closed['field_order']:
        v = known.get(f)
        if v is not None and not isinstance(v, str):
            v = str(v)
        clean_known[f] = v.strip() if isinstance(v, str) and v.strip() else None

    # 5. Facts, traits, sketch across segments
    drawn = any(seg['request'] for seg in segments)
    facts = []
    traits = []
    sketch = None
    say_folded = fold_for_match(say)
    told_now = set()

    for seg in segments:
        for fact in seg.get('facts') or []:
            if not isinstance(fact, dict):
                return None, 'label_outside_closed_list', set()
            ff = fact.get('field')
            fv = fact.get('value')
            if ff not in closed['field']:
                return None, 'label_outside_closed_list', set()
            if not isinstance(fv, str) or not fv.strip():
                return None, 'fact_value_not_in_text', set()
            fv_clean = fv.strip()
            if fold_for_match(fv_clean) not in say_folded:
                return None, 'fact_value_not_in_text', set()
            facts.append({'field': ff, 'value': fv_clean})
            told_now.add(ff)

        for trait in seg.get('traits') or []:
            if not isinstance(trait, dict):
                return None, 'label_outside_closed_list', set()
            ax = trait.get('axis')
            sc = trait.get('score')
            if ax not in closed['axis'] or sc not in VALID_SCORES or isinstance(sc, bool):
                return None, 'label_outside_closed_list', set()
            traits.append({'axis': ax, 'score': sc})

        sk = seg.get('sketch')
        if sk is not None:
            if not isinstance(sk, str) or not sk.strip():
                continue
            if drawn:
                return None, 'sketch_with_drawing_request', set()
            if sketch is None:
                sketch = sk.strip()

    # 6. Question about a fact that is already known or just told
    if move == 'ask':
        if clean_known.get(field) or field in told_now or field in prior_told_fields:
            return None, 'ask_known_or_just_told', set()

    if not isinstance(talk, int) or isinstance(talk, bool) or talk < 0:
        return None, 'bad_talk_count', set()

    turn = {
        'say': say,
        'before': before if isinstance(before, str) else '',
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
    }
    return turn, None, told_now


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--talk-dir', type=Path, default=DEFAULT_TALK_DIR)
    ap.add_argument('--out-dir', type=Path, default=DEFAULT_OUT_DIR)
    args = ap.parse_args()

    labels = json.loads((args.talk_dir / 'labels.json').read_text(encoding='utf-8'))
    axes = parse_axes(args.talk_dir / 'axes.md')
    closed = {
        'act': {x['value'] for x in labels['act']},
        'topic': {x['value'] for x in labels['topic']},
        'tone': {x['value'] for x in labels['tone']},
        'move': {x['value'] for x in labels['move']},
        'field': {x['value'] for x in labels['field']},
        'field_order': [x['value'] for x in labels['field']],
        'axis': axes,
    }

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
    examples = defaultdict(list)

    # Process label-*.txt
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
            )
            if err:
                label_drop[err] += 1
                if len(examples['label:' + err]) < 3:
                    examples['label:' + err].append({'id': item_id, 'text': src['text'][:80]})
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

    # Process write-*.txt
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

            turns = []
            prior_told = set()
            prev_assistant = ''
            conv_err = None
            for idx, msg in enumerate(msgs):
                if not isinstance(msg, dict):
                    conv_err = 'malformed_turn'
                    break
                turn, err, told_now = validate_turn(
                    expected_text=msg.get('text') if isinstance(msg.get('text'), str) else None,
                    segments=msg.get('segments'),
                    before=prev_assistant,
                    known=msg.get('known', {}),
                    prior_told_fields=prior_told,
                    talk=msg.get('talk', 0),
                    act=msg.get('act'),
                    topic=msg.get('topic'),
                    tone=msg.get('tone'),
                    move=msg.get('move'),
                    field=msg.get('field'),
                    did=msg.get('did'),
                    closed=closed,
                )
                if err:
                    conv_err = err
                    break
                turns.append(turn)
                prior_told |= told_now
                prev_assistant = msg.get('assistant', '') if isinstance(msg.get('assistant'), str) else ''

            if conv_err:
                write_drop[conv_err] += 1
                if len(examples['write:' + conv_err]) < 3:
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

    print(f'Files: {len(label_files)} label-*.txt, {len(write_files)} write-*.txt')
    print(f'Labels: raw={label_stats["raw"]} kept={label_stats["kept"]} (train={label_stats["train"]}, holdout={label_stats["holdout"]}) dropped={sum(label_drop.values())} {dict(label_drop)}')
    print(f'Writes: raw={write_stats["raw"]} kept={write_stats["kept"]} ({write_stats["kept_turns"]} turns; train={write_stats["train"]}, holdout={write_stats["holdout"]}) dropped={sum(write_drop.values())} {dict(write_drop)}')
    print(f'Output: {train_path} ({len(train_rows)} records), {holdout_path} ({len(holdout_rows)} records)')


if __name__ == '__main__':
    main()
