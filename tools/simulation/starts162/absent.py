"""absent.py OUT.jsonl CONV.jsonl...: requests about things that are not on the drawing.

Counted on 26 December: of 18,640 written conversations that open on an empty drawing 75 open with a request that
has nothing to work on, and 265 requests in all name a missing thing, against 48,503 that add a node. The policy sees
how many objects a drawing holds, not which, so an empty drawing meant "add": "Swap Mill and Bakery" gave the nodes
"Swap Mill" and "Bakery", "How many nodes are there?" the node "many nodes" (10 of 48 such requests with v38, 12 of 48
with v37). The wordings exist, written for drawings that hold what they speak of. Here the first message of such a
conversation is put before a drawing that does not:

  a thing by name       the drawing is empty, or keeps the nodes that the message does not name: ["missing", X], where X
                        is the first thing that would have been looked up
  the whole drawing     (a layout, a change of all, a question about what is there) the drawing is empty: ["list"],
                        whose answer is that the drawing is empty

Only operations that cannot make their own subject are taken: "Make Kiln red" is said of a node that stands there,
"add a red Kiln" is not in it because it holds a node of its own. The output is rebuilt by this command and stays out
of git. One conversation in SHARE is taken, by its id.
"""
import json,re,sys,hashlib,collections
NAMED={'delete','unlink','rename','swap','copy','reverse','redirect','reconnect','grow','shrink','label','nudge','move','stretch','size','colour','shape','describe','ungroup'}
WHOLE={'layout','colour','shape','grow','shrink','delete','list','unlink','clear','links'}
# Of the plentiful changes of look a sixth, so that they do not outnumber the rest.
SHARE={'colour':6,'shape':6,'grow':4,'shrink':4,'delete':2,'layout':3,'describe':2}
letters=re.compile(r'\{([A-H])\}')

def main(out,files):
    counts=collections.Counter();rows=[]
    for f in files:
        for line in open(f):
            r=json.loads(line);turn=r['turns'][0];ops=[o for s in turn for o in s.get('do',[])]
            if not r['board']['nodes'] or not ops:continue
            first=ops[0][0];kinds={o[0] for o in ops};said=set(letters.findall(''.join(s['text'] for s in turn)))
            # One conversation in twelve is kept out of every fit, by its id (whole.py); its wording stays out here too.
            if int(hashlib.sha256(('starts162-'+r['id']).encode()).hexdigest()[:8],16)%12==0:continue
            on=set(r['board']['nodes']);where=int(hashlib.sha256((r['id']+'/absent').encode()).hexdigest()[:8],16)
            if where%SHARE.get(first,1):continue
            board=None
            if kinds<=WHOLE and not said:
                board,do,kind=[],[['list']],'whole'
            elif kinds=={'howmany'} and len(ops)==1:board,do,kind=[],ops,'whole'
            elif kinds<=NAMED and len(kinds)==1 and len([s for s in turn if s.get('do')])==1:
                named=[x for x in ops[0][1:] if isinstance(x,str) and re.fullmatch('[A-H]',x)]
                if not named or not set(named)<=said or named[0] not in on or said-on-set(x for o in ops for x in o[1:] if isinstance(x,str)):continue
                # What is looked up first is the thing the operation names first.
                board=[] if where//97%2 else [x for x in r['board']['nodes'] if x not in said]
                do,kind=[['missing',named[0]]],'named '+first
            if board is None:continue
            edges=[e for e in r['board'].get('edges',[]) if set(e[:2])<=set(board)]
            keep={k:{x:v for x,v in r['board'][k].items() if x in board} for k in('colour','shape') if k in r['board']}
            # The declared answer stands where the request stood.
            at=next(i for i,s in enumerate(turn) if s.get('do'))
            rows.append({'id':r['id']+'n','kind':'absent','board':{'nodes':board,'edges':edges,**keep},'turns':[[{'text':s['text'],'do':do if i==at else []} for i,s in enumerate(turn)]]})
            counts[kind+(' on an empty drawing' if not board else ' beside others')]+=1
    with open(out,'w') as h:
        for r in rows:h.write(json.dumps(r,ensure_ascii=False)+'\n')
    print(len(rows),dict(counts.most_common()))
main(sys.argv[1],sys.argv[2:])
