"""Parallel executor replay, split only at whole-dialogue boundaries. Keep original writer order."""
from pathlib import Path
import concurrent.futures, gzip,hashlib,json,sys,subprocess,tempfile
from collections import Counter
here=Path(__file__).resolve().parent
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main(kind,source,out,count):
    scratch=Path(tempfile.mkdtemp(prefix='mass38-',dir='/dev/shm'))
    rows=source.read_bytes().splitlines(keepends=True)
    def replay(i):
        sub=scratch/str(i)
        sub.mkdir()
        data=sub/'messages.jsonl'
        data.write_bytes(b''.join(rows[i*len(rows)//count:(i+1)*len(rows)//count]))
        subprocess.run(['node',here.parent/'conversationPlans38/replay.mjs',kind,data,sub],check=True)
        return sub
    print(scratch,len(rows),flush=True)
    with concurrent.futures.ThreadPoolExecutor(count) as pool:
        parts=list(pool.map(replay,range(count)))
    out.mkdir(exist_ok=True,parents=True)
    archive=out/'records.jsonl.gz'
    summaries=[]
    with archive.open('xb') as f:
        for folder in parts:
            s=json.loads((folder/'summary.json').read_bytes())
            data=folder/'records.jsonl.gz'
            assert sha(data)==s['archive']
            summaries.append(s)
            f.write(data.read_bytes())
    summary=summaries[0]
    assert all(s['contract']==summary['contract'] and s['kind']==kind for s in summaries)
    def combine(arr):
        c=Counter()
        for b in arr:c.update(b['failures'])
        return dict(id=arr[0]['id'],**{k:sum(x[k] for x in arr) for k in ('n','admitted','committed','withUnreachablePointer','silentCommits')},shapes=set(),texts=set(),failures=dict(c))
    total=combine([s['total'] for s in summaries])
    groups={b['id']:combine([s['rows'][i] for s in summaries]) for i,b in enumerate(summary['rows'])}
    with gzip.open(archive,'rt') as f:
        for rec,original in zip(f,rows,strict=True):
            doc=json.loads(rec)
            assert doc['id']==json.loads(original)['id']
            if doc['accepted']:
                t=doc['turns'][-1]
                for a in total,groups[doc['parent']]:
                    a['shapes'].add(t['shape'])
                    a['texts'].add(t['say'])
    for b in [total,*groups.values()]:
        for field in ('shapes','texts'):b[field]=len(b[field])
    assert len(rows)==total['n']
    report=dict(kind=kind,contract=summary['contract'],inputs=sha(source),archive=sha(archive),total=total,
                empty=[k for k,b in groups.items() if not b['admitted']],rows=list(groups.values()))
    with (out/'summary.json').open('x') as f:json.dump(report,f,indent=2);f.write('\n')
    print(archive,str(total)[:410])
if __name__=='__main__':main(sys.argv[1],Path(sys.argv[2]),Path(sys.argv[3]),int(sys.argv[4]))
