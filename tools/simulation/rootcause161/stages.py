"""For each wanted edge, the first stage that lost it, plus what the policy preferred when it stopped."""
import json,sys,re
from collections import Counter
gold=json.load(open(sys.argv[2]));d=json.load(open(sys.argv[1]))
key=lambda s:re.sub(r'^(the|a|an) ','',(s or '?').lower().strip())
for arm in ['split','whole','ready']:
    c=Counter();stop=Counter();req=Counter();bad=[]
    for r in d['rows']:
        g=gold[r['id']];E={(key(a),key(b)) for a,b in g['edges']}
        if not E:continue
        x=r['arms'][arm];n={key(v) for v in x['nodes']};e=[(key(a),key(b)) for a,b in x['edges']]
        calls=[k for s in x['steps'] for k in s.get('calls',[]) if k['type'] in('tool.draw-arrow','tool.draw-pair')]
        req['arrow calls: '+('none' if not calls else 'fewer than wanted' if len(calls)<len(E) else 'enough')]+=1
        for a,b in E:
            if (a,b) in e:c['right']+=1
            elif (b,a) in e:c['reversed']+=1
            elif a not in n or b not in n:c['a node is missing or misnamed']+=1
            elif len(calls)<len(E):c['both nodes exist, arrow tool not called (enough)']+=1
            else:c['both nodes exist, called with other endpoints or refused']+=1
        for s in x['steps']:
            if s['trace'] and s['trace'][-1]['top'][0][0]=='STOP' and len(calls)<len(E):stop[min(s['trace'][-1]['arrow'],6)]+=1
    print(arm,dict(c),'\n   ',dict(req),'\n    rank of arrow at STOP (6 = lower):',dict(sorted(stop.items())))
