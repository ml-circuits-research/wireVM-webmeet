// FunctionGemma as a policy: what it writes is carried out by the tools of the page, or refused; nothing repairs it.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import '../../tools/simulation/starts162/hooks.mjs'   // the reader of the released page
const {loadCandidate}=await import('../../tools/simulation/load.mjs')
import {sentences} from '../../models/common/training/translate.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {signatures,declarations,callText,parseCall} from '../../models/toolLLM/text.mjs'
import {createStrategy} from '../../models/toolLLM/policy.mjs'

const archive=new URL('../../models/review/candidate.zip',import.meta.url).pathname
const {runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{menuOnly:true}),config=runtime.lib.config
after(()=>runtime.lib.close())
// "Paint Kiln red."
const syntax="@x0 syntax.clause form=imperative verb=\"Paint\" modifier=\"red\" complement=$x1\n@x1 syntax.nominal head=\"Kiln\""
const order=[{value:'Paint',first:0,last:0,wires:['x0']},{value:'Kiln',first:1,last:1,wires:['x1']},{value:'red',first:2,last:2,wires:['x0']}]
async function play(answers){
  const asked=[],notes=[],link={async generate(text){asked.push(text);return answers.shift()}}
  const {model}=createStrategy({runtime,link,note:n=>notes.push(n)});model.whole()
  const result=await model.run(runtime,start(initial([['Kiln','blue'],['Glaze','teal']])),sentences(syntax,order),'Paint Kiln red.')
  return {asked,notes,result,colour:result.session.scene.objects.find(o=>o.label==='Kiln').colour}
}
const paint=target=>callText('draw_set',{target,property:'colour',value:'red'}).replace('<end_function_call>','')

test('the model is shown every tool of the menu, by name and arguments',()=>{
  const lines=signatures(config)
  assert.equal(lines.length,config.ops.length-1)
  assert(lines.includes('draw_set(target,property,value)'))
  assert.deepEqual(lines.map(l=>l.split('(')[0]),declarations(config).map(t=>t.function.name))
})
test('a call it writes is carried out, and its result is what it reads next',async()=>{
  const {asked,colour,notes}=await play([paint('obj1'),'<end_of_turn>'])
  assert.equal(colour,'red')
  assert.equal(asked[0],'<start_of_turn>user\nNodes: obj1 Kiln; obj2 Glaze\nRequest: Paint Kiln red.<end_of_turn>\n<start_of_turn>model\n')
  assert(asked[1].startsWith(asked[0]+paint('obj1')+'<end_function_call><start_function_response>response:draw_set{'))
  assert.deepEqual(notes.map(n=>Object.keys(n)[0]),['part','call','end'])
})
test('a text that is no usable call ends the part and changes nothing',async()=>{
  for(const text of ['I painted it.',paint('obj9'),callText('draw_paint',{target:'obj1'}),callText('draw_set',{target:'obj1'})]){
    const {asked,colour,result,notes}=await play([text])
    assert.equal(colour,'blue',text)
    assert.match(result.error,/no usable call/)
    assert.equal(asked.length,1)
    assert(notes.at(-1).wrong)
  }
})
test('a call reads back as it was written',()=>{
  const call={name:'draw_rename',args:{name:'Tenor, sax: {35}',target:'obj1'}}
  assert.deepEqual(parseCall(callText(call.name,call.args)),call)
  assert.equal(parseCall('<start_function_call>call:draw_undo{}<end_function_call> and more'),null)
})
