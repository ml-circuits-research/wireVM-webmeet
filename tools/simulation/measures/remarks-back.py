"""take.py K: the rows of runs/allk2/rows-K.jsonl whose only call is an acknowledgement and whose conversation was left
out of v38 (runs/v38/replaced.txt). They were cut by conversation, with the drawing requests beside them; a remark that
asks for nothing contradicts nothing."""
import json,sys,collections
k=sys.argv[1];gone=set(open('runs/v38/replaced.txt').read().split());n=c=0
with open(f'runs/v39/remarks-back/rows-{k}.jsonl','w') as o:
    for l in open(f'runs/allk2/rows-{k}.jsonl'):
        n+=1
        if 'tool.dialog-reply' not in l:continue
        j=json.loads(l);t=[x['type'] for x in j['calls']]
        if set(t)!={'tool.dialog-reply'} or j.get('parent',j['id']) not in gone:continue
        o.write(l);c+=1
print(k,n,c)
