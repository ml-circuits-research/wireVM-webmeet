// Reopen the signed Pages editor as a teacher. No policy weights,
// learned partition or language reader are loaded. The only earlier
// reply syntax ever used is an authenticated historical recording.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {validateSyntax} from '../../../../soplang-nlu/lib/syntax.mjs'
import {preserveLiterals} from '../../../../soplang-nlu/lib/literal-spans.mjs'
import {sourceOrder} from '../../../../soplang-nlu/lib/source-order.mjs'
import {lines} from '../restore147/linebreaks.mjs'
import {align} from '../spans132/align.mjs'

const docs=new URL('../../../../nlu-demo/docs/',import.meta.url)
const mount=new URL('model-comparison/wire-c4307b3d014008e0/',docs)
const app=new URL('model-comparison/',mount)
const loadModule=f=>import(new URL(f,app))
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const digest=value=>sha(JSON.stringify(value))
export const receipt='ccb5da1a24be7a1cdf04f475045d67a4b87d7810ce4e76d8342247d2fa75b8df'
function read(path,h){
  const data=readFileSync(path)
  assert.equal(sha(data),h,String(path))
  return data
}
const pins=JSON.parse(read(new URL('../../../tests/lineage/simulation/preflight149/live.json',import.meta.url),receipt))
for(const [name,h]of Object.entries(pins.files)){
  if(name.endsWith('.mjs')||name.endsWith('soplang-nlu-assets.zip'))read(new URL(name,docs),h)
}
async function parser(){
  const previous=globalThis.fetch
  const assets=new URL('build/nlu/soplang-nlu-assets.zip',mount)
  globalThis.fetch=async input=>{
    const url=new URL(input)
    assert.equal(url.protocol,'file:')
    assert.equal(url.pathname,assets.pathname)
    return new Response(read(assets,pins.files[assets.href.slice(docs.href.length)]))
  }
  try{return await loadModule('../build/nlu/soplang-nlu.mjs')}
  finally{globalThis.fetch=previous}
}
const {parseCircuit}=await parser()
const {default:manifest}=await loadModule('../build/manifest.mjs')
const {openRuntime}=await loadModule('models/common/runtime.mjs')
const {default:initSQL}=await loadModule('../../build/sql/sql.mjs')
const {lemmatiseWord}=await loadModule('../../build/nlu/morph.mjs')
const {withAcknowledgement}=await loadModule('wireVMTools/misc/acknowledgement.mjs')
const {editorExecution}=await loadModule('models/common/editor-execution.mjs')
const {interviewPolicy}=await loadModule('wireVMTools/profiling/sequence.mjs')
const {adjacent}=await loadModule('models/profiling/interview/adjacent.mjs')
const {exchangeProjection}=await loadModule('models/common/exchanges.mjs')
export const {request}=await loadModule('wireVMTools/common/inference.mjs')
export const {wireTarget}=await loadModule('wireVMTools/common/policy-contract.mjs')
export const {reading,get,handle,perception}=await loadModule('wireVMTools/common/wires.mjs')
export const {restore,dump}=await loadModule('wireVMTools/common/state.mjs')
export const {initial,start}=await loadModule('wireVMTools/diagram/scene.mjs')
export const {parseProgram}=await loadModule('wireVMTools/common/vm.mjs')
export const {hasher}=await loadModule('models/common/encoder.mjs')
export const {space}=await loadModule('models/common/space.mjs')

export async function environment(){
  const item=manifest.active.wireVSS,{joint}=item,files=manifest.assets
  assert.equal(item.sha256,pins.release.policy)
  const load=async f=>{
    assert(Object.hasOwn(files,f)&&f!==item.name+'.zip'&&f!=='nlu/rvss.zip'&&f!=='boundary92.json')
    return Uint8Array.from(read(new URL('../../build/'+f,app),files[f])).buffer
  }
  const openSQL=async()=>initSQL({wasmBinary:await load('sql/sql.wasm')})
  const source={name:item.name,mode:item.mode,arm:item.arm,variant:item.variant,dataset:joint.sourceMenu}
  const engine=await openRuntime({item:source,files,load,parse:parseCircuit,lemmatiseWord,openSQL,tools:withAcknowledgement})
  const settings=JSON.parse(new TextDecoder().decode(await load(joint.settings)))
  const bank=[...settings.bank]
  let past
  const choose=(axis,ids)=>{
    const order=ids?ids.map(id=>settings.bank.find(q=>q.id===id)):
      [...settings.bank.filter(q=>q.id===axis),...settings.bank.filter(q=>q.id!==axis)]
    assert(order.every(Boolean))
    bank.splice(0,bank.length,...order)
  }
  const saved=async body=>{
    assert(typeof past?.replySyntax==='string'&&past.replySyntax.length)
    if(past.body!==undefined)assert.equal(body,past.body)
    return past.replySyntax
  }
  async function activate(extra){
    // Both the outer inference host and the inner transaction coordinator
    // need the same independent-results contract before they close over it.
    const base={...engine,host:{...engine.host,...extra}}
    const active=adjacent(await interviewPolicy(base,settings,{available:bank,
      positions:joint.positions,windowSize:joint.positions}))
    const config=active.lib.config
    config.dataset=sha(sha(config.dataset+'-'+joint.arm)+'-exchanges-v1-'+joint.inputCondition)
    assert.equal(config.dataset,item.dataset)
    assert.equal(config.public.length,pins.release.constants)
    config.limit=active.host.limit=joint.positions
    return exchangeProjection(active,joint.inputCondition,saved)
  }
  const active=await activate({}),config=active.lib.config
  const current=await activate({...editorExecution(['name','property','arrow','size','lookup']),
    sourceOrder:true,nominalSpans:true,composeKnowledge:true})
  assert.deepEqual(current.host.parameterRules,pins.release.declared)
  assert.deepEqual(current.lib.config.ops,config.ops)
  assert.deepEqual(current.lib.config.slots,config.slots)
  const decorate=current.decorate
  current.decorate=(base,state)=>{
    const tx=decorate(base,state),finish=tx.finish
    tx.finish=()=>{
      const result=finish()
      return {...result,teacherResponse:result.response}
    }
    return tx
  }
  const history=async (result,record)=>{
    try{
      const question=result.interviewQuestion
      const bankReading=question?settings.questions.readings.find(t=>t.prompt===question)?.syntax:undefined
      if(question)assert(bankReading)
      // ConversationPlans38/run stored the concatenated body and certified
      // question. exchangeProjection stores the latter as its own wire group.
      const joined=Array.isArray(record.exchange?.request)&&bankReading
      let replySyntax=record.replySyntax
      if(joined){
        if(replySyntax===bankReading)replySyntax=null
        else{
          assert(replySyntax?.endsWith(' || '+bankReading))
          replySyntax=replySyntax.slice(0,-(4+bankReading.length))
        }
      }
      past={...record,replySyntax}
      const next=await active.remember(result)
      if(past.reply!==undefined)assert(past.reply===next.presentation.text||past.reply===next.response)
      if(past.replySyntax!==undefined)assert.equal(next.replySyntax||null,past.replySyntax||null)
      if(joined)assert.equal([next.replySyntax,bankReading].filter(Boolean).join(' || '),record.replySyntax)
      return next
    }finally{past=undefined}
  }
  const variant=flags=>({...active,host:{...active.host,...flags}})
  return {config,current,history,choose,variant,bank:settings.bank,close:()=>active.lib.close?.()}
}

export function syntax(sop,order){
  return order?[reading(parseCircuit,sop,order)]:sop.split(' || ').map(s=>reading(parseCircuit,s))
}

export function recover(entry,turn,keys,bins){
  const text=turn.say??turn.text
  assert.equal(sha(text),entry.text)
  const sop=entry.stepTag==='b'?lines(turn.syntax):turn.syntax
  const check=validateSyntax(text,sop)
  assert(check.valid)
  const candidate=preserveLiterals(text,{check,sop})
  assert.equal(candidate.sop,sop)
  const order=sourceOrder(text,candidate)
  assert(order.length)
  const {data}=align(bins,{keys,order})
  assert.equal(data.spans.length,keys.length)
  assert.equal(sha(JSON.stringify(data)+'\n'),entry.positions)
  return {sop,order,data,parts:syntax(sop,order)}
}
