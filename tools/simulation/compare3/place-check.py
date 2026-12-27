# place-check.py RESULT.json...: check said-wires.mjs outputs for nodes told by place.
import json,sys
P=['the one at the right end','the third from the left','the last one on the right','the box at the left end','the second one from the left','the farthest right box','whatever is at the very left','the node before the last one','the one in the middle','the box closest to the left edge','the first box on the left','the one all the way to the right']
I=[-1,2,-1,0,1,-1,0,-2,None,0,0,-1]
bad=ok=0
for path in sys.argv[1:]:
    for r in json.load(open(path)):
        n=len(r['nodes'])
        if 'wanted' in r: w=r['nodes'].index(r['wanted'])
        else:
            i=next(j for j,p in enumerate(P) if p.lower() in r['say'].lower()); w=I[i]
            if w is None:
                if n%2==0: continue
                w=n//2
        want=f'obj{(w%n)+1}'; c=r['calls']
        if len(c)==2 and c[1].split()[0] in ('set','delete') and c[1].split()[1]==want: ok+=1
        else: bad+=1; print(r['say'],'| wanted',r['nodes'][w],'|',c,'|',r['reply'][:90])
print(ok,'right,',bad,'not')
