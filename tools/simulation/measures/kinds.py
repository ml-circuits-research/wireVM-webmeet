"""kinds.py NAME=FOLDER ...: the cases of the five sets that hold the kinds of request conv-k was written for, told by
their wording, and what each model does on them: whole drawings, asked nodes and arrows right, unasked ones, and
cases where a node that should stay is gone."""
import json,re,sys
C='/home/salboaie/work/sopworlds/nlu-demo/benchmarks/webmeet/cases/context/starts162/'
kinds={
 'an arrow typed to the left':re.compile(r"<-|←|<=|⇐"),
 'names one on a line':re.compile(r"\n"),
 'several arrows by one phrase':re.compile(r"\beach\b|\ball (the )?others\b|\bboth (point|report|go|lead|feed)|\b(fed|pushed|supplied|called|informed|triggered) by\b|\ball of them\b|\bevery(one| one)?\b",re.I),
 'two names by a word of place or path':re.compile(r"\bnext to\b|\bbeside\b|\bbesides\b|\babove\b|\bbelow\b|\bvia\b|\bwith children\b|\bunderneath\b|\bto the (left|right) of\b|\bthrough\b",re.I),
 'talk about a node (stays, keep, remains, as is, fine)':re.compile(r"\bstays?\b|\bkeep\b|\bremains?\b|\bas (it )?is\b|\bis fine\b|\balways\b|\bfor now\b",re.I),
}
sets=('taught-phrasings','graph-requests','references','turns','heldout-wordings')
models=[a.split('=',1) for a in sys.argv[1:]]
cases={}
for s in sets:
    for l in open(C+s+'.jsonl'):
        q=json.loads(l);cases[(s,q['id'])]=q
res={n:{(s,r['id']):r for s in sets for r in json.load(open(f'{f}/{s}.json'))['rows']} for n,f in models}
def tally(keys,rows):
    t=dict(cases=0,whole=0,nodes=0,nodesRight=0,unaskedNodes=0,arrows=0,arrowsRight=0,unaskedArrows=0,gone=0)
    for k in keys:
        q=cases[k];r=rows[k];asked=[str(n).lower() for n in q['nodes']];drawn=[x.lower() for x in r['got']]
        board={str(n.get('label',n) if isinstance(n,dict) else n).lower() for n in (q.get('board') or {}).get('nodes',[])}
        want={a.lower()+'>'+b.lower() for a,b in q['edges']};links={x.lower() for x in r['links']}
        t['cases']+=1;t['whole']+=int(r['exact']);t['nodes']+=len(asked);t['nodesRight']+=sum(a in drawn for a in asked)
        t['unaskedNodes']+=sum(d not in asked and d not in board for d in drawn);t['arrows']+=len(want);t['arrowsRight']+=len(want&links)
        t['unaskedArrows']+=len(links-want);t['gone']+=int(r['lostNode'])
    return t
allk=list(cases)
groups={'all five sets':allk}
for name,pat in kinds.items(): groups[name]=[k for k in allk if pat.search(' / '.join(cases[k].get('turns') or [cases[k].get('text') or '']))]
print('| Kind of request, by its wording | cases | '+' | '.join(n for n,_ in models)+' |');print('| --- | ---: |'+' --- |'*len(models))
for g,keys in groups.items():
    cells=[]
    for n,_ in models:
        t=tally(keys,res[n])
        cells.append(f"{t['whole']} whole · nodes {t['nodesRight']}/{t['nodes']} +{t['unaskedNodes']} · arrows {t['arrowsRight']}/{t['arrows']} +{t['unaskedArrows']} · gone {t['gone']}")
    print(f"| {g} | {len(keys)} | "+' | '.join(cells)+' |')
