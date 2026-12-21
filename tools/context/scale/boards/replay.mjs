// Consumes the canonical, train-only stream from prepare.py. No inference.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,createWriteStream} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {createGzip} from 'node:zlib'
import {once} from 'node:events'
import {pipeline} from 'node:stream/promises'
import {openModel,manifest} from '../../../../models/common/release.mjs'
import {translator,decode,sentences} from '../../../../models/common/training/translate.mjs'
import {begin,parseProgram} from '../../../../wireVMTools/common/vm.mjs'
import {initial,start} from '../../../../wireVMTools/diagram/scene.mjs'
import {dump,restore} from '../../../../wireVMTools/common/state.mjs'
import {request} from '../../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../../wireVMTools/common/policy-contract.mjs'
import {encoder} from '../../encode.mjs'
import {Pool,sizeFor,evidence,enlarge,hash,reject} from './mix.mjs'

const out=process.argv[2]
const spec=JSON.parse(readFileSync(join(out,'source.json')))
assert(spec.split==='train'&&spec.seed===731&&spec.counts.targets===672557)
const pack=spec.pack==='all'?Infinity:Number(spec.pack)
const modes=['wireVSS','toolVSS']
const at=performance.now()
const increment=(obj,k,n=1)=>obj[k]=(obj[k]??0)+n
const span=(obj,k,value)=>{
  const v=obj[k]??={min:value,max:value,sum:0,n:0}
  v.min=Math.min(v.min,value);v.max=Math.max(v.max,value)
  v.sum+=value;v.n++
}
function writer(name,gzip=false){
  const file=createWriteStream(join(out,name),{flags:'wx'})
  const stream=gzip?createGzip({level:1}):file
  const done=gzip?pipeline(stream,file):once(file,'finish')
  return {async line(line){if(!stream.write(line+'\n'))await once(stream,'drain')},
    async close(){stream.end();await done;return file.bytesWritten}}
}
const layers={},meta={node:process.version,config:{positions:4096,limit:4096,workingWires:8192},
  inference:false,requests:0,accepted:0,packed:0,drops:{},cohorts:{},bySource:{},modes:{}}
const events=writer('events.jsonl')
const schedule=createHash('sha256')
for(const mode of modes){
  const {runtime}=await openModel(mode,{weights:false})
  const config=runtime.lib.config
  assert.equal(config.ops.length,67)
  assert.equal(config.dataset,manifest.active[mode].dataset)
  for(const menu of [config,runtime.host])Object.assign(menu,meta.config)
  const codec=encoder(runtime)
  const file=pack?writer(mode+'.jsonl.gz',true):null
  const heading=JSON.stringify(codec.header)
  await file?.line(heading)
  layers[mode]={runtime,codec,file}
  meta.modes[mode]={dataset:config.dataset,headerSha256:hash(heading),constantCount:config.public.length}
}
const runtime=layers.wireVSS.runtime,host=runtime.host
const translate=translator(runtime.lib),pool=new Pool(host)

// Reproduce the archived translation with its original prefix. All augmented
// examples fork from the unmodified training state, including setup turns.
async function original(group,targets,accept){
  let state,prior
  let at=0
  try{
    assert(group.every(row=>row.split==='train'))
    const supplement=!!group[0].module
    state=supplement?start(initial([])):restore(host,group[0].initial_world)
    for(let i=0;at<targets.length;i++){
      const row=group[i],reading=sentences(row.syntax)
      let calls=parseProgram(row.calls)
      assert.equal(Number(row.turn),i)
      if(!supplement){
        const old=begin(host,decode,state,reading)
        const results=calls.map(call=>old.step(call))
        prior=old.finish()
        calls=translate(calls,results)
      }
      const tx=request(runtime,state,reading)
      for(const call of calls){
        wireTarget(runtime.lib.config,tx.enc,call)
        await tx.step(call)
      }
      wireTarget(runtime.lib.config,tx.enc,null)
      const actual=tx.finish()
      if(supplement)assert.equal(actual.response,row.expected)
      else{
        assert.equal(actual.response,prior.response)
        assert.equal(actual.svg,prior.svg)
        assert.equal(dump(host,actual.session),dump(host,prior.session))
      }
      const before=state
      state=supplement?restore(host,dump(host,actual.session)):actual.session
      if(targets[at].turn===i){
        assert(row.example!=='context')
        const target=targets[at++]
        await accept(target,{before,actual,calls,reading,tx})
      }
    }
  }catch(error){
    if(error.io)throw error
    if(at===targets.length)throw error
    for(;at<targets.length;at++)await accept(targets[at],null,error)
  }
}

async function checked(mode,mixed,base,record){
  const {runtime,codec}=layers[mode],config=runtime.lib.config
  const tx=request(runtime,mixed.start,base.reading)
  const {enc}=tx
  const stats=record[mode]={worldCount:enc.worldCount,initial:enc.features.length}
  assert.equal(enc.worldCount,tx.stateWires.length)
  assert.equal(enc.worldCount,base.tx.stateWires.length+2*mixed.meta.added+
    (base.before.scene.layout?0:1))
  const targets=[]
  const check=call=>{
    stats.positions=enc.features.length
    if(stats.positions>config.positions)reject('capacity',mode)
    try{targets.push(wireTarget(config,enc,call))}
    catch(e){reject('pointer',e.message)}
  }
  for(const call of mixed.changed){
    check(call)
    await tx.step(call)
  }
  check(null)
  const result=tx.finish()
  mixed.verify(result,base.actual)
  const packed=codec.encode([{enc,targets}])
  const line=JSON.stringify({index:record.index,worldCount:enc.worldCount,...packed})
  stats.encodedBytes=Buffer.byteLength(line)+1
  stats.codecSha256=hash(line)
  stats.maxTerms=Math.max(...enc.features.map(f=>f.length))
  stats.decisions=targets.length
  return line
}

const bins=[1,8,32,128,512,1024,1993]
function record(event){
  const key=event.cohort==='full'?'full':event.cohort==='uniform'?'uniform':'stress'
  const group=meta.cohorts[key]??={requested:0,accepted:0,drops:{},sizes:{},locations:{},modes:{}}
  const source=meta.bySource[event.source]??={requested:0,accepted:0,drops:{}}
  const bin=bins.find(n=>event.size<=n)
  const size=group.sizes[bin]??={requested:0,accepted:0}
  for(const obj of [source,group,size])obj.requested++
  meta.requests++
  if(!event.accepted){
    for(const obj of [meta,group,source])increment(obj.drops,event.reason)
    return
  }
  for(const obj of [source,group,size,meta])obj.accepted++
  const {slots,totalObjects,edges,added,donorCount}=event.mix
  span(group,'objectsAdded',added)
  span(group,'donors',donorCount)
  span(group,'edges',edges)
  if(edges)increment(group,'withEdges')
  if(!slots.length)increment(group.locations,'noObjectArgument')
  for(const p of slots)increment(group.locations,['early','middle','late'][Math.floor(3*p/totalObjects)])
  for(const mode of modes){
    const m=group.modes[mode]??={}
    for(const k of ['positions','worldCount','maxTerms','encodedBytes','decisions'])span(m,k,event[mode][k])
  }
}
let ready,last=-1,stamp=performance.now()
async function job({group,targets}){
  const a=performance.now()
  await original(group,targets,async(target,base,error)=>{
    const {index,turn,cohort}=target
    assert(index>last)
    last=index
    const row=group[turn]
    const size=target.size??sizeFor(index)
    const rec={index,source:row.source,session:row.session,turn,cohort,size,
      syntaxHash:hash(row.syntax),accepted:false}
    const lines={}
    const b=performance.now()
    let stage='original-replay'
    try{
      if(error)reject(stage,error.message)
      rec.ops=base.calls.map(c=>c.type)
      stage='evidence'
      const explicit=evidence(base.before,base.tx,base.calls)
      stage='mix'
      const mixed=enlarge(pool,row,index,size,base.before,base.actual.session,base.calls,explicit)
      rec.mix=mixed.meta
      for(const mode of modes){
        stage='vm-'+mode
        lines[mode]=await checked(mode,mixed,base,rec)
      }
      rec.accepted=true
    }catch(e){
      rec.reason=e.reason??stage
      rec.detail=e.message.slice(0,300)
    }
    schedule.update(JSON.stringify(rec)+'\n')
    try{
      if(rec.accepted&&meta.packed<pack){
        for(const mode of modes)await layers[mode].file.line(lines[mode])
        meta.packed++
      }
      rec.mixMs=performance.now()-b
      rec.totalMs=performance.now()-a
      record(rec)
      await events.line(JSON.stringify(rec))
    }catch(e){throw Object.assign(e,{io:true})}
  })
  if(performance.now()-stamp>15000){
    stamp=performance.now()
    console.log({attempted:meta.requests,accepted:meta.accepted,drops:meta.drops})
  }
}
try{
  for await(const line of createInterface({input:process.stdin})){
    const input=JSON.parse(line)
    if(input.donor){
      assert(!ready)
      pool.add(input.donor)
    }else if(input.ready){
      assert(!ready)
      pool.finish();meta.pool=pool.stats
      ready=performance.now()
      meta.poolMs=ready-at
      console.log({pool:pool.stats,setupSeconds:meta.poolMs/1000})
    }else{
      assert(ready)
      await job(input)
    }
  }
  assert(ready&&meta.requests===meta.accepted+Object.values(meta.drops).reduce((a,b)=>a+b,0))
  if(spec.pilot)assert.equal(meta.requests,152)
  else if(spec.shard==='0/1')assert.equal(meta.requests,672557)
  meta.eventBytes=await events.close()
  for(const mode of modes)meta.modes[mode].packedBytes=await layers[mode].file?.close()??0
  meta.scheduleSha256=schedule.digest('hex')
  meta.replayMs=performance.now()-ready
  writeFileSync(join(out,'summary.json'),JSON.stringify(meta,null,2)+'\n',{flag:'wx'})
  console.log({requests:meta.requests,accepted:meta.accepted,drops:meta.drops,seconds:meta.replayMs/1000})
}finally{
  for(const mode of modes)await layers[mode].runtime.lib.close()
}
