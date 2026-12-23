"""Joint, full-menu continuation. One pass over each named pack per epoch. Run via pworker."""
import sys, json, time, importlib.util
from pathlib import Path
from collections import Counter
import torch
import numpy as np
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('web',here.parent/'web31/continue.py')
f=importlib.util.module_from_spec(spec)
spec.loader.exec_module(f)
base=f.ROOT/'runs'
output=base/'mass38'
seed=731
drawing_studies=json.loads((Path(__file__).resolve().parents[1]/"mass38/drawing-studies.json").read_bytes())
comparisons=('base77','reading77','order74','segments81','intents85','opening86','blend86',*drawing_studies)
cumulative=('trunk59','align66','compose71',*comparisons)
common=['exchanges-v1','stories35/scene','mass38/balanced34','mass38/drawPlans38','mass38/factsPlans38','conversationPlans38/knowledge']
more=['conversationPlans38/'+n for n in ('observeFast','infer','flows','supplement')]
control_stage={prefix+suffix:baseline for prefix in ('arrow','name') for suffix,baseline in
               [('base','querybase'),('query','query'),('s','pairs')]}
def matched_family(stage):
    return 'name' if stage.startswith('name') else 'arrow'

def replacements(stage):
    prefix='mass38/'+matched_family(stage)+'39-'
    return {'mass38/find39':prefix+'balanced','mass38/freshSearch39':prefix+'fresh'}


def matched_sources(mode,stage):
    control=control_stage[stage]
    path=output/f'{mode}-mass38-{control}-{seed}'
    meta=f.read(path.with_suffix('.json'))
    assert meta['sha256']==f.digest(path.with_suffix('.zip'))
    ledger=f.read(f.ROOT/'tests/lineage/simulation/find39'/(matched_family(stage)+'-replay.json'))
    assert ledger['menu']==meta['params']['menu']
    sources=[]
    for key,prior in meta['coverage'].items():
        target=replacements(stage).get(key,key)
        data=f.read(base/target/'input4.json')
        if key==target:
            assert data['trace']==prior['trace']
        else:
            records=ledger['sources'][target.split('-')[-1]]
            assert prior['data']==records['sha'] and data['accepted']==records['output']
        sources.append(target)
    return sources,meta

def directional_bonus(sets,menu):
    # Equal mass for the two poles of each profile score slot, leaving
    # neutral, operation, axis, source, and every non-profile label unchanged.
    catalog=f.read(f.ROOT/'tests/lineage/simulation/product38/menu.json')
    constants={q['id']:i for i,q in enumerate(catalog['constants'])}
    bonuses=[np.zeros(len(b.gold),dtype=np.float32) for b,_ in sets]
    report={}
    for op in ['tool.profile-infer','tool.profile-observe']:
        code=menu['ops'].index(op)
        assert menu['slots'][code][1]=='score'
        counts=Counter()
        offset=[constants['score.'+str(k)] for k in range(1,6)]
        for batch,_ in sets:
            scores=batch.gold[batch.gold[:,2]==code,4]
            assert set(scores)<=set(offset)
            counts.update(map(int,scores))
        labels=[counts[v] for v in offset]
        low,high=sum(labels[:2]),sum(labels[3:])
        weights=[(low+high)/(2*low)]*2+[1.]+[(low+high)/(2*high)]*2
        report[op]=dict(labels=labels,scoreWeights=weights)
        for idx,(batch,_) in enumerate(sets):
            for v,weight in zip(offset,weights):
                bonuses[idx][(batch.gold[:,2]==code)&(batch.gold[:,4]==v)]=weight-1.
    return bonuses,report

def main(mode,stage,extra):
    # Use exactly the archived joint schedule, RNG and parent in the paired fit.
    run=stage
    modifier=extension_adapter=agreement=outcomes=None
    paired_prefix=run=='prefix73'
    use_prefix=paired_prefix or run in comparisons
    if run in comparisons:assert mode=='wireVSS' and not extra
    if paired_prefix:
        assert mode=='wireVSS' and not extra
        stage='compose71'
        control=f.ROOT/'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-plain72-731.zip'
        paired_meta=f.read(control.with_suffix('.json'))
        assert f.digest(control)==paired_meta['sha256']
    assert mode in ('toolVSS','wireVSS') and stage in ('initial','joint','find','querybase','query','pilot','pairs','lookup','authored','balanced45','mixed51','named51','relabel54',*cumulative,*control_stage)
    torch.set_num_threads(2)
    torch.manual_seed(seed)
    context='copied' if mode=='wireVSS' else 'sum'
    parent=f.ROOT/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-input4-{context}.zip'
    first=stage in ('initial','querybase','arrowbase','namebase')
    if not first:
        prior={'joint':'initial','find':'initial','query':'querybase','pilot':'joint','pairs':'query',
               'arrowquery':'arrowbase','arrows':'arrowquery','namequery':'namebase','names':'namequery','lookup':'names','authored':'names','balanced45':'names','mixed51':'lookup','named51':'lookup','relabel54':'lookup','trunk59':'relabel54','align66':'trunk59','compose71':'align66',**dict.fromkeys(comparisons,'trunk59'),'blend86':'order74'}[stage]
        if stage in drawing_studies:
            prior=f.read(f.ROOT/'tests/lineage/simulation'/stage/'schedule.json')['parent']
            assert prior in ('order74','blend86')
        parent=output/f'{mode}-mass38-{prior}-731.zip'
    assert f.digest(parent)==f.read(parent.with_suffix('.json'))['sha256']
    info,state=f.unpack(parent)
    if stage in ('align66','compose71',*comparisons):
        # The score parameters are calibrated after the joint fit. Reuse
        # every other tensor directly from the verified combined parent.
        assert info['simulation']['profileTraining']=='profile43'
        assert info['inputProjection']=='pointer' and info['simulation']['nominalSpans']
        assert all(k in state for k in ('gain.weight','current.weight'))
        state={k:v for k,v in state.items() if k not in ('gain.weight','current.weight')}
    dest=output/f'{mode}-mass38-{run}-{seed}.zip'
    if stage in cumulative and not paired_prefix:
        dest=base/stage/(dest.stem+'-joint.zip')
    dest.parent.mkdir(parents=True,exist_ok=True)
    assert not dest.exists()
    sources=common+([] if first else more)+extra
    scale_by_source={}
    paired=stage in ('mixed51','named51')
    if paired:
        assert not extra
        audit=f.ROOT/'tests/lineage/simulation/reference51'
        specs=f.read(audit/(stage+'.json'))
        assert specs['parent']=='lookup' and specs['stage']==stage
        sources=list(specs['sources'])
        for key in sources:
            assert f.digest(base/key/'input4.jsonl')==specs['sources'][key]['trace']
    elif stage in ('relabel54',*cumulative):
        assert not extra
        audit=f.ROOT/'tests/lineage/simulation'/stage
        specs=f.read(audit/'schedule.json')
        assert specs['parent']==prior and specs['stage']==stage
        if stage in comparisons:
            inventory=f.read(audit/'inventory.json')
            assert inventory['schedule']==f.digest(audit/'schedule.json')
            assert inventory['menu']==f.digest(audit.parent/'product38/menu.json')
        if stage in drawing_studies:
            setup=drawing_studies[stage]
            assert specs['control']==f.digest(audit.parent/setup['control']/'schedule.json')
            if setup['kind']=='outcomes':
                from outcomes118.adapter import Training,install
                outcomes=Training(audit,specs,info,f.digest(parent))
            if setup['kind']=='agreement':
                from match110.adapter import Training,metadata
                agreement=Training(audit,specs,info,state,f.digest(parent))
                info,state=agreement.info,agreement.state
            if setup['kind']=='modifier':
                from modifiers104.binding import prepare
                modifier,changes,info,state=prepare(audit,specs,info,state,f.digest(parent))
            if setup['kind'] in ('quantity','relation'):
                if setup['kind']=='quantity':
                    from quantity100.adapter import Training,menu_digest,overlay_digest
                else:
                    from relation107.adapter import Training,menu_digest,overlay_digest
                extension_adapter=Training()
                packed=specs[setup['kind']]
                assert packed['menu']==menu_digest and packed['overlay']==overlay_digest
                info,state=extension_adapter.parent(info,state,f.digest(parent))
            if setup['kind'] in ('contrast','position','history','quantity','relation'):
                assert specs[setup['kind']]['selection']==f.digest(audit/'packs.json')
        if stage in cumulative:
            assert f.digest(parent)==specs['parents'][mode]
            assert specs['prior']==f.digest(audit.parent/prior/'schedule.json')
        sources=list(specs['sources'])
        for key,entry in specs['sources'].items():
            assert f.digest(base/key/'input4.jsonl')==entry['trace']
            if 'weights' in entry:
                path=audit.parent/'lookup41/balanced45'/(Path(key).name+'.f32')
                if 'weightFile' in entry:
                    path=(audit.parent if stage in ('align66','compose71',*comparisons) else audit)/entry['weightFile']
                assert f.digest(path)==entry['weights']
                scale_by_source[key]=np.fromfile(path,dtype='<f4')
                assert len(scale_by_source[key])==entry['rows']
    elif stage=='balanced45':
        assert not extra
        audit=f.ROOT/'tests/lineage/simulation/lookup41/balanced45'
        specs=f.read(audit/'schedule.json')
        sources=list(specs['sources'])
        prior=f.read(output/f'{mode}-mass38-lookup-731.json')
        assert f.digest(parent)==prior['params']['source']
        assert set(prior['coverage']) <= set(sources)
        for name,entry in specs['sources'].items():
            cfg=f.read(base/name/'input4.json')
            assert cfg['trace']==entry['trace']
            if name in prior['coverage']:assert entry['trace']==prior['coverage'][name]['trace']
            if 'weights' in entry:
                path=audit/(Path(name).name+'.f32')
                assert f.digest(path)==entry['weights']
                scale_by_source[name]=np.fromfile(path,dtype='<f4')
                assert len(scale_by_source[name])==entry['rows']
        assert sum(map(len,scale_by_source.values()))==sum(specs['authors'].values())
    elif stage=='authored':
        assert not extra
        expected=f.read(f.ROOT/'tests/lineage/simulation/lookup41/authored.json')
        prior=f.read(parent.with_suffix('.json'))
        sources=list(prior['coverage'])+['interrupted39','mass38/lookup41-authored']
        assert set(sources)==set(expected['sources'])
        assert expected['added']==9360
        for key in sources:
            cfg=f.read(base/key/'input4.json')
            assert cfg['trace']==expected['sources'][key]['trace']
            if key in prior['coverage']:assert cfg['trace']==prior['coverage'][key]['trace']
    elif stage=='lookup':
        assert not extra
        prior=f.read(parent.with_suffix('.json'))
        sources=list(prior['coverage'])+['interrupted39']
        for part in ['plans-0-1-opus','compound-0-1-opus','relative-0-1-opus','controls-0','neighbours-0-1-2-3-4']:
            report=f.read(f.ROOT/'tests/lineage/simulation/lookup41'/('lookup41-'+part+'.json'))
            assert not report['excludedParents'] and report['rows']==sum(report['shards'].values())
            for key,rows in report['shards'].items():
                assert f.read(output/key/'input4.json')['rows']==rows
                sources.append('mass38/'+key)
        for key,entry in prior['coverage'].items():
            assert f.read(base/key/'input4.json')['trace']==entry['trace']
    if stage in control_stage:
        assert not extra
        sources,control=matched_sources(mode,stage)
        if first:assert f.digest(parent)==control['params']['source']
    if stage in ('find','querybase','query','pairs'):
        sources[sources.index('mass38/balanced34')]='mass38/find39'
    assert len(sources)==len(set(sources))
    if stage=='pairs':
        assert 'mass38/pairs39-first' not in sources
        assert 'mass38/fresh39' not in sources and 'mass38/freshSearch39' in sources
        shard_names=f.read(output/'pairs39-sources.json')['shards']
        assert all('mass38/'+k in sources for k in shard_names)
    passes=1 if first or stage=='pilot' else 3
    rng=np.random.default_rng(seed)
    sets=[];coverage={};counts=Counter()
    extended=None
    source_field='targetSource' if stage=='targets94' else 'endpointSource'
    if stage in ('endpoints91','targets94'):
        if stage=='targets94':
            from targets94.contract import scheduled
        else:
            from endpoints91.contract import scheduled
        base_menu,extended=scheduled(stage,info,specs,inventory)
        assert info['dataset']==base_menu['dataset']
    for name in sources:
        pack_path=base/name/'input4'
        origin=info
        if extended is not None:
            # Only the declared reference domains and current-source mask differ.
            # Each physical pack keeps its own exact manifest and vocabulary.
            expected=extended if source_field in specs['sources'][name] else base_menu
            origin={**info,'dataset':expected['dataset']}
        if extension_adapter and name in extension_adapter.original:
            b,m,mask=extension_adapter.data(name,origin,f.Batches)
        else:
            b,m,mask=f.data(pack_path,origin)
            if extension_adapter:extension_adapter.check_new(m)
        if agreement:
            agreement.add(name,b)
        if outcomes:
            outcomes.add(name,b)
        if extended is not None:assert m['menu']==expected
        if stage in control_stage:
            original=next((k for k,v in replacements(stage).items() if v==name),name)
            assert len(b.actions)==control['coverage'][original]['rows']
        menu=extended if extended is not None else m['menu']
        assert m['menu']['dataset']==origin['dataset']
        if name=='exchanges-v1':assert len(b.actions)==9822
        if mask is None:mask=np.ones(len(b.gold),np.float32)
        assert len(mask)==len(b.gold)
        ops=Counter((menu['ops'][i] or 'STOP') for i in b.gold[mask>0,2])
        counts.update(ops)
        coverage[name]=dict(rows=len(b.actions),decisions=len(mask),masked=int((mask==0).sum()),trace=m['trace'],data=m.get('accepted'),operations=ops)
        sets.append((b,mask))
        print(name,len(b.actions),len(mask),int((mask==0).sum()),flush=True)
    if stage in ('lookup','authored','balanced45','mixed51','named51','relabel54',*cumulative):
        bonuses,balance=directional_bonus(sets,menu)
        print('Profile score balance',balance,flush=True)
    if stage in ('relabel54',*cumulative):
        assert sum(v['rows'] for v in coverage.values())==specs['rows']
        assert counts==Counter(specs['operations'])
    if stage in ('balanced45','relabel54',*cumulative):
        # Assign the same total mass to each plan and then share it across
        # available writers and distinct wording. No rows are discarded.
        scales={i:np.repeat(scale_by_source[key],batch.actions) for i,(key,(batch,_)) in
                enumerate(zip(sources,sets,strict=True)) if key in scale_by_source}
        for i in scales:
            if np.any(bonuses[i]):
                assert stage in ('order74','segments81','intents85','opening86','blend86',*drawing_studies)
                family='segments81' if stage in ('segments81','intents85') else 'order74'
                original=specs['sources'][sources[i]].get(source_field,sources[i])
                assert original.startswith('mass38/'+family+'-A-')
                bonuses[i]*=scales[i]
        expected=specs if stage=='balanced45' else f.read(audit.parent/'lookup41/balanced45/schedule.json')
        assert abs(sum(float(x.sum(dtype=np.float64)) for x in scales.values())-specs.get('weightedDecisions',expected['decisions']))<1
    else:scales={}
    grouping={}
    if extension_adapter:
        # Hold grouping constant even when a relation contract contracts a
        # sequence of calls and introduces extra source-backed addresses.
        matched=sources if stage=='relation107' else extension_adapter.original
        grouping={key:extension_adapter.lengths(key) for key in matched}
    if stage in ('reading77','segments81','intents85','opening86','endpoints91','targets94','long102','repair112','graphs112','agree116','orientation119'):
        for key,r in specs['refreshed'].items():
            with np.load(base/r['original']/'input4.npz') as old:
                grouping[key]=old['lens']
    if stage=='align66':
        for key,r in specs['sources'].items():
            if 'original' in r:
                assert f.digest(base/key/'input4.npz')==r['packed']
                with np.load(base/r['original']/'input4.npz') as old:
                    grouping[key]=old['lens']
    model=f.MODELS[mode]({**menu,'context':info['context']},info['roles'])
    inherited_prefix=info.get('argumentContext')=='prefix'
    assert inherited_prefix==(stage in ('blend86',*drawing_studies))
    if inherited_prefix:
        with torch.random.fork_rng(devices=[]):
            model.enable_argument_context(prefix=True)
        extra_keys={'previous.weight','earlier.0.weight','earlier.1.weight'}
        assert extra_keys<=state.keys() and all(torch.count_nonzero(state[k]) for k in extra_keys)
    model.load_state_dict(state,strict=True)
    if inherited_prefix:
        assert all(torch.equal(state[k],model.state_dict()[k]) for k in extra_keys)
        assert info['simulation']['reader']==specs['reader']
        assert info['simulation']['inputCondition']=='input4' and info['simulation']['sourceOrder']
        print('Inherited causal prefix',f.digest(parent),flush=True)
    if paired_prefix:
        assert coverage==paired_meta['coverage']
        assert f.digest(parent)==paired_meta['params']['source']
    if use_prefix and not inherited_prefix:
        with torch.random.fork_rng(devices=[]):
            model.enable_argument_context(prefix=True)
        extra_keys=set(model.state_dict())-state.keys()
        assert extra_keys=={'previous.weight','earlier.0.weight','earlier.1.weight'}
        assert all(not torch.count_nonzero(model.state_dict()[k]) for k in extra_keys)
        print('Causal prefix',paired_meta['sha256'] if paired_prefix else stage,flush=True)
    if stage=='intents85':
        from intents85.batches import load
        intent_table,intent_targets=load(audit,specs,sources,sets)
        model.enable_intents(intent_table)
        print('Intent labels',specs['intentLabels']['labels'],len(intent_table['forms']),flush=True)
    if outcomes:
        install(model,outcomes.description)
        assert not torch.count_nonzero(model.outcomes.weight)
    model=model.cuda()
    if stage!='lexical104':
        for part in (model.words,model.lexical):part.requires_grad_(False)
    trainable=[p for p in model.parameters() if p.requires_grad]
    suffix=None
    if stage=='suffix105':
        from modifiers104.suffix import Suffix
        suffix=Suffix(model.op)
        trainable.extend(suffix.parameters())
    opt=torch.optim.AdamW(trainable,lr=.00015)
    log=[];start=time.monotonic();schedule=[]
    for epoch in range(passes):
        plan=[]
        for k,(b,mask) in enumerate(sets):
            ids=rng.permutation(len(b.actions))
            lengths=grouping.get(sources[k],b.lens)
            if paired and sources[k].startswith('mass38/named51-'):
                # Keep example grouping identical even when extra actions add wires.
                with np.load(base/sources[k].replace('named51-','mixed51-')/'input4.npz') as z:
                    lengths=z['lens']
                assert len(lengths)==len(b.lens)
            ids=ids[np.argsort(lengths[ids]//48,kind='stable')]
            for j in range(0,len(ids),24):
                plan.append((k,ids[j:j+24]))
        rng.shuffle(plan)
        schedule.append(f.sha([(k,ids.tolist()) for k,ids in plan]))
        if modifier:
            assert schedule[-1]==modifier['epochs'][epoch]
        if agreement:
            assert schedule[-1]==specs['agreement']['epochs'][epoch]
        if outcomes:
            assert schedule[-1]==specs['outcomes']['epochs'][epoch]
        if stage=='relation107':
            reference=f.read(output/'wireVSS-mass38-paths100-731.json')
            assert schedule[-1]==reference['params']['joint']['schedule'][epoch]
        if stage in ('repair112','graphs112','orientation119'):
            assert schedule[-1]==specs['history']['epochs'][epoch]
        if stage=='long102':
            matched=f.read(output/'wireVSS-mass38-pairs96-731.json')
            assert schedule[-1]==matched['params']['joint']['schedule'][epoch]
        if paired_prefix:assert schedule[-1]==paired_meta['params']['schedule'][epoch]
        if stage in ('base77','reading77'):
            ref=f.read(output/'wireVSS-mass38-prefix73-731.json')
            assert schedule[-1]==ref['params']['schedule'][epoch]
        if stage in ('segments81','intents85','opening86'):
            control=f.read(output/'wireVSS-mass38-order74-731.json')
            assert schedule[-1]==control['params']['joint']['schedule'][epoch]
        if stage in ('endpoints91','targets94'):
            control=f.read(output/'wireVSS-mass38-blend86-731.json')
            assert schedule[-1]==control['params']['joint']['schedule'][epoch]
        if stage=='align66':
            assert schedule[-1]==specs['batches'][epoch]
        n=0;total=0.
        model.train()
        for step,(k,ids) in enumerate(plan):
            b,mask=sets[k]
            batch=b.batch(ids)
            a,j=np.where(np.arange(max(b.actions[ids]))<b.actions[ids,None])
            if agreement:
                batch=agreement.attach(sources[k],ids,a,batch)
            which=b.before[ids[a]]+j
            if outcomes:
                batch=outcomes.attach(sources[k],which,batch)
            count=len(which)
            assert count==len(batch[-1])
            opmask=torch.as_tensor(mask[which],device='cuda',dtype=torch.float32)
            opt.zero_grad(set_to_none=True)
            with torch.autocast('cuda',dtype=torch.bfloat16):
                bonus=None
                if stage in ('lookup','authored','balanced45','mixed51','named51','relabel54',*cumulative):
                    bonus=torch.zeros((count,batch[-1].shape[1]-3),device='cuda')
                    bonus[:,1]=torch.as_tensor(bonuses[k][which],device='cuda')
                mass=(torch.as_tensor(scales[k][which],device='cuda',dtype=torch.float32)
                      if k in scales else torch.ones(count,device='cuda'))
                forms=None
                if stage=='intents85':
                    forms=torch.as_tensor(intent_targets[k][which],device='cuda',dtype=torch.long)
                value=f.loss(model,batch,mass,operation_mask=opmask,argument_bonus=bonus,forms=forms,suffix=suffix)
            assert torch.isfinite(value)
            value.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            if suffix is not None:
                torch.nn.utils.clip_grad_norm_(suffix.parameters(),1.,error_if_nonfinite=True)
            opt.step()
            total+=float(value.detach())*count
            n+=count
            if step%150==0:print(epoch,step,len(plan),round(total/n,4),round(time.monotonic()-start,1),flush=True)
        assert n==sum(t['decisions'] for t in coverage.values())
        log.append(dict(epoch=epoch+1,decisions=n,loss=total/n,seconds=time.monotonic()-start))
        print(log[-1],flush=True)
    params=dict(source=f.digest(parent),menu=menu['dataset'],arm='frozen',context=info['context'],corpus='mass38-'+stage,
                seed=seed,schedule=schedule,inputCondition='input4',passes=passes,lr=.00015,steps=len(plan))
    if stage in ('lookup','authored','balanced45','mixed51','named51','relabel54',*cumulative):
        params.update(acknowledgement=True,profileBalance=balance,projection='linked-nominals-v1')
    if stage in cumulative:params.update(nominalSpans=True)
    if stage=='balanced45':
        params.update(planBalance=f.digest(audit/'schedule.json'),added=specs['new'])
    if stage in ('relabel54',*cumulative):
        params.update(relabel=f.digest(audit/'schedule.json'))
    if paired:
        assert sorted(specs['missing'])==sorted(op for op in menu['ops'][1:] if not counts[op])
        params.update(pairedSchedule=f.digest(audit/(stage+'.json')))
    if stage in control_stage:
        for k in ('seed','passes','lr','steps','context','inputCondition'):
            assert params[k]==control['params'][k]
        params['matchedControl']=control['sha256']
    extension={}
    if stage in comparisons:
        extension['argumentContext']='prefix'
        params.update(argumentContext='prefix',partialResults=True,discussionFocus=True,
                      sourceOrder=stage!='base77',reader=specs['reader'])
    if stage in ('segments81','intents85'):params.update(segmentValues=True)
    if stage in ('blend86',*drawing_studies):params.update(composeKnowledge=True,inheritedPrefix=True)
    if stage=='endpoints91':params.update(endpointHints=True,endpointMenu=specs['endpointMenu'])
    if stage=='targets94':params.update(targetHints=True,targetMenu=specs['targetMenu'])
    if modifier:
        params.update(changes)
        if stage=='lexical104':
            for k in changes['lexicalUpdates']:
                assert not torch.equal(state[k].cpu(),model.state_dict()[k].cpu()),k
    if extension_adapter:
        params[setup['kind']+'Menu']=menu_digest
        params[setup['kind']+'Overlay']=overlay_digest
    if agreement:
        params.update(agreement=metadata(agreement.doc))
    if outcomes:
        assert torch.count_nonzero(model.outcomes.weight)
        params.update(outcomes=outcomes.description)
    if stage=='units91':params.update(unitCases=specs['units']['manifest'])
    if stage=='intents85':
        extension['intentTable']=intent_table
        params.update(intentTable=specs['intentLabels']['menu'],intentLabels=specs['intentLabels']['labels'])
    if paired_prefix:
        assert params==paired_meta['params']
        extension['argumentContext']='prefix'
        params.update(matchedControl=paired_meta['sha256'],argumentContext='prefix',corpus='mass38-'+run)
    f.pack_weights(dest,{k:v.cpu() for k,v in model.state_dict().items()},
        dict(mode=mode,dataset=menu['dataset'],variant='twice',roles=info['roles'],context=info['context'],simulation=params,**extension))
    check,after=f.unpack(dest)
    assert check['simulation']==params and set(model.state_dict())==set(after)
    if use_prefix:
        assert check['argumentContext']=='prefix' and all(torch.count_nonzero(after[k]) for k in extra_keys)
    else:assert set(state)==set(after)
    assert all(torch.isfinite(x).all() for x in after.values())
    report=dict(name=dest.stem,mode=mode,params=params,coverage=coverage,ops=counts,
                missing=[op for op in menu['ops'][1:] if not counts[op]],log=log,sha256=f.digest(dest))
    with dest.with_suffix('.json').open('x') as fp:json.dump(report,fp,indent=2);fp.write('\n')
    print(dest.name,report['sha256'],report['missing'])
if __name__=='__main__':main(sys.argv[1],sys.argv[2],sys.argv[3:])
