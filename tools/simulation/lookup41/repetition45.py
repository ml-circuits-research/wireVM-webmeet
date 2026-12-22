"""Offline counts from allocated training tasks and author receipts. No inference."""
import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass
import gzip
from hashlib import sha256
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'tests/lineage/simulation/lookup41'
BATCH=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches'
DATA=BATCH/'lookup41'
WRITERS=BATCH/'backward31/subscription'
OLD=dict(plans=['0-1','opus'],compound=['0-1','opus'],relative=['0-1','opus'],
         controls=['0'],neighbours=['0-1-2-3-4'])
NEW=['controlauthor45','closeauthor45','variationauthor45']
GRAMMAR='codex-grammar'
OPUS='claude-code-opus'
WRITE={'colour','shape','size','background','grow','shrink','rename','delete','copy','arrow'}

def sha(data):
    return sha256(data).hexdigest()

def js(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()

def read(path):
    return json.loads(path.read_bytes())

def norm(text):
    return ' '.join(text.split()).casefold()

def words(text):
    return tuple(''.join(c if c.isalnum() else ' ' for c in text.casefold()).split())

@dataclass
class Item:
    source:str
    writer:str
    row:str
    origin:str
    parent:str
    actions:tuple
    edits:int
    raw:str
    masked:str
    all_slots:bool

    @property
    def family(self):
        return (self.parent,self.actions)

def summarize_plan(row,topic):
    terms={}
    goals=row.get('intents') or [row]
    actions=tuple(g['intent']['action'] for g in goals)
    required=set()
    for g in goals:
        for h in g['hints']:
            key=words(h['phrase'])
            if key:
                terms[key]='<ref>'
                required.add(key)
        value=g['intent'].get('value')
        if value:
            key=words(value)
            terms.setdefault(key,'<value>')
            required.add(key)
    for o in row['scene']['objects']:
        key=words(o['label'])
        if key:
            terms.setdefault(key,'<ref>')
        if o['id']==topic:
            required.add(key)
            for attribute in ('shape','colour','size','background'):
                if o.get(attribute):
                    terms.setdefault(words(o[attribute]),'<value>')
    assert all(terms)
    return actions,terms,required

def item(source,origin,row,writer,identity,say,topic=None):
    actions,replace,required=summarize_plan(row,topic)
    tokens=words(say)
    # Longest exact sequence first. Only strings specified by the typed
    # training task qualify. This analysis never sees policy or test inputs.
    lengths=sorted({len(k) for k in replace},reverse=True)
    result=[]
    i=0
    while i<len(tokens):
        for length in lengths:
            key=tokens[i:i+length]
            if len(key)==length and key in replace:
                result.append(replace[key])
                required.discard(key)
                i+=length
                break
        else:
            result.append(tokens[i])
            i+=1
    return Item(source,writer,identity,origin,row['parent'],actions,
                sum(a in WRITE for a in actions),say,' '.join(result),not required)

def plans(name,expected):
    raw=gzip.decompress((DATA/(name+'.jsonl.gz')).read_bytes())
    assert sha(raw)==expected
    rows={}
    topics={}
    for row in map(json.loads,raw.splitlines()):
        assert row['split']=='train' and row['id'] not in rows
        rows[row['id']]=row
        if name.startswith('controls') and row['intent']['action']=='inspect':
            topics[row['id'].removesuffix('-inspect')]=row['hints'][0]['objects'][0]
    if topics:
        for key,row in rows.items():
            topic=topics[key.rsplit('-',1)[0]]
            assert row.get('topic',topic)==topic
            row['topic']=topic
    return rows

def original():
    schedule=read(OUT/'schedule.json')
    provenance={}
    result=[]
    dropped=[]
    for name,variants in OLD.items():
        group='lookup41-'+name+'-'+'-'.join(variants)
        manifest=read(OUT/(group+'.json'))
        assert not manifest['excludedParents']
        board=plans(name,manifest['input'])
        trace={}
        accepted=[]
        seen=set()
        ids=set()
        duplicate=0
        for v in variants:
            raw=gzip.decompress((DATA/'receipts'/(name+'-'+v+'.jsonl.gz')).read_bytes())
            trace[v]=sha(raw)
            for r in map(json.loads,raw.splitlines()):
                assert r['id'] not in ids
                ids.add(r['id'])
                origin=r['origin']
                plan=board[origin]
                assert plan['parent']==r['parent']
                if not r['accepted']:
                    continue
                x=item(name,origin,plan,r['writer'],r['id'],r['say'],plan.get('topic'))
                key=(origin,norm(x.raw))
                if key in seen:
                    duplicate+=1
                    dropped.append(x)
                    continue
                seen.add(key)
                accepted.append(x)
        assert len(ids)==manifest['attempts'] and len(accepted)==manifest['rows']
        assert duplicate==manifest['rejected'].get('duplicate on same board',0)
        assert Counter(x.writer for x in accepted)==manifest['writer']
        assert len({x.raw for x in accepted})==manifest['uniqueText']
        assert sorted({x.origin for x in accepted})==json.loads(gzip.decompress((OUT/(group+'.ids.gz')).read_bytes()))
        provenance[name]=dict(plans=manifest['input'],receipts=trace,admitted=len(accepted),duplicates=duplicate)
        result.extend(accepted)
    assert len(result)==schedule['added']==48062
    assert Counter(x.writer for x in result)==schedule['authors']
    assert len({x.parent for x in result})==schedule['addedParents']
    assert {str(k):v for k,v in Counter(len(x.actions) for x in result).items()}==schedule['actionsExceptFind']
    return result,dropped,provenance

def counts(keys):
    freq=Counter(keys)
    n=sum(freq.values())
    return dict(rows=n,distinct=len(freq),extra=n-len(freq),repeated=sum(c for c in freq.values() if c>1),
                maximum=max(freq.values(),default=0))

def stats(rows):
    sizes=Counter(x.family for x in rows)
    repeated=Counter((x.family,x.masked) for x in rows)
    forms=Counter(family for family,_ in repeated)
    def pairs(counts):
        return sum(n*(n-1)//2 for n in counts.values())
    return dict(n=len(rows),completeSurface=sum(x.all_slots for x in rows),
                normalized=counts(norm(x.raw) for x in rows),lexical=counts(words(x.raw) for x in rows),
                masked=counts(x.masked for x in rows),within=counts(repeated),
                pairs=pairs(sizes),equalPairs=pairs(repeated),
                fiveRows=sum(n>=5 for n in sizes.values()),fiveForms=sum(n>=5 for n in forms.values()),
                formsPerFamily=dict(sorted(Counter(forms.values()).items())),
                families=len(sizes),multiple=sum(n>1 for n in sizes.values()),
                multipleRows=sum(n for n in sizes.values() if n>1),
                affected=len({family for (family,_),n in repeated.items() if n>1}))

def answers(record,n):
    # Same acceptance of complete messages as author38/result.mjs. A partial
    # reply can contain an earlier draft before the finished object.
    if record.get('output') is not None:
        return record['output']
    if (record.get('code')==0 and record.get('num_turns')==1 and record.get('model')
            and record.get('subtype')=='success' and record.get('raw')):
        lines=record['raw'].split('\n')
        for i,s in enumerate(lines):
            if not s.lstrip().startswith('{'):
                continue
            try:
                messages=json.loads('\n'.join(lines[i:])).get('messages')
            except ValueError:
                continue
            if isinstance(messages,list) and len(messages)==n:
                ordered={v['key']:v for v in messages}
                if set(ordered)==set(range(n)):
                    return [ordered[i] for i in range(n)]
    return []

def delivered(incomplete=False):
    results=[]
    meta={}
    for campaign in NEW:
        path=WRITERS/campaign
        pin=read(path/'allocation.json')
        batches=list(map(json.loads,(path/'inputs.jsonl').read_bytes().splitlines()))
        assert pin['campaign']==campaign and sha(js(batches))==pin['inputs']
        indexed={}
        for name,expected in pin['provenance'].items():
            for k,v in plans(name,expected).items():
                assert k not in indexed
                indexed[k]=(name,v)
        assert len(indexed)==pin['n']==sum(len(q['ids']) for q in batches)
        assert set(indexed)=={k for q in batches for k in q['ids']}
        missing=[]
        bad=[]
        incomplete_receipts=[]
        models=Counter()
        hashes={}
        rows=0
        for packet in batches:
            f=path/('part-'+str(packet['i'])+'.jsonl')
            if not f.exists():
                missing.append(packet['i'])
                continue
            raw=f.read_bytes()
            record=json.loads(raw)
            ids=packet['ids']
            assert record['ids']==ids and record['i']==packet['i']
            assert record['request']==sha(js(packet['body']))
            hashes[f.name]=sha(raw)
            model=record.get('model')
            models[model]+=1
            entries=answers(record,len(ids))
            if not entries:
                incomplete_receipts.append(packet['i'])
            for i,k in enumerate(ids):
                entry=entries[i] if i<len(entries) else {}
                if not entry or entry.get('key')!=i or not isinstance(entry.get('say'),str) or not entry['say'].strip():
                    bad.append(k)
                    continue
                assert 'opus' in model
                name,p=indexed[k]
                results.append(item(name,k,p,OPUS,k,entry['say'],p.get('topic')))
                rows+=1
        assert not missing or incomplete, (campaign,missing)
        assert rows+len(bad)+sum(len(q['ids']) for q in batches if q['i'] in missing)==pin['n']
        meta[campaign]=dict(allocation=pin,packets=len(batches),receipts=len(hashes),models=models,
                            rows=rows,missingPackets=missing,emptyOutputs=incomplete_receipts,
                            unusable=bad,hashes=hashes)
    assert sum(c['packets'] for c in meta.values())==352
    return results,meta

def ledger(rows):
    # Full wording frequencies and a histogram of repetitions within each
    # parent + ordered action sequence. Do not discard singletons.
    freq=Counter(x.masked for x in rows)
    family=Counter((x.family,x.masked) for x in rows)
    repeated=defaultdict(list)
    for (key,pattern),n in family.items():
        if n>1:
            repeated[key].append([pattern,n])
    return dict(summary=stats(rows),masked=dict(sorted(freq.items(),key=lambda q:(-q[1],q[0]))),
                withinHistogram=dict(sorted(Counter(family.values()).items())),
                withinRepeated=[[p,list(ops),patterns] for (p,ops),patterns in sorted(repeated.items())])

def examples(rows):
    # Most frequent wording by number of edit intents. Show at most two
    # distinct visitor messages from different origins for each.
    out=[]
    for n in (0,1,2,3):
        subset=[x for x in rows if x.edits==n]
        if not subset:
            continue
        form,hits=Counter(x.masked for x in subset).most_common(1)[0]
        chosen=[]
        for x in subset:
            if x.masked==form and all(z['origin']!=x.origin and z['raw']!=x.raw for z in chosen):
                chosen.append(dict(origin=x.origin,id=x.row,raw=x.raw,source=x.source))
            if len(chosen)==2:
                break
        out.append(dict(edits=n,pattern=form,count=hits,messages=chosen))
    return out

def describe(rows):
    return dict(summary=stats(rows),
                byRequestedEdits={i:stats([x for x in rows if x.edits==i]) for i in range(4)},
                byActions={i:stats([x for x in rows if len(x.actions)==i]) for i in range(1,4)},
                bySource={name:ledger([x for x in rows if x.source==name]) for name in sorted({x.source for x in rows})},
                examples=examples(rows))

def paired(old,dropped):
    scripts={}
    for x in old:
        if x.writer==GRAMMAR:
            scripts.setdefault(x.origin,x)
    a,b=[],[]
    for x in old+dropped:
        if x.writer==OPUS and x.origin in scripts:
            prior=scripts[x.origin]
            assert x.family==prior.family
            a.append(prior)
            b.append(x)
    assert len(b)==len({x.origin for x in b})
    return dict(grammar=stats(a),opus=stats(b),
                sameMessage=sum(norm(x.raw)==norm(y.raw) for x,y in zip(a,b)),
                sameForm=sum(x.masked==y.masked for x,y in zip(a,b)),
                byEdits={n:dict(grammar=stats([x for x in a if x.edits==n]),
                                opus=stats([x for x in b if x.edits==n])) for n in range(4)})

def reuse(a,b):
    surface={norm(x.raw) for x in b}
    patterns={x.masked for x in b}
    own={(x.family,x.masked) for x in b}
    return dict(rows=len(a),sameNormalized=sum(norm(x.raw) in surface for x in a),
                sameMasked=sum(x.masked in patterns for x in a),
                sameWithin=sum((x.family,x.masked) in own for x in a))

def fraction(a,b):
    return f'{a:,}/{b:,} ({100*a/b:.1f}%)' if b else 'n/a'

def edit_label(n):
    return f'{n} edit' if n==1 else f'{n} edits'

def table(page,heading,rows):
    page.extend(['| '+' | '.join(heading)+' |','|---|'+'---:|'*(len(heading)-1)])
    for row in rows:
        assert len(row)==len(heading)
        page.append('| '+' | '.join(f'{v:,}' if isinstance(v,int) else v for v in row)+' |')
    page.append('')

def measures(page,series):
    entries=[]
    for name,s in series:
        if not s['n']:
            continue
        entries.append([name,s['n'],s['normalized']['distinct'],s['masked']['distinct'],s['masked']['maximum'],
                        fraction(s['masked']['repeated'],s['n']),
                        fraction(s['within']['repeated'],s['multipleRows']),
                        fraction(s['equalPairs'],s['pairs'])])
    table(page,['Source','Messages','Unique full','Unique masked','Most common','Share wording globally',
                'Share within family','Equal pairs within family'],entries)

def report(data):
    before=data['admitted']
    paired_rows=data['paired']
    new=data['offered']
    campaigns=data['packets']
    cohorts=[('All admitted',before['all']),('Scripted',before[GRAMMAR]),('Opus admitted',before[OPUS]),
             ('Opus offered',new)]
    n=paired_rows['grammar']['n']
    page=['# Repeated wording in drawing requests','',
          'This is an offline comparison of training text. Each message counts once, including a request '
          'with several sentences. No model, executor or evaluation data enters the calculation.','',
          '## Same boards, same requested actions','',
          f'Both writers produced an accepted message for {n:,} identical board IDs. For each board, '
          'compare the first accepted scripted variant in receipt order with the Opus message. '
          'This comparison includes exact matches removed from the final training schedule. '
          f'The two writers gave the same normalized message on {fraction(paired_rows["sameMessage"],n)} boards '
          f'and the same masked wording on {fraction(paired_rows["sameForm"],n)}.','']
    measures(page,[('Scripted',paired_rows['grammar']),('Opus',paired_rows['opus'])])
    measures(page,[(f'{writer} · {edit_label(count)}',rows[key]) for count,rows in paired_rows['byEdits'].items()
                   for writer,key in [('Scripted','grammar'),('Opus','opus')]])
    page.extend(['## Earlier admitted messages and new offers','',
                 'The earlier rows reconstruct the archived [schedule](schedule.json) from '
                 'the replay receipts in `sop-llm-dataset/datasets/common/simulation/batches/lookup41/receipts`. '
                 'Rows, writers, parent counts, identities of retained boards and action counts agree with the manifests. '
                 f'In receipt order, {data["removed"]:,} accepted Opus messages duplicated an earlier scripted '
                 'message on the same board and were excluded before the fit. This gives Opus an advantage '
                 'in the admitted-only comparison. The new offers are counted before admission, execution or '
                 'deduplication.',''])
    measures(page,[(name,cohort['summary']) for name,cohort in cohorts])
    table(page,['Source','Families','At least two messages','Repeated wording in family','Rows after first globally',
                'Rows after first in family'],[
                    [name,s['families'],s['multiple'],s['affected'],s['masked']['extra'],s['within']['extra']]
                    for name,cohort in cohorts for s in [cohort['summary']]])
    page.extend(['### How the counts work','',
                 '- Full messages are case-folded with whitespace collapsed. Punctuation stays in this count. '
                 'The JSON also includes a lexical count before substitution, ignoring punctuation.',
                 '- Masking uses case-folded alphanumeric runs, with punctuation as separators. Scan left to right '
                 'and replace the longest exact sequence for an assigned target phrase or a whole board label '
                 'with `<ref>`. Replace assigned values with `<value>`. A reference wins a tie. For paired '
                 'controls also mask the topic’s recorded size, colour, background and shape. A sibling '
                 'inspection identifies the topic of an earlier remark.',
                 '- Family means the recorded parent ID plus the ordered requested actions. Board-specific '
                 'arguments, wording and IDs can vary. A row shares wording when at least one other row has '
                 'the same masked message. Count both copies. Within-family percentages omit singletons. '
                 'The pair column counts matching unordered pairs among all possible pairs in the same family.',
                 '- The edit counts include requested changes to objects or arrows. Inspect, select and remark '
                 'are separate from edits. An unresolved target still counts as an intended edit. The JSON '
                 'also breaks out the total number of actions including those three non-edits.','',
                 '### Requested edits in the entire collection',''])
    measures(page,[(f'{name} · {edit_label(n)}',s) for name,cohort in cohorts[1:]
                   for n,s in cohort['byRequestedEdits'].items()])
    page.extend(['### Five examples versus five distinct formulations','',
                 'For each parent and action sequence, five boards or messages can still repeat the same '
                 'wording. The last group pools the original Opus admissions with all new offers. '
                 'It measures potential coverage before checking whether the new messages can be used.',''])
    table(page,['Source','Families','Five or more messages','Five or more masked forms'],[
        [f'{name} · {edit_label(n)}',v['families'],v['fiveRows'],v['fiveForms']]
        for name,items in [('Scripted',before[GRAMMAR]['byRequestedEdits']),
                           ('Opus admitted',before[OPUS]['byRequestedEdits']),
                           ('Opus offered',new['byRequestedEdits']),
                           ('Opus pooled',data['potentialOpusByEdits'])]
        for n,v in items.items()])
    page.extend(['### Source archives',''])
    measures(page,[(f'{name} · {source}',group['summary']) for name,cohort in cohorts[1:]
                   for source,group in cohort['bySource'].items()])
    page.extend(['## Delivery of the new Opus offers',''])
    table(page,['Campaign','Receipts','Assigned','Messages','Unusable entries'],[
        [k,str(c['receipts'])+'/'+str(c['packets']),c['allocation']['n'],c['rows'],len(c['unusable'])]
        for k,c in campaigns.items()])
    missing={k:c['missingPackets'] for k,c in campaigns.items() if c['missingPackets']}
    if missing:
        page.extend(['Unresolved packets at capture time were `'+json.dumps(missing)+'`.',''])
    for k,c in campaigns.items():
        for i in c['emptyOutputs']:
            page.extend([f'The receipt `{k}/part-{i}.jsonl` contained no complete set of messages. '
                         'No partial draft entered these counts.',''])
    coverage=new['summary']
    page.extend([f'{coverage["completeSurface"]:,} of {coverage["n"]:,} offered messages contain every distinct '
                 'required reference and value token sequence under the masking rule. This check cannot verify '
                 'what the writer meant or what the syntax reader exposes. The JSON lists exceptions.',''])
    table(page,['New offers compared with','Messages','Same normalized text','Same masked wording',
                'Same masked wording in family'],[
                    [name,q['rows'],q['sameNormalized'],q['sameMasked'],q['sameWithin']]
                    for name,q in data['reuse'].items()])
    page.extend(['## Frequent wording examples','',
                 'For each source and edit count, take the most common masked wording, breaking ties by '
                 'archive order. Show up to two different messages from different board IDs.',''])
    for name,cohort in cohorts[1:]:
        page.extend(['### '+name,''])
        for q in cohort['examples']:
            page.extend([f"{edit_label(q['edits'])} · {q['count']:,} occurrences · `{q['pattern']}`",''])
            for example in q['messages']:
                page.extend(['> '+' '.join(example['raw'].split()),'>',
                             '> `'+example['source']+' / '+example['id']+'`',''])
    page.extend(['## What could flatter a writer','',
                 'Longer messages offer more ways to change a word. A unique ending can hide repeated clauses. '
                 'A short direction can be the clearest way to ask for an edit. Masking collapses names and '
                 'descriptions even where they express different concepts, and a board label may coincide with '
                 'ordinary prose. An omitted or rephrased slot can make an offer appear novel. Family sizes '
                 'and action mixtures differ. Even the matched comparison uses the first scripted formulation '
                 'that passed, so it does not represent every possible writer setting. No accuracy or dialogue '
                 'quality follows from these counts.','',
                 '## Reproduction','',
                 'Run `python3 -B tools/simulation/lookup41/repetition45.py` from wireVM-webmeet with the '
                 'sibling sop-llm-dataset checkout. The [frequency ledgers](repetition45.json) keep '
                 '`bySource` counts by spelling and repeated family, packet and input hashes and cohort totals. '
                 'The earlier inputs are in `datasets/common/simulation/batches/lookup41`. The new receipt '
                 'directories are under `datasets/common/simulation/batches/backward31/subscription`.'])
    return '\n'.join(page)+'\n'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview',action='store_true',help='Allow unfinished packets and print only.')
    opts=parser.parse_args()
    old,dropped,proof=original()
    assert all(x.writer==OPUS for x in dropped)
    new,packets=delivered(opts.preview)
    groups={key:[x for x in old if x.writer==key] for key in (GRAMMAR,OPUS)}
    data=dict(previous=proof,packets=packets,removed=len(dropped),paired=paired(old,dropped),
              admitted={name:describe(v) for name,v in groups.items()},offered=describe(new),
              reuse={name:reuse(new,v) for name,v in {'all':old,**groups}.items()},
              incomplete=[dict(id=x.row,say=x.raw,source=x.source) for x in new if not x.all_slots])
    data['admitted']['all']=dict(summary=stats(old))
    data['potentialOpusByEdits']={n:stats([x for x in groups[OPUS]+new if x.edits==n]) for n in range(4)}
    page=report(data)
    if not opts.preview:
        for suffix,content in [('md',page.encode()),('json',(json.dumps(data,ensure_ascii=False,indent=1)+'\n').encode())]:
            path=OUT/('repetition45.'+suffix)
            if path.exists():
                assert path.read_bytes()==content
            else:
                with path.open('xb') as f:
                    f.write(content)
    print(page)

if __name__=='__main__':
    main()
