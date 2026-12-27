"""chunk-names.py PACKS AUTHORED LIST.jsonl OUT.jsonl: where the names stand in our messages, and each message again with plain ones.
A written request has holes for its names, "where does {B} lead?", so the names of a message are known, not guessed. A reader
often takes one for something else ("returns desk", "Good Laundry"), and that says nothing about the sentence. OUT has a line for
each line of LIST whose request is found, {"i", "text", "plain", "names"}: names are [start, end] in the text, and in `plain`
every name is one word that no reader mistakes: a city, or after an article a thing. What a reader says of that word holds for
the name whole."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import json, re, sys
CITY = 'Boston Vienna Denver Madrid Toronto Dublin Warsaw Lisbon Prague Helsinki Seattle Geneva Oslo Berlin Chicago Athens'.split()
THING = 'violin kettle ladder candle basket hammer pillow lantern bottle camera blanket trumpet wallet helmet saddle teapot'.split()
HOLE = re.compile(r'\{([A-Z]\d*)\}')
def templates(folder):
    out = {}
    for p in sorted(Path(folder).glob('*.jsonl')):
        for r in map(json.loads, open(p)):
            if 'turns' in r and isinstance(r['turns'], list):
                out[r['id']] = [''.join(s['text'] for s in t) if isinstance(t, list) else t for t in r['turns']]
    return out
def spans(template, text):
    """The holes of the template in the text; a letter that comes twice stands for the same words. None where the text is another."""
    at, parts, seen = 0, [], set()
    for m in HOLE.finditer(template):
        parts.append(re.sub(r'(\\?\s)+', r'\\s+', re.escape(template[at:m.start()])))
        parts.append(f'(?P=n{m[1]})' if m[1] in seen else f'(?P<n{m[1]}>\\S(?:.*?\\S)?)'); seen.add(m[1]); at = m.end()
    parts.append(re.sub(r'(\\?\s)+', r'\\s+', re.escape(template[at:])))
    # Every hole again as a group of its own, for its place.
    said = re.fullmatch(''.join(parts), text, re.I | re.S)
    if not said: return None
    names = {k[1:]: v for k, v in said.groupdict().items()}
    pattern, at = '', 0
    for m in HOLE.finditer(template):
        pattern += re.sub(r'(\\?\s)+', r'\\s+', re.escape(template[at:m.start()]))+'('+re.escape(names[m[1]])+')'; at = m.end()
    pattern += re.sub(r'(\\?\s)+', r'\\s+', re.escape(template[at:]))
    m = re.fullmatch(pattern, text, re.I | re.S)
    return [[*m.span(n+1)] for n in range(m.re.groups)] if m else None
def plain(text, names):
    out, at, use = '', 0, {}
    for a, b in names:
        k = text[a:b].lower(); n = use.setdefault(k, len(use)); before = re.search(r"(\w+)\W*$", text[:a])
        thing = bool(before) and before[1].lower() in ('a', 'an', 'the', 'this', 'that', 'my', 'our', 'your', 'their', 'his', 'her', 'its', 'another', 'every', 'each', 'no', 'new')
        out += text[at:a]+(THING if thing else CITY)[n % 16]; at = b
    return out+text[at:]
def pack(p):
    return [(r['id'], r['say']) for r in map(json.loads, open(p)) if r['id'].startswith('starts162-')]
if __name__ == '__main__':
    asked = templates(sys.argv[2]); found = {}; count = dict(rows=0, no_template=0, other_text=0)
    with ProcessPoolExecutor(8) as e: rows = [r for x in e.map(pack, sorted(Path(sys.argv[1]).glob('*/pack-*/words.jsonl'))) for r in x]
    wanted = {json.loads(l)['text'] for l in open(sys.argv[3])}
    for id, say in rows:
        if say in found or say not in wanted: continue
        count['rows'] += 1; m = re.match(r'starts162-(.+?)n?-\d+-t(\d+)', id); t = asked.get(m[1]) if m else None
        if not t or int(m[2]) >= len(t): count['no_template'] += 1; continue
        s = spans(t[int(m[2])], say)
        if s is None: count['other_text'] += 1; continue
        found[say] = s
    n = 0
    with open(sys.argv[4], 'w') as f:
        for i, l in enumerate(open(sys.argv[3])):
            t = json.loads(l)['text']
            if t in found: f.write(json.dumps(dict(i=i, text=t, plain=plain(t, found[t]), names=found[t]), ensure_ascii=False)+'\n'); n += 1
    print(json.dumps({**count, 'found': n, 'templates': len(asked)}))
