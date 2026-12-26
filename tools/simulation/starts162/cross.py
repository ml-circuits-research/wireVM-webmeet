"""Written conversations judged by the writer that did not write them.

usage: cross.py WORK TAGS PARALLEL        TAGS is a pattern of the files, conv-z2[4-9][0-9]
Each call holds the operations of the brief and forty conversations; the judge names those whose declared operations
are not what an ordinary person would expect, with the reason. Codex judges what agy wrote and the other way round;
who wrote a file stands in LOG, the output of voices.py. Prints a line for each conversation named; the verdicts are read
by hand before anything is left out (26 December 2026)."""
import glob, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
work, tags, parallel = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
work.mkdir(parents=True, exist_ok=True); empty = work/'empty'; empty.mkdir(exist_ok=True)
batch = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/starts162'
who = {m[1]: m[2] for m in re.finditer(r'^(z\d+) \w+ (\S+) written', Path(os.environ['LOG']).read_text(), re.M)}
brief = (batch/'BRIEF.md').read_text(); rules = brief[brief.index('- Letters A to H'):brief.index('Variety is the purpose')]
HEAD = ('Below are conversations of a person with a drawing assistant. For every message somebody declared the operations that must '
        'happen on the drawing. Read each conversation as a stranger and decide whether every message has exactly the operations that an '
        'ordinary person would expect from its words: none missing, none too many, the right nodes, the right direction, the right values. '
        'Do not mind style, spelling or odd wording; do not mind which of two operations of the same effect was taken. These are the '
        'operations:\n\n')
TAIL = ('\n\nAnswer with one line for each conversation that is WRONG: its id, a tab, and the reason in at most fifteen words. Nothing for a '
        'conversation that is right. If all are right, answer NONE. Do not use any tool, no code fence.\n\n')
def show(d):
    b = d['board']; look = {k: b[k] for k in ('colour', 'shape') if b.get(k)}
    out = [f"{d['id']}  on the board: {' '.join(b['nodes']) or 'nothing'}" + (f"; arrows {' '.join('>'.join(e[:2]) for e in b.get('edges', []))}" if b.get('edges') else '') + (f'; {json.dumps(look)}' if look else '')]
    for t in d['turns']: out.append('   says: '+json.dumps(''.join(s['text'] for s in t), ensure_ascii=False)+'  -> '+(json.dumps([o for s in t for o in s['do']], ensure_ascii=False) if any(s['do'] for s in t) else 'nothing'))
    return '\n'.join(out)
def call(job):
    name, judge, rows = job; out = work/(name+'.txt')
    if not out.exists() or not out.stat().st_size:
        prompt = HEAD+rules+TAIL+'\n'.join(map(show, rows))
        with open(work/(name+'.err'), 'w') as e:
            if judge == 'codex': subprocess.run(['codex', 'exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-m', 'gpt-6.2-sol', '-c', 'model_reasoning_effort=low', '-o', str(out.resolve()), '-'], input=prompt, text=True, cwd=empty, stdout=e, stderr=e, timeout=900)
            else:
                with open(out, 'w') as o: subprocess.run(['agy', '--sandbox', '--mode', 'plan', '--print-timeout', '800s', '-p', prompt], cwd=empty, stdin=subprocess.DEVNULL, stdout=o, stderr=e, timeout=900)
    text = out.read_text() if out.exists() else ''; ids = {d['id']: d for d in rows}
    return name, judge, len(rows), [(m[1], m[2], ids[m[1]]) for m in re.finditer(r'^\W*(\w+)\s*\t+\s*(.+)$', text, re.M) if m[1] in ids], bool(text.strip())
jobs = []
for f in sorted(glob.glob(str(batch/'authored'/(tags+'.jsonl')))):
    tag = Path(f).stem[5:]; rows = [json.loads(l) for l in open(f)]; writer = who.get(tag)
    if not writer: continue
    for k in range(0, len(rows), 40): jobs.append((f'{tag}-{k//40}', 'agy' if writer.startswith('gpt') else 'codex', rows[k:k+40]))
total = 0; named = 0
with ThreadPoolExecutor(parallel) as ex, open(work/'named.jsonl', 'w') as h:
    for name, judge, n, bad, ok in ex.map(call, jobs):
        total += n; named += len(bad); print(name, judge, n, 'named', len(bad), '' if ok else 'NO ANSWER', flush=True)
        for i, why, d in bad: h.write(json.dumps(dict(id=i, judge=judge, why=why, conversation=d), ensure_ascii=False)+'\n')
print('conversations', total, 'named', named)
