"""Capture a failed preparation without persisting local paths or a second data copy."""
import argparse
from run import methods
from inventory import root,here,save,encode,sha,lineage

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('job')
    parser.add_argument('names',nargs='+')
    args=parser.parse_args()
    assert args.tag.isalnum()
    [record]=(root.parent/'.pworker-home/logs/gpu-jobs').glob(args.job+'-0-*.log')
    raw=record.read_bytes()
    obj=dict(job=args.job,code=methods(),log=sha(raw),
      traceback=[s.replace(str(root.parent)+'/','') for s in raw.decode().splitlines() if 'restore156/'in s or 'Error'in s],
      inputs={n:(here/n).read_text()for n in args.names})
    print(save(lineage/'restore156'/(args.tag+'.failure.json'),encode(obj)+b'\n'))
