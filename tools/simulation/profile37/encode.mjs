// The only teaching prefixes are the real accepted training transactions.
// Record the existing learned binding contribution on all score candidates.
import {createInterface} from 'node:readline'
import {assert,audit,root,read,readFile,workspace,join,digest,hash} from '../profile31/common.mjs'
import {opened} from '../profile31/feature.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {constantFeatures} from '../../../models/common/encoder.mjs'
import {argumentProjection,inputRoles,valueRoles} from '../../../models/common/binding.mjs'
import {space} from '../../../models/common/space.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'

const mode=process.argv[2]
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
runtime.inputCondition='input1'
const available=[...policyConfig.bank]
const active=await policy(runtime,'frozen',available)
// The old packed addresses belong to profile31's original observation layout.
// Keep an independent replay for the address check. Fit the actual input1 policy.
const prior=await openModel(mode,{weights:false,observer:'typed'})
const bank=[...policyConfig.bank]
const historical=await policy(prior.runtime,'frozen',bank)
const cfg=active.lib.config
const codec=encoder(active)
const base=constantFeatures(cfg)
const transform=space(cfg)
const fixed=base.map(transform)
const constants=base.map(valueRoles)
const dir=root('train')
const {inputs,decisions,scores}=await read(join(audit,mode+'-packed.json'))
for(const [name,sha] of Object.entries(inputs))assert.equal(digest(await readFile(join(dir,name+'.json'))),sha)
const {result}=await read(join(dir,'replies.json'))
const {records}=await read(join(dir,'syntax.json'))
const {labels}=await read(join(dir,'labels.json'))
const sources=[]
for(const seed of [731,732,733]){
  const name=mode+'-domain-'+seed
  const record=await read(join(audit,'../profile36',name+'.json'))
  const bytes=await readFile(join(workspace,'wireVM-webmeet/runs/profile36',name+'.zip'))
  assert.equal(digest(bytes),record.sha256)
  const files=await unpack(Uint8Array.from(bytes).buffer)
  const info=files.get('manifest.json')
  assert.equal(info.simulation.contract,hash([cfg.classes,cfg.ops]))
  assert.equal(info.simulation.inputCondition,'input1')
  const bind=argumentProjection(files,cfg)
  assert(bind&&!bind.ordered)
  sources.push(bind)
}
const rows=[]
try{
  for(const [i,r] of result.entries()){
    const d=decisions[i],t=records[i],l=labels[i]
    assert(r.split==='train'&&r.key===d.key&&r.key===t.key&&r.key===l.key&&r.hash===t.input)
    if(!d.accepted||d.kind!=='direction')continue
    assert(l.supported&&Math.abs(l.intended)===1&&!l.reason&&!l.readerError)
    const state=opened(active.interview,available,r)
    const tx=request(active,state,sentences(t.syntax))
    assert.equal(tx.enc.context.condition,'input1')
    const old=request(historical,opened(historical.interview,bank,r),sentences(t.syntax))
    const original=[]
    const {enc}=tx
    const input=fixed.concat(enc.features.map(transform))
    const values=constants.concat(enc.features.map(valueRoles))
    const query=inputRoles(values,input,fixed.length+enc.worldCount,input.length-1)
    const targets=[]
    let evidence
    for(const call of d.calls){
      original.push(wireTarget(historical.lib.config,old.enc,call))
      await old.step(call)
      const target=wireTarget(cfg,enc,call)
      const [step,op]=target
      const slot=cfg.slots[op].indexOf('score')
      if(slot>=0){
        assert(!evidence&&call.args.axis==='axis.'+r.axis)
        assert.equal(target[2+slot],scores[2+l.intended])
        const candidates=enc.types.slice(0,-1).flatMap((k,j)=>cfg.domain[op][slot][k]?[j]:[])
        assert.deepEqual(candidates,scores)
        const binding=sources.map(make=>{
          const bind=make(query)
          return candidates.map(j=>bind(op,slot,constants[j],j,[],[]))
        })
        evidence={key:r.key,visitor:r.visitor,request:r.hash,syntax:digest(t.syntax),
          before:hash([state.scene,state.interviewView]),step,op,slot,direction:l.intended,
          binding,values:[...enc.currentValues]}
      }
      targets.push(target)
      await tx.step(call)
    }
    targets.push(wireTarget(cfg,enc,null))
    original.push(wireTarget(historical.lib.config,old.enc,null))
    assert.deepEqual(original,d.targets)
    assert.equal(old.finish().response,d.response)
    evidence.targetHash=hash(targets)
    evidence.legacyHash=hash(original)
    const after=await active.remember({...tx.finish(),calls:d.calls,observations:tx.observations})
    assert.equal(after.response,d.response)
    const view=after.session.interviewView
    assert.equal(view.questions[0].prompt,r.question)
    assert.equal(view.observations[0].score,3+l.intended)
    assert(evidence&&evidence.values.length)
    rows.push({enc,targets,evidence})
  }
  assert.equal(rows.length,205)
  console.log(JSON.stringify({...codec.header,count:rows.length,scores}))
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    if(q.seeds){console.log(JSON.stringify(codec.atoms(q.seeds)));continue}
    const chunk=rows.slice(...q.slice)
    console.log(JSON.stringify({...codec.encode(chunk),currentValues:chunk.map(r=>r.evidence)}))
  }
}finally{await runtime.lib.close();await prior.runtime.lib.close()}
