"""Read-only aggregation of matched wireVSS probes, always separated by fold."""
from argparse import ArgumentParser
from collections import Counter
import gzip
import json

from sources import (boardArchive,collection,development,digest,encode,epochs,files,folder,here,node,
                     read,root,runs,save,schedule,token,training)
from metrics import describe,tally


def records(tag,stage,part):
    fold='development' if part=='dev' else 'train'
    dst=folder(tag)/fold/stage
    proof=read(dst/f'part-{part}.json')
    assert proof['part']==part and proof['stage']==stage and proof['source']['fold']==fold
    assert proof['teacherForced'] and proof['archive']==epochs[stage] and proof['policy']=='wireVSS'
    for file,h in proof['implementation'].items():
        assert digest(root/file)==h,file
    path=dst/f'part-{part}.jsonl.gz'
    assert digest(path)==proof['trace']
    with gzip.open(path) as stream:
        result=list(map(json.loads,stream))
    assert tally(result)==proof['summary']
    assert len(result)==proof['source']['count']
    if part=='dev':
        assert proof['source']['proof']==digest(folder(tag)/'development/proof.json')
        assert len(result)==225
    else:
        assert proof['source']['schedule']==schedule and proof['source']['reference']==boardArchive
    return result,proof,digest(dst/f'part-{part}.json')


def joint(tag,part,stages):
    baseline=None
    evidence={}
    matrix={}
    for s in stages:
        data,receipt,key=records(tag,s,part)
        facts=[(r['id'],r['row'],r['body'],r['input'],r['family'],r['program'],
                [(t['operation'],t['position'],[v['gold'] for v in t['arguments']]) for t in r['steps']])
               for r in data]
        if baseline is None:
            baseline=facts
        assert facts==baseline
        evidence[s]=key
        matrix[s]=data
    return evidence,matrix


def exact(x,criterion):
    names=[v for v in x['steps'] if v['operation']==node]
    if criterion=='prefixThroughStop':
        return x['exact']
    if criterion=='allNodeNames':
        return all(not y['error'] for y in names)
    if criterion=='allNamedElsewhere':
        return all(not y['error'] or y['otherNodeSlots'] for y in names)
    if criterion=='allOperations':
        return all(v['operation']==v['selected'] for v in x['steps'])
    if criterion=='allEdges':
        return all(v['edge']=='exact' and v['operation']==v['selected'] for v in x['steps'] if 'edge' in v)
    if criterion=='allEdgePairsElsewhere':
        edge=[v for v in x['steps'] if 'edge' in v]
        planned={(v['arguments'][0]['gold'],v['arguments'][1]['gold']) for v in edge}
        chosen={(v['arguments'][0]['selected'],v['greedyTo']) for v in edge if v['operation']==v['selected']}
        return chosen==planned
    if criterion=='thirdReached':
        return names[2]['clean']
    if criterion=='thirdSelected':
        return names[2]['operation']==names[2]['selected']
    if criterion=='thirdCorrect':
        return not names[2]['error']
    if criterion=='thirdThrough':
        return names[2]['clean'] and not names[2]['error']
    raise ValueError(criterion)


def compare(matrix):
    output={}
    for key in ('prefixThroughStop','allOperations','allNodeNames','allNamedElsewhere',
                'allEdges','allEdgePairsElsewhere','thirdReached','thirdSelected','thirdCorrect','thirdThrough'):
        transitions=Counter()
        for pair in zip(*matrix.values(),strict=True):
            if key.startswith('third') and pair[0]['nodes']<3:
                continue
            transitions[''.join(str(int(exact(x,key))) for x in pair)]+=1
        output[key]=dict(sorted(transitions.items()))
    return output


def collect(tag,stages):
    doc=dict(stages=stages,archives={k:epochs[k] for k in stages},
             assembler=digest(here/'collect.py'),parts={},folds={})
    groups={}
    for fold,parts in [('train',list(map(str,range(5)))),('development',['dev'])]:
        matrix={s:[] for s in stages}
        for part in parts:
            evidence,current=joint(tag,part,stages)
            doc['parts'][part]=evidence
            for k,rows in current.items():
                matrix[k].extend(rows)
        reference=matrix[stages[0]]
        assert len(reference)==len({x['id'] for x in reference})==dict(train=732,development=225)[fold]
        groups[fold]=set(x['family'] for x in reference)
        target=dict(rows=len(reference),families=len(groups[fold]),byStage={},transitionOrder=stages,
                    paired=compare(matrix))
        doc['folds'][fold]=target
        for s,items in matrix.items():
            subgroups={'all':items,'threePlus':[x for x in items if x['nodes']>=3]}
            for n in sorted({v['nodes'] for v in items}):
                subgroups[str(n)]=[x for x in items if x['nodes']==n]
            target['byStage'][s]={k:tally(v) for k,v in subgroups.items()}
            view=target['byStage'][s]['all']
            print(fold,s,view['rows'],'first',view['firstError'],'third',view['thirdNodeOutcome'],
                  'clean',view.get('reachThird',0),view.get('throughThird',0),flush=True)
    assert not groups['train']&groups['development']
    assert len(groups['development'])==69
    control=read(folder(tag)/'development/proof.json')
    doc['folds']['development'].update(assigned=control['assigned'],unavailable=control['unavailable'])
    return doc


if __name__=='__main__':
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('stages',nargs='+',choices=tuple(epochs))
    args=ap.parse_args()
    assert len(set(args.stages))==len(args.stages)
    path=folder(args.tag)/('-'.join(args.stages)+'.json')
    print(path,save(path,encode(collect(args.tag,args.stages))+b'\n'))
