// Shared local model lifecycle, SOP encoding, graph propagation and argument scoring.
// Each architecture supplies its own state update for a sequence of wires.
import {wireKeys} from './wires.mjs'
import {holes} from './holes.mjs'
import {allowedPointer,argumentWidth} from '../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {buildWorkingMemory,getCachedWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'
import {encodeCircuit,constantFeatures,bundle,atomBytes} from './encoder.mjs'
import {unpack} from './archive.mjs'
import {messages,marks,apart,byDependency} from './propagation.mjs'
import {intentDecoder} from './intents.mjs'
import {sourceLayer} from './source-features.mjs'
import {space} from './space.mjs'
import {argumentProjection,inputRoles,valueRoles,orderedPositions} from './binding.mjs'
import {vector,add,addScaled,join,dot,tensorsFor} from './tensors.mjs'

// An appended call can affect earlier wires through inverse edges. The
// original embeddings are immutable for this transaction. Reuse only the
// causal prefix whose final graph updates are exactly equal across decisions.
function unchangedPrefix(previous,current,base,count,order){
  if(!previous)return 0
  for(let n=0;n<count;n++){
    const i=base+(order?order[n]:n),a=previous.get(i),b=current.get(i)
    if(a===b)continue
    if(!a||!b||a.length!==b.length)return n
    for(let j=0;j<a.length;j++)if(!Object.is(a[j],b[j]))return n
  }
  return count
}

const peak=x=>{let j=0;for(let i=1;i<x.length;i++)if(x[i]>x[j])j=i;return j}

// `writer` is another way out: it turns the state and the keys of a decision into the tool and the wires of its arguments.
// `reader` is another way in: of the wires of a message it says which the policy is not shown, and what is added to the others.
export function localStrategy(mode,architecture,writer,reader){
  return async function createStrategy({runtime,item,load,trace,alpha=0,reusePrefix,profileCost,shared,config:explicitConfig}){
    const config=explicitConfig??runtime.lib?.config??runtime.host
    const [zip,wasm]=await Promise.all([load(item.name+'.zip'),load('kernels.wasm')])
    const files=await unpack(zip)
    const info=files.get('manifest.json')
    if(item.mode!==mode||info.mode!==mode)throw Error('Unexpected model for '+mode)
    if(info.variant!==item.variant||item.variant&&!info.roles?.length)throw Error('Incorrect linked archive')
    let saidFiles=shared?.saidFiles??shared
    if(!files.has('said')&&info.said?.shared){
      if(!saidFiles&&info.said.from)saidFiles=await unpack(await load(info.said.from))
      if(!saidFiles?.has('said'))throw Error('Missing shared word table '+String(info.said.from??''))
      if(info.said.sha256){
        const hash=await crypto.subtle.digest('SHA-256',saidFiles.get('said'))
        const hex=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
        if(hex!==info.said.sha256)throw Error('Shared word table digest mismatch')
      }
    }
    const cache=reusePrefix??(info.keyCache==='exact-prefix')
    if(info.said?.inferredSummary===true&&runtime?.host&&!runtime.host.talk){
      if(runtime.host.groundedContext!==false)runtime.host.groundedContext=true
      if(runtime.host.inferredSummary!==false)runtime.host.inferredSummary=true
    }
    const model=await network(files,wasm,config,architecture,{trace,alpha,reusePrefix:cache,profileCost,writer,reader,shared:saidFiles})
    model.run=async(runtime,state,reading)=>{
      if(runtime?.host?.groundedContext===true&&!runtime.workingMemory&&!runtime.grounded&&!getCachedWorkingMemory(state,reading)){
        await buildWorkingMemory(runtime,state,reading)
      }
      return request(runtime,state,reading).predict(model)
    }
    if(info.interview){
      const {extend}=await import('../profiling/interview.mjs')
      extend(model,info.interview)
    }
    return {runtime,model}
  }
}

async function network(files,wasm,config,architecture,{trace,alpha,reusePrefix,profileCost,writer,reader,shared}){
  const body=files.get('weights')
  const {mode,tensors,dataset,variant='control',roles=[]}=files.get('manifest.json')
  // Marks on keys: the calls and results of a request send nothing back into the sequence; what they point at is
  // marked on its key. The wires before a new call then stay as they were computed, and a step computes only
  // its new positions.
  const marked=files.get('manifest.json').marks
  if(marked!==undefined&&marked!=='keys')throw Error('Unknown marks contract')
  // links: 'apart' adds the wires one, two and three links away each with weights of their own. order: 'links' reads a wire after every wire it names.
  const {links:reach,order:reading}=files.get('manifest.json')
  if(reach!==undefined&&reach!=='apart'||reading!==undefined&&reading!=='links'||marked&&(reach||reading))throw Error('Unknown reading of the links')
  if((reach==='apart')!==!!tensors['further.0.weight'])throw Error('Mismatched weights of the links')
  const stride=argumentWidth(config)
  if(writer?(tensors['write.weight']??tensors['write.2.weight'])?.shape[0]!==config.dim||tensors['op.weight']||tensors['role.weight']:
     tensors['role.weight']?.shape[0]!==stride*config.ops.length||
     tensors['op.weight']?.shape[0]!==config.ops.length)throw Error('Action dimensions disagree with contracts')
  if((mode==='wireVSS'||tensors['pos.weight'])&&tensors['pos.weight']?.shape[0]!==config.positions)throw Error('Mismatched position table')
  if(files.has('order.json'))throw Error('External score adjustments are not supported')
  if(dataset!==config.dataset)throw Error('Incompatible editor catalog')
  const math=await tensorsFor(wasm,tensors,body)
  const {width,wordWidth,mat,row,norm,ff}=math
  const metadata=files.get('manifest.json')
  const chooseIntent=intentDecoder(metadata.intentTable,config,tensors,math)
  const worldInput=metadata.worldOperationInput!==undefined||tensors['worldOps.weight']!==undefined
    ?(await import('./world-operations.mjs')).worldOperations(
      metadata,config.public.length,config.classes.length,config.ops.length,row):null
  const {context,argumentContext,inputProjection}=files.get('manifest.json')
  if(argumentContext!==undefined&&argumentContext!=='previous'&&argumentContext!=='constant'&&argumentContext!=='prefix')throw Error('Unknown argument context')
  if(!!argumentContext!==!!tensors['previous.weight'])throw Error('Missing argument context contract')
  if(argumentContext&&tensors['previous.weight'].shape.join(',')!==[width,width].join(','))
    throw Error('Wrong argument context dimensions')
  const prefixContext=argumentContext==='prefix'
  const earlier=Object.keys(tensors).filter(k=>k.startsWith('earlier.'))
  if(earlier.length!==(prefixContext?stride-2:0)||earlier.some((_,i)=>
    tensors['earlier.'+i+'.weight']?.shape.join(',')!==[width,width].join(',')))
    throw Error('Inconsistent argument prefix')
  // A role only sees keys from this decision that have already been selected.
  function argumentRole(role,selected,keys){
    if(!argumentContext||!selected.length)return role
    const last=selected.length-1
    const source=argumentContext==='constant'?vector(width).fill(1):keys[selected[last]]
    const conditioned=add(role.slice(),mat('previous',source))
    if(prefixContext)for(let offset=1;offset<=last;offset++)
      add(conditioned,mat('earlier.'+(offset-1),keys[selected[last-offset]]))
    return conditioned
  }
  if(inputProjection!==undefined&&inputProjection!=='values'&&inputProjection!=='pointer')
    throw Error('Unknown input projection')
  if(!!inputProjection!==!!tensors['current.weight']||
     inputProjection&&tensors['current.weight'].shape.join(',')!==[config.bins,width].join(','))
    throw Error('Inconsistent input projection')
  const gain=tensors['gain.weight']
  if(gain&&(inputProjection!=='pointer'||gain.shape.length!==1||gain.shape[0]!==stride*config.ops.length))
    throw Error('Incorrect current input gain shape')
  const gains=gain&&new Float32Array(body,gain.offset,gain.shape[0])
  if(gains&&!gains.every(Number.isFinite))throw Error('Invalid current input gain')
  const outputAddresses=files.get('manifest.json').simulation?.outputAddresses
  if(outputAddresses&&outputAddresses!=='ordinal-v1')throw Error('Unknown address contract')
  const addressKeys=[]
  function ordinalKey(i){
    if(!addressKeys[i]){
      const code=atomBytes(i+1,width)
      const values=Float32Array.from({length:width},(_,j)=>((code[j>>3]>>>(j&7))&1)*2-1)
      addressKeys[i]=mat('keys',values)
    }
    return addressKeys[i]
  }
  const beginSequence=architecture(math,{alpha,context,reusePrefix})
  const cache=new Map()
  const alternate=!!tensors['profile_words.weight']
  const questionClass=config.classes.indexOf('profile.open-reading')
  if(alternate&&(!(questionClass>0)||!tensors['profile_lexical.weight']))throw Error('Missing question embedding contract')
  function embed(pairs,prefix='',held){
    if(held)pairs=pairs.concat(held.places)
    if(cache.size>8192)cache.clear()
    const x=bundle(pairs,config.dim,cache),scale=1/Math.sqrt(pairs.length)
    // The archives from v40 on carry no table of hashed words: a wire is its VSA vector alone.
    if(!wordWidth){
      const y=mat('bundle',x.map(v=>v*scale))
      return norm('start',held?add(y,held.meaning):y)
    }
    const words=vector(wordWidth)
    for(const [,,k] of pairs)add(words,row(prefix+'words',k))
    return norm('start',add(mat(prefix+'lexical',words.map(v=>v*scale)),mat('bundle',x.map(v=>v*scale))))
  }
  const rolesByCode=new Map(roles.map((k,i)=>[k,i+1]))
  const agreement=files.get('manifest.json').simulation?.agreement
  if(!!agreement!==roles.some(k=>k>=2**32)||
      agreement&&(variant!=='twice'||!agreement.roles?.length||
        agreement.roles.length!==roles.filter(k=>k>=2**32).length||
        agreement.roles.some((role,k)=>role!==roles[roles.length-agreement.roles.length+k])))
    throw Error('Mismatched learned equality roles')
  const attach=agreement?(await import('../../tools/simulation/match110/runtime.mjs')).attachAgreement:null
  const outcomes=metadata.simulation?.outcomes
  if(!!outcomes!==!!tensors['outcomes.weight']||
    outcomes&&(mode!=='wireVSS'||variant!=='twice'||!prefixContext||agreement))
    throw Error('Mismatched outcome memory')
  const outcomeKeys=outcomes?(await import('../../tools/simulation/outcomes118/runtime.mjs'))
    .outcomeKeys(outcomes,rolesByCode,config.public.length,stride,tensors['outcomes.weight'],math):null
  const transform=space(config)
  const encoding=variant==='twice'?'linked':variant
  // The names of the keys, in the archives whose wires are written as wires.mjs says.
  const names=files.get('manifest.json').wires
  if(names&&encoding!=='linked')throw Error('Wires by their keys need the links apart')
  const form=names?wireKeys(names):undefined
  const inside=files.get('manifest.json').holes
  if(writer&&!names||inside&&!writer)throw Error('Holes need the names of the keys and a call written as a vector')
  const write=writer?.({config,math}),read=reader?.({files,math,manifest:metadata,shared})
  if(read&&(encoding!=='linked'||!reading||wordWidth))throw Error('Words are read in the order of the links, by an archive without the table of hashed words')
  if(write&&(marked||alternate||outcomes||worldInput||inputProjection||metadata.intentTable))throw Error('A call written as a vector does not know this part of the archive')
  // said: what every wire puts in a pair, and whether the wire of this place says its own.
  const convert=(f,prefix='',said,at,held)=>variant==='control'?{x:embed(f,prefix),edges:[]}:(()=>{
    const z=transform(f)
    return {x:embed(form?form(z[encoding],...inside?[z.edges,said.held,said.own[at]?said.held[at]:0]:[]):z[encoding],prefix,held),edges:encoding==='linked'?z.edges:[]}
  })()
  const base=constantFeatures(config)
  const source=sourceLayer(files,config)
  const project=argumentProjection(files,config)
  const publicRoles=project&&base.map(valueRoles)
  const carried=inside?holes(names,base):null
  const items=base.map((f,at)=>convert(f,'',{held:carried?.constants,own:carried?.constants.map(()=>true)},at))
  const questionItems=alternate?base.map(f=>convert(f,'profile_')):null
  const questionKeys=questionItems?.map(r=>mat('keys',r.x))
  const constants=items.map(r=>mat('keys',r.x))
  // Additional output slots share this policy's weights, representation and wire graph.
  // The feature export is also the input to the frozen-backbone training job.
  function interviewFeatures(syntax){
    const encoded=encodeCircuit(config,[],syntax)
    if(encoded.features.length>config.positions)throw Error('Interview exceeds the position budget')
    const inputs=items.concat(encoded.features.map(f=>convert(f)))
    const delta=messages(inputs,rolesByCode,k=>row('messages',k),2)
    const advance=beginSequence()
    const result=[]
    for(let i=items.length;i<inputs.length;i++){
      const x=inputs[i].x.slice()
      if(delta.has(i))add(x,delta.get(i))
      const h=advance(x.slice(),i-items.length)
      result.push(join(x,h))
    }
    return result
  }
  const saidFiles=files.has('said')?files:shared
  return {mode,interviewFeatures,mat,...saidFiles?{saidFiles}:{},...(metadata.said?.inferredSummary===true?{inferredSummary:true}:{}),...writer?{}:{literalPriorVersion:1},begin(){
    let keys,input,prefix,fixed,pooled,projection,sourceScores,worldLogits,literalPrior
    // With marks on keys: where the calls and results of the request begin, what the sequence gave for each
    // position, and the positions that carried a mark at the step before.
    let late,hidden=[],markedBefore=new Set()
    const values=publicRoles?.slice()
    let prior=project?.ordered?[]:null
    let advance=beginSequence()
    let step=0,state,lastDelta,previousCount,linked=false,order,told
    const say=carried?.begin()
    return rep=>{
      const times=profileCost?{started:performance.now()}:null
      if(!input){
        if(rep.literalLogPrior!==undefined){
          const scores=rep.literalLogPrior
          const kind=config.classes.indexOf('vm.value'),start=items.length+rep.worldCount
          if(kind<=0||!(scores instanceof Float64Array)||scores.length!==rep.types.length||
            scores.some((x,j)=>x!==0&&(!Number.isFinite(x)||x>0||j<start||
              j>=scores.length-1||rep.types[j]!==kind)))
            throw Error('Invalid current literal log prior')
          // Bind once to the initial candidates. A new event cannot attach
          // a prior to the world, a previous result or a newly returned value.
          literalPrior=scores.slice()
        }
        if(worldInput)worldLogits=worldInput(rep.types,rep.worldCount)
        // A public pending question changes only the lexical embedding
        // table. Every operation, including editing, stays available.
        const active=alternate&&rep.types.includes(questionClass)
        prefix=active?'profile_':''
        if(inputProjection){
          pooled=vector(width)
          for(const i of rep.currentValues)add(pooled,row('current',i))
        }
        fixed=active?questionKeys:constants
        keys=fixed.slice()
        input=(active?questionItems:items).slice()
      }
      if(read&&!told)told=read(rep)
      const shown=rep.features.length-(told?.gone.size??0)
      if(shown>config.positions)throw Error('This decision needs '+shown+' positions. Model limit '+config.positions+'.')
      const said=say?.(rep)
      while(input.length<items.length+rep.features.length){
        const cell=input.length-items.length
        // A wire that is not shown keeps its place in the count, without a link and never read.
        if(told?.gone.has(cell)){input.push({x:vector(width),edges:[]});continue}
        input.push(convert(rep.features[cell],prefix,said,input.length,told?.held.get(cell)))
      }
      if(attach&&!linked){
        // The initial graph stays fixed while the policy appends its own calls.
        attach(agreement,rolesByCode,input,rep,items.length)
        linked=true
      }
      // Nothing is linked with a wire that is not shown.
      if(told)for(const [i,item] of input.entries()){
        const edges=told.gone.has(i-items.length)?[]:item.edges.filter(([to])=>!told.gone.has(to-items.length))
        if(edges.length<item.edges.length)input[i]={...item,edges}
      }
      if(source&&!sourceScores)sourceScores=source(rep.types,input,items.length+rep.worldCount,input.length-1)
      if(project){
        while(values.length<input.length)values.push(valueRoles(rep.features[values.length-items.length]))
        // The first decision fixes the input graph. Later calls add candidates only.
        if(!projection){
          const start=items.length+rep.worldCount,end=input.length-1
          projection=project(inputRoles(values,input,start,end),
            project.ordered?orderedPositions(values,input,items.length,start,end):undefined)
        }
      }
      let delta,mark
      if(times)times.encoded=performance.now()
      if(encoding==='linked'){
        // The incoming neighbourhood may have changed. Recompute the prefix
        // with the currently visible wires only, just as in the training batch.
        if(marked&&late===undefined){
          if(outputAddresses)throw Error('Marks on keys with output addresses are not supported')
          late=items.length+rep.features.length-1
        }
        delta=reach?apart(input,rolesByCode,[k=>row('messages',k),k=>row('further.0',k),k=>row('further.1',k)]):
          messages(input,rolesByCode,k=>row('messages',k),variant==='twice'?2:1,late)
        if(reading){
          if(outputAddresses)throw Error('An order of reading with output addresses is not supported')
          const now=byDependency(input,items.length).filter(cell=>!told?.gone.has(cell))
          let same=0
          while(same<step&&now[same]===order[same])same++
          step=same;order=now
        }
        if(advance.truncate){
          step=previousCount===rep.worldCount?unchangedPrefix(lastDelta,delta,items.length,
            Math.min(step,shown-1),order):0
          advance.truncate(outputAddresses?Math.max(0,step-rep.worldCount):step)
          lastDelta=delta
          previousCount=rep.worldCount
        }else{
          step=0
          advance=beginSequence()
        }
        if(!order)keys.length=items.length+step
        mark=marked?marks(input,rolesByCode,k=>row('messages',k),delta,late):undefined
        for(let i=0;i<items.length;i++){
          const d=delta.get(i),m=mark?.get(i)
          if(!d&&!m){keys[i]=fixed[i];continue}
          const x=input[i].x.slice()
          if(d)add(x,d)
          if(m)add(x,m)
          keys[i]=mat('keys',x)
        }
        if(marked){
          // The key of an earlier position follows its mark: marked now, or marked before and no longer.
          for(let p=0;p<step;p++){
            const at=items.length+p,m=mark.get(at)
            if(m)keys[at]=mat('keys',add(hidden[p].slice(),m))
            else if(markedBefore.has(p))keys[at]=mat('keys',hidden[p])
          }
        }
      }
      if(times){times.propagated=performance.now();times.reused=step}
      // Anonymous argument keys never enter the policy sequence or its position count.
      const skip=outputAddresses?rep.worldCount:0
      for(;step<skip;step++)keys.push(ordinalKey(step))
      for(;step<shown;step++){
        const at=items.length+(order?order[step]:step)
        let x=input[at].x.slice()
        if(delta?.has(at))add(x,delta.get(at))
        state=advance(x,step-skip,rep.worldCount-skip)
        if(marked)hidden[step]=x
        // A position computed now may be pointed at already, by a result that came with it.
        const m=mark?.get(at)
        keys[at]=mat('keys',m?add(x.slice(),m):x)
      }
      if(mark)markedBefore=new Set([...mark.keys()].filter(at=>at>=items.length).map(at=>at-items.length))
      if(times)times.layers=performance.now()
      const decision=inputProjection==='values'?add(state.slice(),pooled):state
      trace?.snapshot?.(decision.slice())
      if(write){
        if(literalPrior)throw Error('A call written as a vector takes no prior on literals')
        const {op,logits,chosen,scores,missing}=write(decision,keys,rep,said?.held),args={}
        chosen.forEach((at,i)=>{if(at>=0)args[config.slots[op][i]]=rep.handles[at]})
        if(times)profileCost({...times,end:performance.now(),positions:step})
        trace?.({logits:[...logits],scores})
        if(missing!==undefined){
          const slot=config.slots[op][missing]
          throw Object.assign(Error('Missing argument for '+slot),{attempt:{type:config.ops[op],args,slot}})
        }
        return op?{type:config.ops[op],args}:null
      }
      const logits=mat('op',decision)
      if(worldLogits)add(logits,worldLogits)
      const intent=chooseIntent?.(decision,logits)
      const op=intent?.operation??peak(logits)
      const outcome=outcomeKeys?.(input,rep)
      // Read-only diagnostic on a frozen state. Expose numbers, never internal arrays.
      // A probe cannot submit a call or change the pointers used below.
      if(trace?.inspect)trace.inspect((operation,slot,preceding)=>{
        const k=config.ops.indexOf(operation)
        const i=config.slots[k]?.indexOf(slot)
        const picked=(Array.isArray(preceding)?preceding:[preceding]).map(h=>rep.handles.indexOf(h))
        if(!(i>0)||picked.length!==(prefixContext?i:1)||picked.some((j,t)=>
          j<0||!allowedPointer(config,k,i-picked.length+t,rep.types,j)))throw Error('Invalid pointer probe')
        const role=row('role',stride*k+i)
        const query=ff('query',join(decision,argumentRole(role,picked,keys)))
        const extra=outcome?.(query,picked)
        if(inputProjection==='pointer')addScaled(query,pooled,gains?.[stride*k+i])
        const scores={}
        for(let p=0;p<keys.length-1;p++)if(allowedPointer(config,k,i,rep.types,p)){
          const initial=(dot(query,keys[p])+(extra?.[p]??0))/Math.sqrt(width)
          scores[rep.handles[p]]=initial+(sourceScores?.score(k,i,p,initial)??0)+(projection?.(k,i,values[p],p,picked,prior)??0)
          if(literalPrior?.[p])scores[rep.handles[p]]+=literalPrior[p]
        }
        return scores
      })
      const args={},scores=[]
      const beforePrior=literalPrior&&trace?[]:null
      const chosen=project?.ordered||sourceScores?[]:null
      const selected=argumentContext?[]:null
      config.slots[op].forEach((slot,i)=>{
        const role=row('role',stride*op+i)
        // The control ignores the previous selection and feeds the same projection ones.
        // Preserve the immutable role table across actions and sessions.
        const conditioned=argumentRole(intent&&i===0?intent.specialize(role):role,selected,keys)
        const q=ff('query',join(decision,conditioned))
        const extra=outcome?.(q,selected)
        if(inputProjection==='pointer')addScaled(q,pooled,gains?.[stride*op+i])
        let at=-1,score=-Infinity
        const allowed={}
        if(beforePrior)beforePrior.push({})
        for(let j=0;j<keys.length-1;j++){
          if(!allowedPointer(config,op,i,rep.types,j)||intent&&i===0&&!intent.permitted(rep.types[j]))continue
          let z=dot(q,keys[j])
          if(extra)z+=extra[j]
          if(sourceScores)z+=Math.sqrt(width)*sourceScores.score(op,i,j,z/Math.sqrt(width))
          if(projection)z+=Math.sqrt(width)*projection(op,i,values[j],j,chosen,prior)
          if(beforePrior)beforePrior[i][rep.handles[j]]=z/Math.sqrt(width)
          // Selection compares raw dots. Probe and trace scores use normalized logits.
          if(literalPrior?.[j])z+=Math.sqrt(width)*literalPrior[j]
          if(trace)allowed[rep.handles[j]]=z/Math.sqrt(width)
          if(z>score){score=z;at=j}
        }
        scores.push(allowed)
        if(at===-1){
          if(times)profileCost({...times,end:performance.now(),positions:step})
          trace?.({logits:[...logits],scores,...beforePrior?{beforePrior}:{},...intent?{intent:intent.diagnostics()}: {}})
          throw Object.assign(Error('Missing argument for '+slot),{attempt:{type:config.ops[op],args,slot,...intent?{intent:intent.record}:{}}})
        }
        args[slot]=rep.handles[at]
        chosen?.push(at)
        selected?.push(at)
      })
      if(times)profileCost({...times,end:performance.now(),positions:step})
      trace?.({logits:[...logits],scores,...beforePrior?{beforePrior}:{},...intent?{intent:intent.diagnostics()}: {}})
      projection?.record?.(chosen)
      sourceScores?.record(chosen)
      prior=chosen
      return op?{type:config.ops[op],args,...intent?{intent:intent.record}:{}}:null
    }
  }}
}
