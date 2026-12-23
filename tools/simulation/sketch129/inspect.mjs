// Training data diagnostic. Replay only the calls already verified against
// the assigned graph. The optional splitter is the sole learned component.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import {gzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {decode} from '../remaining120/features.mjs'
import project,{sources} from '../boundary92/project.mjs'
import {addresses,projection,vertex,edge} from './evidence.mjs'
import {witness} from './witness.mjs'
import {open,code,batch,production,root,count,version,controls,sha,check} from './receipts.mjs'

const compact=({units,addresses,costs})=>({units,addresses,costs})
async function observe(active,plan,row){
  const config=active.lib.config,{id,parent,fold,verified,reading,phase,names,say}=row
  const labels=plan.goals[0].create
  const pairs=plan.goals.slice(1).map(({from,to})=>[labels.indexOf(from),labels.indexOf(to)])
  assert(labels.length===plan.spec.n&&pairs.every(([a,b])=>a>=0&&b>=0&&a!==b))
  const entry={id,parent,fold,spec:plan.spec,verified:verified.whole,phase:phase??'accepted',
    order:names?.first??'unavailable'}
  let whole,tx,parts=[]
  if(reading){
    const groups=[decode(reading.syntax,reading.sourceOrder)]
    function probe(groups){
      const before=trainingSession(plan.scene,plan.focus)
      const sample=request(active,before,groups)
      verifyWorld(before,sample)
      return sample
    }
    tx=probe(groups)
    whole=projection(groups,addresses(config,tx))
    const selected=project(groups)
    parts=selected.parts.length===1?[whole]:
      selected.parts.map(g=>projection(g,addresses(config,probe(g))))
    assert(parts.length===selected.decisions.filter(d=>d.cut).length+1)
    Object.assign(entry,{intact:compact(whole),parts:parts.map(compact),
      boundaries:selected.decisions.map(d=>Number(d.cut))})
  }else assert(!verified.whole&&!names)
  const vertices=entry.vertices=labels.map(label=>vertex(label,say,whole,parts,phase))
  if(names){
    assert.equal(names.items.length,labels.length)
    for(const [j,reference] of names.items.entries()){
      const actual=vertices[j].intact
      assert.equal(reference.label,labels[j])
      if(reference.exact&&reference.provenance)assert.equal(actual.address,reference.address)
      if(verified.whole)assert(actual.legal)
    }
  }
  const actual=verified.whole?await witness(config,tx,plan,row,labels,pairs):null
  entry.edges=pairs.map((pair,j)=>edge(pair,vertices,actual?.[j]))
  return entry
}

const [directory,first=0,stride=1,stop=count,folder=production]=process.argv.slice(2)
assert(directory&&[+first,+stride,+stop].every(Number.isInteger)&&+first>=0&&+first<+stop&&+stride>=1&&+stop<=count)
const out=resolve(directory)
assert(out.startsWith(join(root,'runs')+sep)&&!out.startsWith(join(root,'runs/sketch127')+sep))
const {load,menu}=open(folder)
const files=code()
for(const [name,pin] of Object.entries(sources))assert.equal(files[name],pin)
const shared={version,controls,files,menu,records:100,readerInference:false,policyInference:false,projection:'boundary92'}
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply:async()=>{throw Error('No reader in this audit')}})
  const active=await policy(runtime,'frozen')
  assert.equal(active.lib.config.dataset,menu)
  mkdirSync(out,{recursive:true})
  const pending=[],resumed=[]
  for(let i=+first;i<+stop;i+=+stride){
    const packet=load(i)
    if(!packet){pending.push(i);continue}
    const stem=join(out,batch(i)),base={...shared,source:packet.identity}
    if(existsSync(stem+'.json')){
      check(stem,base,packet.pairs)
      resumed.push(i)
      continue
    }
    const rows=[]
    for(const {plan,row} of packet.pairs){
      try{rows.push(await observe(active,plan,row))}
      catch(error){console.error('Audit failed at',row.id);throw error}
    }
    assert.deepEqual(code(),files)
    const text=rows.map(r=>JSON.stringify(r)).join('\n')+'\n'
    const body=gzipSync(text),header={...base,raw:sha(text),compressed:sha(body)}
    if(!existsSync(stem+'.jsonl.gz'))writeFileSync(stem+'.jsonl.gz',body,{flag:'wx'})
    check(stem,header,packet.pairs,true)
    writeFileSync(stem+'.json',JSON.stringify(header,null,2)+'\n',{flag:'wx'})
    console.log(i,packet.identity.writer,{assigned:rows.length,accepted:rows.filter(r=>r.verified).length,
      projected:rows.filter(r=>r.parts?.length>1).length,
      separated:rows.flatMap(r=>r.edges).filter(e=>e.earlier).length})
  }
  console.log({pending,resumed})
}finally{await runtime.lib.close()}
