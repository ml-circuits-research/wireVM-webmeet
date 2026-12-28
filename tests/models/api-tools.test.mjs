// The external model has the tools of the local policies and runs through the same path. The provider is a stand-in here.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import '../../tools/simulation/starts162/hooks.mjs'   // the reader of the released page
import {sentences} from '../../models/common/training/translate.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {declare} from '../../models/apiLLM/tool-text.mjs'
import {CHUNK_WIRES,POLICY,toolsFor} from '../../models/apiLLM/instructions.mjs'
import {createStrategy,most} from '../../models/apiLLM/policy.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {declarations} from '../../tools/simulation/compare3/view.mjs'

const {loadCandidate}=await import('../../tools/simulation/load.mjs')
const archive=new URL('../../models/review/candidate.zip',import.meta.url).pathname
const {runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{menuOnly:true}),config=runtime.lib.config
after(()=>runtime.lib.close())
// "Paint Kiln red."
const syntax="@x0 syntax.clause form=imperative verb=\"Paint\" modifier=\"red\" complement=$x1\n@x1 syntax.nominal head=\"Kiln\""
const order=[{"value": "Paint", "first": 0, "last": 0, "wires": ["x0"]}, {"value": "Kiln", "first": 1, "last": 1, "wires": ["x1"]}, {"value": "red", "first": 2, "last": 2, "wires": ["x0"]}]
const board=()=>start(initial([['Kiln','blue'],['Glaze','teal']]))
async function play(answers,api={}){
  const seen=[],client={model:'stand-in',async step(input){seen.push(input);const pick=answers.shift();return {pick,usage:{inputTokens:10,outputTokens:1}}}}
  const {model}=createStrategy({runtime,client,api:{...api,label:'stand-in'}});model.whole()
  const result=await model.run(runtime,board(),sentences(syntax,order),'Paint Kiln red.')
  if(process.env.SHOW)console.error(result.error,result.apiLines)
  return {seen,result}
}
const set={name:'draw_set',args:{target:'obj1',property:'colour',value:'red'}},stop={name:'stop',args:{}}
const colour=r=>r.session.scene.objects.find(o=>o.label==='Kiln').colour

test('every tool of the menu is declared once, to the external model and to FunctionGemma alike',()=>{
  const names=config.ops.slice(1).map(op=>op.slice(5).replaceAll('-','_')),told=toolsFor(config)
  assert.deepEqual(told.map(t=>t.name),[...names,'stop'])
  assert.deepEqual(declarations(config).map(t=>t.function.name),names)
  for(const [i,t] of declare(config).entries())assert(told[i].description.startsWith(t.description))
  for(const name of POLICY.match(/\b(?:draw|dialog|profile|knowledge|frame)_[a-z_]+/g))assert(names.includes(name),name)
})
test('a call is carried out by the tools of the page',async()=>{
  const {seen,result}=await play([set,stop])
  assert.equal(colour(result),'red')
  assert.equal(seen.length,2)
  assert.match(seen[0].text,/Nodes: obj1 Kiln; obj2 Glaze/)
  assert.match(seen[0].text,/The part to carry out: Paint Kiln red\./)
  assert.match(seen[1].text,/Calls so far\ndraw_set/)
  assert.equal(result.usage.inputTokens,20)
})
test('a value that is not there is told to the model, never replaced',async()=>{
  const {seen,result}=await play([{name:'draw_set',args:{target:'obj9',property:'colour',value:'red'}},set,stop])
  assert.equal(colour(result),'red')
  assert.match(seen[1].text,/obj9.*was not carried out/)
  const lost=await play([null,{name:'paint',args:{}},{name:'draw_set',args:{}}])
  assert.ok(lost.result.error)
  assert.equal(colour({session:lost.result.session}),'blue')
  assert.equal(lost.seen.length,3)
})
test('a message ends after the largest number of paid requests',async()=>{
  const again=Array.from({length:most+5},(_,i)=>({name:'draw_set',args:{target:i%2?'obj1':'obj2',property:'colour',value:'red'}}))
  const {seen}=await play(again)
  assert.equal(seen.length,most)
})
test('the key stays out of what the page shows',async()=>{
  const {result}=await play([{name:'draw_set',args:{target:'sk-secret',property:'colour',value:'red'}},stop],{key:'sk-secret'})
  assert(!JSON.stringify(result.apiLines).includes('sk-secret'))
})
test('SOP syntax can stand in place of the sentence',async()=>{
  const {seen}=await play([set,stop],{syntax:true})
  assert.match(seen[0].text,/syntax\.nominal head="Kiln"/)
  assert(!seen[0].text.includes('Paint Kiln red.'))
  assert.equal(seen[0].system,POLICY)
})
test('syntactic-chunk wires stand in place of the sentence and include wire instructions',async()=>{
  const chunked={
    words:['Paint','Kiln','red'],
    spans:[[0,5],[6,10],[11,14]],
    chunks:[
      {id:'k1',text:'Paint',kind:'verb',request:1,first:0,last:0,form:'imperative'},
      {id:'k2',text:'Kiln',kind:'nominal',request:1,first:1,last:1,verb:'k1',role:'complement'},
      {id:'k3',text:'red',kind:'modifier',request:1,first:2,last:2,verb:'k1'}
    ]
  }
  const reading=messageReading('Paint Kiln red.',chunked)
  const prev=runtime.host.syntacticChunker
  runtime.host.syntacticChunker=true
  try{
    const seen=[],client={model:'stand-in',async step(input){seen.push(input);return {pick:[set,stop][seen.length-1],usage:{inputTokens:10,outputTokens:1}}}}
    const {model}=createStrategy({runtime,client,api:{syntax:true,label:'stand-in'}});model.whole()
    const result=await model.run(runtime,board(),reading,'Paint Kiln red.')
    assert.equal(colour(result),'red')
    assert.match(seen[0].text,/The part to carry out, as syntactic-chunk wires:\n@k1 syntactic-chunk text="Paint" kind=verb request=1 form=imperative/)
    assert.match(seen[0].text,/@k2 syntactic-chunk text="Kiln" kind=nominal request=1 verb=\$k1 role=complement/)
    assert(!seen[0].text.includes('syntax.nominal'))
    assert(!seen[0].text.includes('Paint Kiln red.'))
    assert.equal(seen[0].system,POLICY+'\n\n'+CHUNK_WIRES)
    assert.match(result.apiLines[0],/syntactic-chunk wires/)
    // NL Direct with syntacticChunker keeps plain POLICY and sends the text
    const seenNL=[],clientNL={model:'stand-in',async step(input){seenNL.push(input);return {pick:[set,stop][seenNL.length-1],usage:{inputTokens:10,outputTokens:1}}}}
    const {model:modelNL}=createStrategy({runtime,client:clientNL,api:{label:'stand-in'}});modelNL.whole()
    const resNL=await modelNL.run(runtime,board(),reading,'Paint Kiln red.')
    assert.equal(colour(resNL),'red')
    assert.equal(seenNL[0].system,POLICY)
    assert.match(seenNL[0].text,/The part to carry out: Paint Kiln red\./)
    assert(!seenNL[0].text.includes('syntactic-chunk'))
  }finally{runtime.host.syntacticChunker=prev}
})
