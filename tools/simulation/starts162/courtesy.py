"""courtesy.py BATCH [OUT.jsonl]: the pieces of the written conversations that are nothing but a courtesy, with its kind.

The writers declared a greeting, thanks or praise as a piece that asks for nothing, "do":[]. From 28 December 2026 the
assistant answers a courtesy with a choice of its own (["reply",KIND] in BRIEF.md). This reads every such piece of
BATCH/authored/conv-*.jsonl and declares the kind where the piece says nothing else: each of its clauses, between
commas and stops, is a run of courtesies of the lists below, possibly with a word of address ("assistant", "again") or of
strength ("so", "very much"), and of words that ask for nothing: assent and the end of what the person had ("ok",
"that's all for now", "quick one"). Thanks beside praise ("Lovely, thank you.") is thanks, thanks beside a farewell is a farewell. Every other piece is left as it
is: a question mark, a name in braces, a word outside the lists, two kinds in one piece ("Thanks, bye."), or a second
courtesy in the same message, since a message gets one reply. The lists are for this reading of training data only;
no tool and no model reads them. Writes OUT (default BATCH/overlay/courtesy.jsonl) in the manner of the other
overlays: {"id", "turn", "segment", "reply", "text"}, applied by build.mjs with COURTESY_OVERLAY. Prints the counts.
"""
import collections, glob, json, re, sys
from pathlib import Path

ADDRESS = r'(?:\s+(?:there|again|assistant|my assistant|dear assistant|everyone|all|mate|buddy|friend|my friend|so much|very much|a lot|a million|a bunch|heaps|ever so much|kindly|so|indeed))*'
STRONG = r'(?:(?:so|very|really|truly|just|absolutely|super|pretty)\s+)?'
GOOD = r'(?:great|perfect|lovely|nice|awesome|brilliant|excellent|wonderful|fantastic|superb|cool|amazing|beautiful|splendid|terrific|neat|sweet|good|fab|fabulous|gorgeous|outstanding|marvellous|marvelous)'
KINDS = {
    'greeting': r'(?:hi|hello|hey|hiya|howdy|yo|greetings|hello hello|hi hi|hey hey|good (?:morning|afternoon|evening|day)|morning|afternoon|evening|dear assistant)',
    'thanks': r'(?:thanks|thank you|thank u|thx|ty|ta|cheers|many thanks|much appreciated|much obliged|thanks a lot|i appreciate it|appreciate it|i really appreciate it|i greatly appreciate it|with thanks|(?:thanks|thank you|many thanks)(?: so much| very much| a lot| a million| ever so much| again)? (?:in advance|for (?:that|this|the|your|all|before|earlier|waiting|bearing|everything|helping|being)\b[^{}]{0,40}))',
    'praise': rf'(?:{STRONG}{GOOD}|(?:{STRONG}{GOOD}) (?:job|work|one|stuff)|well done|bravo|love it|i love it|i like it|much better|better|nicely done|(?:that|this|it) (?:looks|is|seems) {STRONG}{GOOD}|(?:that\'s|it\'s|this is) {STRONG}{GOOD}|looks {STRONG}{GOOD})',
    'apology': r'(?:sorry|so sorry|very sorry|really sorry|i\'m sorry|i am sorry|sorry about that|sorry for that|sorry for my english|sorry for the trouble|sorry to bother you|sorry to bother|sorry to trouble you|sorry for the confusion|my bad|my mistake|oops|whoops|apologies|my apologies)',
    'complaint': r'(?:that\'s wrong|that is wrong|that\'s not right|that is not right|wrong|not what i (?:asked for|meant|wanted)|that\'s not what i (?:asked for|meant|wanted)|ugh|argh|come on|this is annoying|that\'s annoying|this is frustrating)',
    'farewell': r'(?:bye|goodbye|good bye|bye bye|bye for now|see you|see ya|see you (?:later|soon|tomorrow|next time)|take care|have a (?:good|nice|great) (?:day|one|evening|weekend)|good night|goodnight|ciao)',
}
LEAD = r'(?:(?:oh|ah|aw|well|ooh)\s+)?'
FULL = {k: re.compile(rf'{LEAD}{v}{ADDRESS}') for k, v in KINDS.items()}
# Words beside a courtesy that add no request of their own: assent, hesitation, and the end of what the person had.
NEUTRAL = re.compile(r"(?:ok|okay|yes|yeah|yep|sure|alright|all right|right|mm|hm|hmm|um|so|and|(?:and )?(?:that's|that is|thats) (?:all|it|everything|enough)(?: for now| for today)?|nothing else(?: for now)?|(?:just )?(?:a )?quick (?:one|question)|(?:just )?one more(?: thing)?|me again)")

def kind(text):
    """The kind of a piece that is nothing but a courtesy, else None."""
    t = text.lower().replace('’', "'").strip()
    if not t or '{' in t or '?' in t: return None
    clauses = [c.strip() for c in re.split(r'[,;.!…:\-–—]+|\s+and\s+', t) if c.strip()]
    if not clauses: return None
    found = []
    for c in clauses:
        got = units(re.sub(r'\s+', ' ', c).split(' '))
        if got is None: return None
        found += got
    found = set(found)-{None}
    if found == {'thanks', 'praise'}: return 'thanks'
    if found == {'thanks', 'farewell'}: return 'farewell'
    return found.pop() if len(found) == 1 else None

def units(words):
    """A clause as a run of courtesies and neutral words, "great thanks", "ok good": their kinds (None for a neutral one),
    or None where a word is left over or a part could be two kinds."""
    if not words: return []
    for i in range(len(words), 0, -1):
        part = ' '.join(words[:i]); hit = [k for k, r in FULL.items() if r.fullmatch(part)]
        if len(hit) > 1: return None
        if hit or NEUTRAL.fullmatch(part):
            rest = units(words[i:])
            if rest is not None: return [hit[0] if hit else None]+rest
    return None

if __name__ == '__main__':
    batch = Path(sys.argv[1]); out = Path(sys.argv[2]) if len(sys.argv) > 2 else batch/'overlay/courtesy.jsonl'
    taken = set()   # the segments that the other overlays give a task
    for name in ('sketch', 'teller'):
        p = batch/'overlay'/f'{name}.jsonl'
        if p.exists(): taken |= {(r['id'], r['turn'], r['segment']) for r in map(json.loads, open(p))}
    counts, lines, empty = collections.Counter(), [], 0
    for p in sorted(glob.glob(str(batch/'authored/conv-*.jsonl'))):
        for r in map(json.loads, open(p)):
            for t, turn in enumerate(r['turns']):
                pieces = [(s, k) for s, k in ((s, kind(x['text'])) for s, x in enumerate(turn) if x['do'] == [] and (r['id'], t, s) not in taken)]
                empty += len(pieces)
                marked = [(s, k) for s, k in pieces if k]
                if len(marked) > 1:
                    counts['left: two courtesies in one message'] += len(marked); continue
                for s, k in marked:
                    counts[k] += 1
                    lines.append(dict(id=r['id'], turn=t, segment=s, reply=k, text=turn[s]['text']))
    counts['left: not only a courtesy'] = empty-sum(v for k, v in counts.items() if not k.startswith('left'))-counts['left: two courtesies in one message']
    out.write_text(''.join(json.dumps(x, ensure_ascii=False)+'\n' for x in lines))
    print(json.dumps(dict(pieces_asking_nothing=empty, declared=len(lines), **counts), indent=1))
