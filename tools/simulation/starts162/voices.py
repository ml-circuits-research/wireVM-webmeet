"""Written training conversations in the voices of real people, in volume.

usage: voices.py WORK FIRST COUNT PARALLEL [SEED]
  WORK      a folder for prompts and raw answers (outside git)
  FIRST     the number of the first call; the files are conv-vNNN.jsonl, the ids vNNNnnn
  COUNT     how many calls; each asks for 80 conversations of one kind
  PARALLEL  how many calls run at once

Each call gives the writer (a Claude model, see WRITER; no tools, no file to read) the brief of the batch, the paragraph of one
kind of request taken from an earlier brief, a manner of speaking, and 36 lines that real people said to assistants
about other tasks, as models of voice. The lines come from the public corpora in
webmeet-dataset/corpus-annotations/train (owner, 25 December 2026: any source that fits may inspire the wording;
the aim is as much real variety as possible). A line with a street address, a number of three digits or an at sign
is not chosen. The lines of a call are drawn at random, so a line may come back in another call.

A number whose file already stands in the batch is passed over, so a run over the same range with another SEED asks
again only for the calls that failed. The calls share the subscription with the session that starts them: on 25
December about 300 calls, 24 at a time, used up its five hours. Six at a time is the pace to keep.

Every answer is numbered, checked (check.mjs), kept apart from the evaluation cases (apart.py), and a conversation
that repeats five words in a row of a voice line is left out. What is kept is written to the batch as
authored/conv-vNNN.jsonl, and the exact text of the call to briefs/round13-vNNN-KIND.prompt. The README and the
manifest of the batch are written by hand after a run: this program prints the counts.

KINDS=FILE.json asks for other kinds: {"kind": [CALLS, "This file holds ..."]}, a file of the batch. Its calls are
written as conv-wNNN.jsonl and round14-wNNN-KIND.prompt, by Haiku and Sonnet in turn, and call N of the run is
kind N of the list with every kind repeated as often as it says. SERIES=x ROUND=15 write conv-xNNN.jsonl and
round15-xNNN-KIND.prompt instead.

WRITERS="gpt-6.2-sol agy" gives the calls in turn to Codex and to agy (owner, 26 December 2026: their subscriptions may be
used, to spare this one). They run in an empty folder and get the prompt and nothing else."""
import csv, glob, json, os, random, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

here = Path(__file__).resolve()
sys.path.insert(0, str(here.parent))
from spaced import spaced
root = here.parents[4]
batch = root/'sop-llm-dataset/datasets/common/simulation/batches/starts162'
corpora = root/'webmeet-dataset/corpus-annotations/train'
cases = root/'nlu-demo/benchmarks/webmeet/cases/context'
work, first, count, parallel = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
seed = int(sys.argv[5]) if len(sys.argv) > 5 else 2026
work.mkdir(parents=True, exist_ok=True)
empty = work/'empty'; empty.mkdir(exist_ok=True)     # where the other writers run: nothing to read there
csv.field_size_limit(10**9)

# The kinds: the paragraph that says what a file holds, from the briefs of the earlier rounds. Left out: the kinds
# that teach a deletion from weak wording (conv-n, conv-9c: see the README), and told stories, which need the
# labels of the profile beside them.
SKIP = ('softdelete', 'teller', 'people', 'scene', 'long', 'habits')
# How often a kind is asked for, by what fails most: all the nodes with exceptions, negations, a node meant without
# its name, several messages that build on each other.
WEIGHT = {'every': 4, 'everyelse': 4, 'only': 3, 'not': 4, 'kinds': 2, 'plural': 2, 'themall': 2, 'some': 3, 'refer': 4, 'other': 3,
          'ordinal': 3, 'both': 3, 'new': 3, 'several': 3, 'look': 3, 'follow': 4, 'change': 3, 'arrange': 3, 'build': 2,
          'figureall': 2, 'figure': 2, 'shape': 2, 'list': 3, 'numbers': 2, 'arrowwork': 3, 'unlinkonly': 2, 'twodelete': 1,
          'typed': 2, 'wish': 2, 'graph': 2, 'ask': 2, 'askstate': 2, 'box': 2, 'boxtalk': 1, 'remark': 1, 'nothing': 1,
          'plain': 2, 'mix': 3}
own = json.loads((batch/os.environ['KINDS']).read_text()) if os.environ.get('KINDS') else None
series, turn = (os.environ.get('SERIES', 'w'), 'round'+os.environ.get('ROUND', '14')) if own else ('v', 'round13')
kinds = {}
for path in sorted(glob.glob(str(batch/'briefs/*.prompt'))):
    name = re.sub(r'^(round\d+-)?([st]\d\d-|v\d+-)?', '', Path(path).stem)
    kind = re.sub(r'-[a-z]$', '', name)
    if kind in SKIP: continue
    text = Path(path).read_text()
    at = text.rfind('This file holds')
    if at < 0: continue
    end = min(e for e in (text.find('\n\nThe manner of this file.', at), text.find('\n\nThe voices.', at), text.find('\n\nOutput:', at), len(text)) if e > 0)
    kinds.setdefault(kind, set()).add(text[at:end].strip())
kinds = {k: sorted(v) for k, v in kinds.items()}
if own: kinds, WEIGHT = {k: [text] for k, (n, text) in own.items()}, {k: n for k, (n, text) in own.items()}
listed = [k for k in sorted(own or {}) for _ in range(own[k][0])]
random.Random(seed).shuffle(listed)
unweighted = sorted(set(kinds)-set(WEIGHT))
assert not unweighted, unweighted

# Who writes. Four briefs were given to three writers on 25 December and 70 conversations of each judged blind: the
# declared operations were right in 69 (Opus 5.5), 63 (Sonnet 5.6) and 69 (Haiku 5.5). Sonnet has the widest wording
# and made its errors where a message leans on another one; Haiku made none there. So Haiku writes the kinds in
# which a message or a node depends on what came before, and Sonnet the others. WRITER=model overrides both.
LEANING = {'follow', 'change', 'refer', 'other', 'both', 'new', 'several', 'look', 'some', 'themall', 'ordinal', 'boxtalk', 'mix', 'build'}
writer = lambda kind: os.environ.get('WRITER') or ('claude-haiku-5-5' if kind in LEANING else 'claude-sonnet-5-6')

MANNERS = [
    'Half of the people type on a phone: no capitals, few commas, short lines, a typo left in now and then.',
    'Many of the people are not native speakers of English: articles go missing, word order slips, the request is still clear.',
    'The people are in a hurry: terse orders, two requests run together, a correction thrown in after.',
    'The people are polite to a fault: please, would you mind, if it is not too much trouble, thanks in advance.',
    'The people think aloud: a false start, a hesitation, then the request; sometimes they take a word back.',
    'The people dictate by voice: run-on sentences, um and er, "comma" or "new line" never spoken, no punctuation to speak of.',
    'The people write as in an office note: full sentences, a reason given, a deadline mentioned in passing.',
    'The people are engineers talking shop: short, exact, a little jargon about services, queues and stages.',
    'The people are teachers or students drawing for a lesson: they explain why as they ask.',
    'The people mix long and short: one long sentence that holds three things, then a two-word follow-up.',
    'The people ask rather than order: can you, could we, what about, shall we, how about putting.',
    'The people write lists and notes: dashes, numbers, colons, one item on a line.']

brief = (batch/'BRIEF.md').read_text().split('\nCheck with:')[0]
tail = ('\n\nOutput: exactly 80 JSON lines, one conversation per line, nothing before or after, no code fence. Ids q001 to q080. '
        'You have no tools: reread each line as a stranger before you write the next, and make sure the segments of a message '
        'joined together are the exact message. No two conversations may share a sentence pattern.\n')
VOICES = ('\n\nThe voices. Below are 36 things that real people said to assistants about other tasks: booking, calendars, music, '
          'travel, the weather. They show how people really talk: half sentences, hesitation, politeness, second thoughts, corrections, '
          'run-on sentences, second-language English, terse orders. Write your conversations in voices like these. Take from a line the '
          'shape of its sentence, its length, the way it opens, its filler words and its manners, and say something about drawing a '
          'diagram with it. Use many different voices of the list, a different one for each conversation where you can, and do not '
          'smooth them into tidy English. Never take the content of a line: no restaurant, flight, alarm, song or city of theirs in '
          'your messages. Only the way of speaking is borrowed.\n')

def pool():
    lines, sources = {}, ['sgd', 'taskmaster', 'presto', 'smcalflow', 'topv2', 'clinc150', 'multiwoz', 'treedst', 'nlupp', 'snips-nlu-benchmark']
    address = re.compile(r'\b\d{1,5}\s+\w+\s+(street|st|avenue|ave|road|rd|boulevard|blvd|lane|drive|dr|way|court)\b', re.I)
    for src in sources:
        seen = set()
        for f in sorted(glob.glob(str(corpora/src/'*.csv')))[:12]:
            with open(f, newline='') as h:
                for i, row in enumerate(csv.DictReader(h)):
                    if i > 40000: break
                    t = (row.get('input') or '').strip()
                    if 5 <= len(t.split()) <= 26 and re.fullmatch(r"[A-Za-z0-9 ,.'’?!:;()\-]+", t) and not address.search(t) and sum(c.isdigit() for c in t) < 3:
                        seen.add(t)
        lines[src] = sorted(seen)
    return lines

norm = lambda t: re.sub(r"[^a-z0-9' ]+", ' ', t.lower()).split()

def call(n):
    """One call: prompt, answer, checks. Returns (tag, kind, written, kept, messages)."""
    rnd = random.Random(seed*100003+n)
    tag = series+'%03d' % n
    if (batch/'authored'/('conv-'+tag+'.jsonl')).exists(): return tag, 'there already', 20, 0, 0
    kind = listed[(n-1) % len(listed)] if own else rnd.choices(sorted(kinds), weights=[WEIGHT[k] for k in sorted(kinds)])[0]
    names = os.environ.get('WRITERS', '').split()     # several writers in turn, by the number of the call
    model = names[n % len(names)] if names else os.environ.get('WRITER') or ('claude-haiku-5-5', 'claude-sonnet-5-6')[n % 2] if own else writer(kind)
    para = rnd.choice(kinds[kind])
    srcs = sorted(voices)
    lines = [rnd.choice(voices[srcs[(i+n) % len(srcs)]]) for i in range(36)]
    prompt = brief+'\n\n'+para+'\n\nThe manner of this file. '+rnd.choice(MANNERS)+VOICES+'\n'.join('- '+l for l in lines)+tail
    (work/(tag+'.prompt')).write_text(prompt)
    out = work/(tag+'.out')
    if not out.exists() or out.stat().st_size < 2000:
        with open(out, 'w') as o, open(work/(tag+'.err'), 'w') as e:
            if model.startswith('gpt-'):     # Codex: the prompt on its input, the last message into the file
                subprocess.run(['codex', 'exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-m', model, '-c', 'model_reasoning_effort=low', '-o', str(out.resolve()), '-'],
                               input=prompt, text=True, cwd=empty, stdout=e, stderr=e, timeout=2400)
            elif model.startswith('agy'):    # agy, or agy:MODEL
                subprocess.run(['agy', '--sandbox', '--mode', 'accept-edits', '--print-timeout', '1500s', *(['--model', model[4:]] if model[3:] else []), '-p', prompt], cwd=empty, stdin=subprocess.DEVNULL, stdout=o, stderr=e, timeout=2400)
            else: subprocess.run(['claude', '-p', prompt, '--model', model, '--tools', ''], stdin=subprocess.DEVNULL, stdout=o, stderr=e, timeout=2400)
    rows = []
    for l in out.read_text().splitlines():
        l = l.strip()
        if not l.startswith('{'): continue
        try: d = json.loads(l)
        except Exception: continue
        if not isinstance(d.get('turns'), list) or 'board' not in d: continue
        # A segment without its text stops the check of the whole file (z415, 28 December).
        if not all(isinstance(q, list) and all(isinstance(s, dict) and isinstance(s.get('text'), str) and isinstance(s.get('do'), list) for s in q) for q in d['turns']): continue
        try: spaced(d['turns'])
        except (KeyError, TypeError): continue
        d['id'] = '%s%03d' % (tag, len(rows)+1); rows.append(d)
    if len(rows) < 20: return tag, kind, len(rows), 0, 0
    raw = work/('conv-'+tag+'.raw.jsonl')
    raw.write_text(''.join(json.dumps(d, ensure_ascii=False, separators=(',', ':'))+'\n' for d in rows))
    check = subprocess.run(['node', str(here.parent/'check.mjs'), str(raw)], capture_output=True, text=True).stdout
    # A checker that stopped has checked nothing after that line: two files of round 20 went in so (26 December).
    if "conversations:" not in check: raise RuntimeError('the check of '+tag+' did not end')
    bad = {'%s%03d' % (tag, int(m.group(1))) for m in re.finditer(r'\.raw\.jsonl:(\d+) ', check)}
    kept_file = work/('conv-'+tag+'.apart.jsonl')
    subprocess.run([sys.executable, str(here.parent/'apart.py'), str(raw), str(kept_file), str(cases/'starts162'), str(cases/'appended8'), str(cases/'negation8'), str(cases/'othertools')],
                   capture_output=True, text=True)
    grams = set()
    for l in lines:
        w = norm(l)
        grams.update(' '.join(w[i:i+5]) for i in range(len(w)-4))
    kept, messages = [], 0
    for l in kept_file.read_text().splitlines():
        d = json.loads(l)
        if d['id'] in bad: continue
        said = [norm(''.join(s['text'] for s in turn).replace('{', ' ').replace('}', ' ')) for turn in d['turns']]
        if any(' '.join(w[i:i+5]) in grams for w in said for i in range(len(w)-4)): continue
        kept.append(l); messages += len(d['turns'])
    if kept:
        (batch/'authored'/('conv-'+tag+'.jsonl')).write_text('\n'.join(kept)+'\n')
        (batch/'briefs'/('%s-%s-%s.prompt' % (turn, tag, kind))).write_text(prompt)
    return tag, kind+' '+model.removeprefix('claude-'), len(rows), len(kept), messages

voices = pool()
print({k: len(v) for k, v in voices.items()}, 'kinds', {k: len(v) for k, v in kinds.items()}, flush=True)
total = dict(written=0, kept=0, messages=0, failed=0)
start = time.time()
with ThreadPoolExecutor(parallel) as ex:
    for tag, kind, written, kept, messages in ex.map(call, range(first, first+count)):
        total['written'] += written; total['kept'] += kept; total['messages'] += messages; total['failed'] += written < 20
        print(tag, kind, 'written', written, 'kept', kept, 'messages', messages, '| so far', total, round(time.time()-start), 's', flush=True)
print('done', total, flush=True)
