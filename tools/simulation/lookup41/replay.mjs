import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
// Run as a pworker job. No action is inferred from the generated text here.
// Bind the assigned hints to complete, reachable SOP values, and check every
// lookup, every state transition and STOP before offering a training label.
import {readFileSync,existsSync,mkdirSync,createWriteStream} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {join} from 'node:path'
import {openModel,dataset} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'
import {digest,file,load,literal} from '../backward31/core.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {answer} from '../author38/result.mjs'
import {utterances} from './utterances.mjs'

const [source,variation,output,a,b]=process.argv.slice(2)
const lane=Number(a),lanes=Number(b)
assert(Number.isInteger(lane)&&lane>=0&&lane<lanes)
const root=join(dataset,'datasets/common/simulation/batches/lookup41')
const data=gunzipSync(readFileSync(join(root,source+'.jsonl.gz'))).toString()
const rows=data.trimEnd().split('\n').map(JSON.parse)
const prompts=new Map()
if(variation==='free45'){
  const body=readFileSync(join(root,'free45/training.jsonl'),'utf8')
  assert.equal(digest(body),'f2bde5e847a0bf5a495c778808393e99c513b3527cfb99b9b5e35071f52f9bb9')
  const origins=new Map(rows.map(row=>[row.id,row]))
  for(const item of body.trimEnd().split('\n').map(JSON.parse)){
    if(item.source!==source)continue
    const row=origins.get(item.origin)
    assert.equal(row.parent,item.parent)
    assert.equal(item.writer,'codex-agent')
    assert(!prompts.has(item.origin))
    prompts.set(item.origin,item.say)
  }
}else if(variation==='agent45'){
  assert.equal(source,'neighbours45')
  const body=readFileSync(join(root,'free45/close120.jsonl'),'utf8')
  assert.equal(digest(body),'ae2d52a8cd2bf324c09a9ccc0d12425b414da3b847883d3acf6d955968928ba0')
  const folder='subscription/closeauthor45/'
  const packet=load(folder+'inputs.jsonl')[120]
  const record=load(folder+'part-120.jsonl')[0]
  assert(record.error&&record.request===digest(packet.body))
  assert.deepEqual(record.ids,packet.ids)
  for(const item of body.trimEnd().split('\n').map(JSON.parse)){
    assert.equal(item.writer,'codex-agent')
    assert.equal(item.origin,packet.ids[item.key])
    assert(!prompts.has(item.origin))
    prompts.set(item.origin,item.say)
  }
  assert.equal(prompts.size,100)
}else if(variation==='opus'){
  const campaign=source.endsWith('45')?(source==='controls45'?'controlauthor45':source==='neighbours45'?'closeauthor45':'variationauthor45'):(source==='plans'?'lookup':source)+'author41'
  const folder='subscription/'+campaign+'/'
  const inputs=load(folder+'inputs.jsonl')
  const pin=load(folder+'allocation.json')[0]
  assert.equal(digest(data),pin.provenance?.[source]??pin.source)
  assert.equal(digest(inputs),pin.inputs)
  for(const packet of inputs){
    const path=folder+'part-'+packet.i+'.jsonl'
    if(!existsSync(file(path))){
      assert(!source.endsWith('45'),'Incomplete source campaign '+campaign)
      continue
    }
    const record=load(path)[0]
    assert.equal(record.request,digest(packet.body))
    const {items}=answer(record,packet.ids)
    items.forEach((item,i)=>{if(item?.say&&item.key===i)prompts.set(packet.ids[i],item.say)})
  }
}
const {runtime}=await openModel('wireVSS',{weights:false,tools:['controls','controls45'].includes(source)?withAcknowledgement:undefined,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
const run=join(output,source+'-'+variation)
mkdirSync(run,{recursive:true})
const stream=createWriteStream(join(run,lane+'.jsonl'),{flags:'wx'})
const clean=s=>s.toLowerCase().replace(/\s+/gu,' ').trim()
async function replay(row,record){
  const syntax=await readReply(record.say)
  record.syntax=syntax
  const state={...start(row.scene),focus:row.focus??''}
  const tx=request(active,state,sentences(syntax))
  const values=tx.inputWires.filter(w=>w.type==='vm.value')
  const calls=[],hits=[]
  record.calls=calls
  record.hits=hits
  for(const goal of row.intents??[row]){
    let index=0
    for(const step of goal.calls){
      const item=structuredClone(step)
      let hint
      if(item.type==='tool.draw-find'){
        hint=goal.hints[index++]
        assert.equal(step.args.query,literal(hint.phrase))
        const phrase=clean(hint.phrase)
        const options=[phrase,'the '+phrase,phrase+' one','the '+phrase+' one']
        const candidates=values.filter(w=>options.includes(clean(get(w,'text'))))
        if(!candidates.length)throw Error('unavailable description')
        item.args.query=candidates.sort((a,b)=>get(b,'text').length-get(a,'text').length)[0].id
      }
      calls.push(item)
      wireTarget(cfg,tx.enc,item)
      await tx.step(item)
      if(hint){
        const w=tx.observations.at(-1)
        assert.equal(w.type,'draw.outcome')
        const o={objects:all(w,'object'),status:get(w,'status'),basis:all(w,'basis')}
        hits.push(o)
        if(o.status!==hint.status||digest([...o.objects].sort())!==digest([...hint.objects].sort()))throw Error('incorrect lookup')
      }
    }
    assert.equal(index,goal.hints.length)
  }
  assert.equal(calls.length,row.calls.length)
  wireTarget(cfg,tx.enc,null)
  const result=await active.remember({...tx.finish(),observations:tx.observations,calls})
  const after=result.session.scene
  const expected=(row.intents??[row]).flatMap(goal=>goal.calls).filter(t=>t.type!=='tool.draw-find')
  // Replay the assigned effects without lookup using the original handles.
  // A wrong result cannot be admitted just because a search succeeded.
  const control=request(active,state,sentences(syntax))
  for(const t of expected)await control.step(t)
  const oracle=control.finish().session
  assert.deepEqual(after,oracle.scene)
  assert.equal(oracle.focus,result.session.focus)
  if(expected.at(-1).type==='tool.draw-ask'){
    assert(result.session.pending)
    assert.deepEqual(result.session.pending[2],hits.at(-1).objects)
  }else assert(!result.session.pending)
  assert(result.replySyntax&&result.presentation.text)
  Object.assign(record,{after,reply:result.presentation.text,replySyntax:result.replySyntax,accepted:true})
}
let count=0,ok=0
const writer=variation==='opus'?'claude-code-opus':'codex-grammar'
const variants=['free45','agent45','opus'].includes(variation)?[variation]:variation.split('-').map(Number)
try{
  for(let i=lane;i<rows.length;i+=lanes){
    const row=rows[i]
    assert.equal(row.split,'train')
    if(['free45','agent45'].includes(variation)&&!prompts.has(row.id))continue
    const phrases=['free45','agent45','opus'].includes(variation)?null:source==='controls'?[row.say]:utterances(row)
    for(const v of variants){
      const say=phrases?phrases[v]:prompts.get(row.id)
      const rec={id:row.id+'-v'+v,origin:row.id,parent:row.parent,writer:['free45','agent45'].includes(variation)?'codex-agent':variation==='opus'?writer:row.writer??writer,say,readerHash,accepted:false}
      try{
        if(!say)throw Error('no utterance')
        await replay(row,rec)
        ok++
      }catch(e){rec.error=e.message.slice(0,160)}
      if(!stream.write(JSON.stringify(rec)+'\n'))await once(stream,'drain')
      if(++count%100===0)console.log(source,lane,count,ok)
    }
  }
  stream.end()
  await once(stream,'finish')
  console.log(source,lane,'done',count,ok)
}finally{await active.lib.close();await closeReader()}
