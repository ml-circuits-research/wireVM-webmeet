"""Count formal drawing sequences in verified training sources without access to evaluation data."""
from collections import Counter
from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'shape35'))
from audit import data,typed,LEDGER,Audit,read,rows,RUN,digest
from tranches import exchange
out=LEDGER/'topology36'
def save(path,record):
    text=json.dumps(record,ensure_ascii=False,indent=2,sort_keys=True)+'\n'
    if path.exists() or '--check' in sys.argv: assert text==path.read_text(),path
    else:
        with path.open('x') as f:f.write(text)
def count(source):
    table=Counter()
    single=Counter()
    total=0
    drawing=0
    for row in source:
        total+=1
        items=typed(row)
        if not any(c['type'].startswith('tool.draw-') for c in items): continue
        drawing+=1
        steps=[]
        for c in items:
            args=c['args']
            k=':'.join([c['type']]+[args[t] for t in ('property','direction','relation') if t in args])
            steps.append(k)
            single[k]+=1
        table[' '.join(steps)]+=1
    return dict(turns=total,drawing=drawing,sequences=table,slots=single)
if __name__=='__main__':
    audit=Audit()
    old,_=exchange(audit)
    result=count(old)
    assert result['turns']==9822 and result['drawing']==4655
    result.update(trace=read(RUN/'exchanges-v1/input4.json')['trace'])
    save(out/'exchange.json',result)
    print('exchange',len(result['sequences']),flush=True)
    editor=count(t for _,t in data.rows(splits=('train',)) if t['example']!='context')
    assert editor['turns']==895889
    editor.update(manifest=digest(data.DATA/'manifest.csv'),edition=digest(data.DATA/'edition.json'))
    save(out/'editor.json',editor)
    print('source',len(editor['sequences']),flush=True)
