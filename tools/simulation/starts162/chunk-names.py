"""chunk-names.py PACKS AUTHORED LIST.jsonl OUT.jsonl: where the names stand in our messages, and each message again with plain ones.
A written request has holes for its names, "where does {B} lead?", so the names of a message are known, not guessed. A reader
often takes one for something else ("returns desk", "Good Laundry"), and that says nothing about the sentence. OUT has a line for
each line of LIST whose request is found, {"i", "text", "plain", "names"}: names are [start, end] in the text, and in `plain`
every name is one word that no reader mistakes: a city, or after an article a thing. What a reader says of that word holds for
the name whole. `starts` and `plain_starts` say where each request of the message begins, as its writer divided it, in the text and
in `plain`; they are left out where two writers divided the same words in two ways.

chunk-names.py wordings LIST.jsonl NAMES.jsonl FOLDER: FOLDER/plain/messages.jsonl, every different wording with plain names once,
and FOLDER/not-named.json, the numbers of the lines of LIST that hold no name of ours and are read as they are."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import json, re, sys
CITY = 'Boston Vienna Denver Madrid Toronto Dublin Warsaw Lisbon Prague Helsinki Seattle Geneva Oslo Berlin Chicago Athens'.split()
THING = 'violin kettle ladder candle basket hammer pillow lantern bottle camera blanket trumpet wallet helmet saddle teapot'.split()
HOLE = re.compile(r'\{([A-Z]\d*)\}')
ENDS = re.compile(r'[.!?…]["\')\]]*\s*$|[^:\s]\s*\n\s*$')   # a title with a colon goes with what it introduces
def templates(folder):
    out = {}
    for p in sorted(Path(folder).glob('*.jsonl')):
        for r in map(json.loads, open(p)):
            if 'turns' in r and isinstance(r['turns'], list):
                out[r['id']] = [[q for s in t for q in polite(s['text'], s.get('do') is None or any(o[0] != 'reply' for o in s['do']))] if isinstance(t, list) else [(t, True)] for t in r['turns']]
    return out
# What people say out of courtesy, as a sentence by itself: "Thank you so much.", "Good morning!", "Lovely work so far."
COURTESY = r'(?:hi|hello|hey|good(?: morning| afternoon| evening| day| night| job| work| one)?|thanks|thank you|many thanks|cheers|great|perfect|nice|lovely|awesome|brilliant|excellent|wonderful|sorry|bye|goodbye)\b[^.!?;:,{}\n]{0,32}[.!]+'
def polite(piece, asks):
    """A courtesy that its writer left in one piece with the request beside it, as a piece of its own."""
    if not asks: return [(piece, False)]
    out = []; m = re.match(r'\s*'+COURTESY+r'\s+(?=\S)', piece, re.I)
    if m: out.append((m[0], False)); piece = piece[m.end():]
    m = re.search(r'(?<=[.!?])\s+'+COURTESY+r'\s*$', piece, re.I)
    return out+([(piece[:m.start()], True), (m[0], False)] if m else [(piece, True)])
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
def moved(at, names, other):
    """A place outside the names of one text, in the same text with other names."""
    shift = 0
    for (a, b), (c, d) in zip(names, other):
        if at < b: break
        shift = d-b
    return at+shift
def begins(pieces, text, names):
    """Where each request begins in the text; the holes of the pieces stand where the names do. A piece that asks for nothing is an
    act of its own when it is a whole sentence, "Good morning!", "Oh yes, the allotment."; a part of a sentence goes with the
    rest of it, "so the team notices it", "Hello," whether its writer divided it off or not (28 December 2026)."""
    holes, out, at, begun = [[*m.span()] for m in HOLE.finditer(''.join(p for p, _ in pieces))], [], 0, None
    ended = True
    for piece, asks in pieces:
        if piece.strip():
            ends = bool(ENDS.search(piece))
            if begun is None and (asks or ended): begun = moved(at+len(piece)-len(piece.lstrip()), holes, names)
            if begun is not None and (asks or ends): out.append(begun); begun = None
            ended = ends
        at += len(piece)
    if begun is not None: out.append(begun)
    return out if out and out == sorted(set(out)) and out[-1] < len(text) else None
def plain(text, names):
    out, at, use, places = '', 0, {}, []
    for a, b in names:
        k = text[a:b].lower(); n = use.setdefault(k, len(use)); before = re.search(r"(\w+)\W*$", text[:a])
        thing = bool(before) and before[1].lower() in ('a', 'an', 'the', 'this', 'that', 'my', 'our', 'your', 'their', 'his', 'her', 'its', 'another', 'every', 'each', 'no', 'new')
        out += text[at:a]; new = (THING if thing else CITY)[n % 16]; places.append([len(out), len(out)+len(new)]); out += new; at = b
    return out+text[at:], places
def pack(p):
    return [(r['id'], r['say']) for r in map(json.loads, open(p)) if r['id'].startswith('starts162-')]
def wordings(messages, named, folder):
    """A wording of six words of its own that the fits keep out is kept out with any names; a shorter one is what anybody says."""
    M = [json.loads(l) for l in open(messages)]; N = {r['i']: r for r in map(json.loads, open(named)) if r['names']}; P = {}
    words = lambda s: re.findall(r'\w+', s.lower()); given = {w.lower() for w in CITY+THING}
    for i in sorted(N):
        x = P.setdefault(N[i]['plain'], dict(copies=0, of=[])); x['copies'] += M[i]['copies']; x['of'].append(i)
    own = lambda t: sum(w not in given and not w.isdigit() for w in words(t))
    kept = {' '.join(words(p)) for p, x in P.items() if own(p) >= 6 and any(M[i]['held'] for i in x['of'])}
    with open(folder/'plain/messages.jsonl', 'w') as f:
        for p, x in P.items(): f.write(json.dumps(dict(text=p, held=all(M[i]['held'] for i in x['of']) or ' '.join(words(p)) in kept, **x), ensure_ascii=False)+'\n')
    json.dump([i for i in range(len(M)) if i not in N], open(folder/'not-named.json', 'w')); print(json.dumps(dict(wordings=len(P), named=len(N))))
if __name__ == '__main__':
    if sys.argv[1] == 'wordings': wordings(sys.argv[2], sys.argv[3], Path(sys.argv[4])); sys.exit()
    asked = templates(sys.argv[2]); found = {}; tried = set(); divided = set(); count = dict(rows=0, no_template=0, other_text=0)
    with ProcessPoolExecutor(8) as e: rows = [r for x in e.map(pack, sorted(Path(sys.argv[1]).glob('*/pack-*/words.jsonl'))) for r in x]
    wanted = {json.loads(l)['text'] for l in open(sys.argv[3])}
    for id, say in rows:
        if say not in wanted: continue
        count['rows'] += 1; m = re.match(r'starts162-(.+?)n?-\d+-t(\d+)', id); t = asked.get(m[1]) if m else None
        if not t or int(m[2]) >= len(t): count['no_template'] += 1; continue
        key = (say, m[1], m[2])
        if key in tried: continue
        tried.add(key); s = spans(''.join(p for p, _ in t[int(m[2])]), say)
        if s is None: count['other_text'] += 1; continue
        cut = begins(t[int(m[2])], say, s)
        if say not in found: found[say] = [s, cut]
        elif found[say][1] != cut: found[say][1] = None; divided.add(say)
    n = 0
    with open(sys.argv[4], 'w') as f:
        for i, l in enumerate(open(sys.argv[3])):
            t = json.loads(l)['text']
            if t not in found: continue
            names, cut = found[t]; p, places = plain(t, names); n += 1
            f.write(json.dumps(dict(i=i, text=t, plain=p, names=names, **(dict(starts=cut, plain_starts=[moved(k, names, places) for k in cut]) if cut else {})), ensure_ascii=False)+'\n')
    print(json.dumps({**count, 'found': n, 'divided_in_two_ways': len(divided), 'templates': len(asked)}))
