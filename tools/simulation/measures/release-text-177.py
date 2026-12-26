import subprocess,json
S='/tmp/claude-1000/s/004332530541/scratchpad/';D='benchmarks/webmeet/results/context/release162/';R='/home/salboaie/work/sopworlds/wireVM-webmeet/runs/page/release-177/'
now=subprocess.run(['date','+%H:%M'],capture_output=True,text=True).stdout.strip()
def r(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:80]);return s.replace(a,b)
n=f'''## 5.0.177, 26 December, {now}

A newly fitted model, archive `e891027d37dd`, with what it is shown changed (execution version 19), and the same 74 tools for every model of the page (wireVM-webmeet `a8e33f6`).

- **Questions of fact are looked up.** "What do you know about Rome?" was answered "Hmm, okay." The rows that teach the lookup had been left out of the fits; they are back.
- **The external model works again.** On 4.1.176 its chat failed at every message. It has the tools of the local models now, and its instructions describe them. It was tried with a local stand-in for the provider, not with a real one.
- **toolVSS is fitted on the data of today**, on the same rows as wireVSS. The comparison no longer sets a model of 22 December against one of 26 December.
- **"Not enough nodes"** says what is missing: the drawing has fewer than two nodes.

Measured outside the page, against 4.1.176, in percent. The first rows are development material, read many times. The messages of round 17 were written from the failures of the page, and the model was taught the rest of that round, so that row shows that the round was learned and does not compare the two on equal terms.

| | cases | 4.1.176 | 5.0.177 | toolVSS in 5.0.177 |
| --- | ---: | ---: | ---: | ---: |
| ordinary requests: whole drawings right | 1,049 | 69 | 70 | 57 |
| a node that should stay is gone | 1,049 | 0.7 | 0.5 | 0.5 |
| rare operations: right | 325 | 72 | 69 | 55 |
| no tool can serve it: said so, drawing untouched | 40 | 55 | 45 | 60 |
| questions of fact: right | 202 | 50 | 88 | 90 |
| written messages kept out of the fit: right | 1,918 | 86 | 86 | |
| a node destroyed there | 1,918 | 0.9 | 1.1 | |
| messages of round 17 kept out: right | 457 | 44 | 56 | 49 |

The review of 14:40 played both archives on sets that no developer reads. Better: lists 41 of 60 exact, for 37; nodes gone that had to stay 5, for 7; an excluded node changed 3 times, for 6. **Worse:** several requests in one message 30 of 72 exact, for 36; changes nobody asked for 28 in 204 steps, for 19; remarks that ask for nothing and change the drawing 5 of 108, for 0, and 25 of 48 on a set of remarks beside requests, for 21. [The table](https://github.com/ml-circuits-research/wireVM-webmeet/blob/8c30b10/review.md).

In headless Chromium on the staged files: the ten replay stories reach 153 nodes and 158 arrows with a profile in 8 of 10; conversations over all the operations, questions, Auto-draw off, dragging by touch and mouse, Settings and the comparison work without a page error.

**Known and not repaired in this build.** On an empty drawing "How many nodes are there?" draws a node "many nodes". "Just Paper Drawers. Take Canvas Rolls away." deletes Paper Drawers. A remark about a node may change it. A message with four arrows or more is seldom drawn whole.

'''
p=D+'README.md';s=open(p).read()
s=r(s,'## 4.1.176, 26 December, 11:40',n+'## 4.1.176, 26 December, 11:40')
s=r(s,'**wireVSS 4.1.176**, published on 26 December at 11:40 (build `33be00b17bdc16bd`).',f'**wireVSS 5.0.177**, published on 26 December at {now} (build `8398699361368378`).')
s=r(s,'4.0.175 that of 26 December, 06:56. toolVSS','4.0.175 that of 26 December, 06:56, 4.1.176 that of 11:40. toolVSS')
s=r(s,'The owner on 26 December, 11:30: publish it.','The owner on 26 December, 15:26: publish it.')
open(p,'w').write(s)
s=open('README.md').read();open('README.md','w').write(r(s,'**wireVSS 4.1.176**','**wireVSS 5.0.177**'))
open(D+'stage.json','w').write(open(R+'stage.json').read())
b=json.load(open(S+'replay-r177.json'));b['site']='wireVM-webmeet/runs/page/release-177/docs';open(D+'browser.json','w').write(json.dumps(b,indent=1,ensure_ascii=False)+'\n')
print(now)
