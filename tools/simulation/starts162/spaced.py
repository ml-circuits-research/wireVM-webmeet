"""Put the missing space between two segments of a written message.

usage: spaced.py FILE.jsonl ... [--write]     without --write only the counts are printed

The segments of a message joined together are the exact message (BRIEF.md). Some writers left out the space between
two of them: "tidy it up.Link {B} to {C}", "from {B}the middle one". Of 94,336 messages 751 had such a join, most of
them in sixteen files (26 December 2026), and the policy read names such as "motiveno". The space is added at the end
of the earlier segment, where a letter, a figure, a closing brace or a mark of the sentence meets a letter, a figure
or an opening brace. The ids of the changed conversations are printed on stderr, one a line: their rows are built again."""
import json, sys

def spaced(turns):
    """The turns with the spaces put in, and how many were missing. The rows are changed in place."""
    added = 0
    for turn in turns:
        for a, b in zip(turn, turn[1:]):
            x, y = a['text'][-1:], b['text'][:1]
            if x and y and (x.isalnum() or x in '}.!?;:,)') and (y.isalnum() or y == '{'): a['text'] += ' '; added += 1
    return added

if __name__ == '__main__':
    write, total = '--write' in sys.argv, 0
    for f in (a for a in sys.argv[1:] if a != '--write'):
        lines, here = [], 0
        for l in open(f):
            row = json.loads(l) if l.strip() else None
            n = spaced(row['turns']) if row and isinstance(row.get('turns'), list) else 0
            if n: here += 1; print(row['id'], file=sys.stderr)
            lines.append(json.dumps(row, ensure_ascii=False, separators=(',', ':'))+'\n' if n else l)
        total += here
        if here and write: open(f, 'w').writelines(lines)
        if here: print(f, here, 'conversations')
    print('changed' if write else 'to change', total)
