"""Post-hoc diagnosis of saved decisions. No scoring or inference changes."""
from collections import Counter
from pathlib import Path
import gzip, json, hashlib, math, statistics

repo = Path(__file__).resolve().parents[3]
base = repo.parent/'nlu-demo/benchmarks/webmeet'
out = repo/'tests/lineage/simulation/lookup41/balanced45'
logs = base/'results/context'
raw = {}
def data(path):
    content = path.read_bytes()
    raw[str(path.relative_to(base))] = hashlib.sha256(content).hexdigest()
    return gzip.decompress(content) if path.suffix=='.gz' else content
def lines(path):
    return list(map(json.loads,data(path).splitlines()))
def read(path):
    return json.loads(data(path))
def state(r,t):
    x = r['trials'][t]
    assert not x['error'] and x['decisions']
    obs = x['observations']
    selected = next((o for o in obs if o['axis']==r['axis']),None)
    if not selected:
        return 'otherAxis' if obs else 'omitted'
    goal = truth[r['key']]['intended']
    return {3:'neutral'}.get(selected['score'],'right' if (selected['score']-3)*goal>0 else 'opposite')

truth = {r['key']:r for r in read(base/'cases/context/profile31/labels.json')['labels']}
goals = {r['turns'][0]['id']:r['turns'][0]['calls'] for r in lines(base/'cases/context/stories35/goals.jsonl')}
cases = lines(base/'cases/conversations/knowledge.jsonl')
models = {}
for mode in ['toolVSS','wireVSS']:
    key = mode+'-mass38-balanced45-731'
    profile = read(logs/'mass38/replies41'/(key+'.json'))
    replies = [r for r in profile['records'] if truth[r['key']]['supported'] and truth[r['key']]['intended']]
    assert len(replies)==91
    transitions = Counter(state(r,'exchange')+' to '+state(r,'interrupted') for r in replies)
    contexts = {k:Counter(state(r,k) for r in replies) for k in ('question','exchange','interrupted')}
    for k,v in contexts.items():
        old = read(logs/'mass38/replies41/balanced45.json')['stages'][key]['results'][k]
        assert old['right']==v['right'] and old['missing']==v['omitted']+v['otherAxis']
    failure = Counter()
    paired = Counter()
    older = ['lookup','names','authored']
    panel = {s:lines(logs/'stories35/controls'/(mode+'-mass38-'+s+'-731')/'knowledge.jsonl') for s in older+['balanced45']}
    for i,row in enumerate(panel['balanced45']):
        assert row['id']==cases[i]['id']
        if len(row['turns'])!=1:continue
        turn=row['turns'][0]
        assert turn['invoked']
        if turn['status']!='refused':continue
        failure[turn['error']]+=1
        matches=set()
        for stage in older:
            trial=panel[stage][i]['turns'][0]
            assert trial['say']==turn['say']
            if trial['status']=='refused' or trial['raw']!=cases[i]['turns'][0]['answer'] or not trial['sources']:continue
            calls=turn['calls']
            if len(calls)!=2 or [a['type'] for a in calls]!=[a['type'] for a in trial['calls']]:continue
            if [c['type'] for c in calls]!=['tool.knowledge-find','tool.knowledge-get']:continue
            diff=tuple(sorted(k for a,b in zip(calls,trial['calls']) for k in a['args'].keys()|b['args'].keys() if a['args'].get(k)!=b['args'].get(k)))
            matches.add(' '.join(diff))
        paired['query only' if 'query' in matches else 'other difference' if matches else 'no matching success']+=1
    stories=lines(logs/'stories35/runs'/key/'observed.jsonl.gz')[1:]
    first=[r for r in stories if r['id'] in goals]
    assert len(first)==14 and len(stories)==84
    def types(calls):
        return [c['type'] for c in calls]
    durations=sorted(r['ms'] for r in stories)
    models[mode]=dict(profile=contexts,transitions=transitions,knowledge=failure,paired=paired,
        storyOpeners=dict(rejected=sum(bool(r['error']) for r in first),
            exactActionSequence=sum(types(r['calls'])==types(goals[r['id']]) for r in first),
            fewerRecordedCalls=sum(len(r['calls'])<len(goals[r['id']]) for r in first),
            overBudget=sum('budget' in (r['error'] or '').lower() for r in first)),
        cachedStoryMs=dict(n=len(durations),median=statistics.median(durations),p95=durations[math.ceil(.95*len(durations))-1],maximum=max(durations)))
print(json.dumps(models))
path=out/'failures.json'
s=json.dumps(dict(models=models,files=raw),indent=2)+'\n'
if path.exists():assert path.read_text()==s
else:
    with path.open('x') as f:f.write(s)
