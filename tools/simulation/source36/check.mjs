// Verify the portable source graph and neural score without reading development examples.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {unpack} from '../../../models/common/archive.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {constantFeatures} from '../../../models/common/encoder.mjs'
import {sourceFeatures,sourceLayer,forwardSource} from '../../../models/common/source-features.mjs'
import {space} from '../../../models/common/space.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const root=new URL('../../../runs/',import.meta.url)
const audit=new URL('../tests/lineage/simulation/source36/',root)
const read=async(path,base=audit)=>JSON.parse(await readFile(new URL(path,base)))
const gate=await read('coverage.json')
const sha=b=>createHash('sha256').update(b).digest('hex')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const results={}
try{
  const active=await policy(runtime,'frozen'),cfg=active.lib.config
  for(const mode of ['toolVSS','wireVSS']){
    const data=await read(mode+'.json')
    const key=data.parent+'-source'
    const bytes=await readFile(new URL('stories35/'+key+'.zip',root))
    const meta=await read(key+'.json')
    assert.equal(sha(bytes),meta.sha256)
    const files=await unpack(Uint8Array.from(bytes).buffer)
    assert.equal(typeof sourceLayer(files,cfg),'function')
    const params=files.get('manifest.json').sourceProjection
    const weights=new Float32Array(files.get('weights'),params.offset)
    assert.equal(Buffer.from(weights.buffer,weights.byteOffset,weights.byteLength).toString('base64'),data.float32le)
    const errors=data.examples.map(({x,delta})=>Math.abs(forwardSource(weights,Float32Array.from(x))-delta))
    const error=Math.max(...errors)
    assert(error<1e-4)
    results[mode]={key,sha256:meta.sha256,samples:errors.length,error}
  }
  const body=await readFile(new URL('stories35/scene.jsonl',root))
  assert.equal(sha(body),gate.accepted)
  const requests=body.toString().trimEnd().split('\n').map(JSON.parse)
  const constants=constantFeatures(cfg),convert=space(cfg)
  const states=new Map()
  const prefix=(parent,history)=>sha(JSON.stringify([parent,history.map(({focus,syntax,calls,reply})=>[focus,syntax,calls,reply])]))
  const hash=createHash('sha256')
  let labels=0,candidates=0
  for(const q of requests){
    const state=q.history.length?states.get(prefix(q.parent,q.history)):{...start(q.scene),focus:q.focus??''}
    assert.deepEqual(state.scene,q.scene)
    const tx=request(active,state,sentences(q.syntax))
    const {enc}=tx
    const generate=sourceFeatures(enc.types,constants.concat(enc.features).map(f=>convert(f).edges),
        constants.length+enc.worldCount,enc.handles.length-1,gate.kind)
    const used=[]
    for(const call of q.calls){
      const [stop,op,...raw]=wireTarget(cfg,enc,call)
      const args=raw.slice(0,cfg.slots[op].length)
      for(const [slot,expected] of args.entries()){
        const role=gate.roles.indexOf(op*16+slot)
        if(role===-1)continue
        const choices=enc.types.flatMap((kind,j)=>j<constants.length+stop&&cfg.domain[op][slot][kind]?[j]:[])
        assert(choices.includes(expected))
        labels++
        for(const p of choices){
          hash.update(new Uint8Array(generate(p,used,role).buffer))
          candidates++
        }
      }
      used.push(...args)
      await tx.step(call)
    }
    const result=await active.remember({...tx.finish(),observations:tx.observations,calls:q.calls})
    assert.deepEqual(result.session.scene,q.after)
    assert.equal(result.presentation.text,q.reply)
    assert.equal(result.replySyntax,q.replySyntax)
    states.set(prefix(q.parent,[...q.history,q]),result.session)
  }
  assert.equal(labels,gate.labels)
  const features=hash.digest('hex')
  assert.equal(features,gate.sha256)
  const record={turns:requests.length,labels,candidates,features,results}
  if(process.argv.includes('--check'))assert.deepEqual(await read('parity.json'),record)
  else await writeFile(new URL('parity.json',audit),JSON.stringify(record,null,2)+'\n',{flag:'wx'})
  console.log(record)
}finally{await closeReader();await runtime.lib.close()}
