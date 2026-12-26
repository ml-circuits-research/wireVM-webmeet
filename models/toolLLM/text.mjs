// What FunctionGemma is shown and what it answers with, for one message or one part of it. The converter of the training
// rows (tools/simulation/compare3) and the policy that runs the model use this file, so that both write the same text.
//
// The model is shown, after the declarations of the tools:
//   Nodes      the names on the drawing with their ids. wireVSS and toolVSS are shown the drawing without its content,
//              and links from the words of the request to the nodes and arrows that have that name.
//   Question   the question of the interview that stands open, where there is one, and the last score noted.
//   Request    the text of the message or of its part. The two others get its syntactic reading.
// and after each of its calls what the tool answered: ids, the status, the reason of a refusal.
// It answers with one function call, in the format of FunctionGemma, or ends its turn. An argument is the text of a
// value, a constant of the menu by its name, or an id. An argument that has one legal value (the current revision of
// the drawing, the visitor as the speaker) is not declared, and the policy adds it.
// The names, the descriptions and the values are those of models/apiLLM/tool-text.mjs, shared with the external model.
import {get,all,object} from '../../wireVMTools/common/wires.mjs'
import {declare,fixed,nameOf,clean,faceOf,situation} from '../apiLLM/tool-text.mjs'
export {fixed,nameOf,menuOf,faceOf,spanOf,wiresOf,fromText} from '../apiLLM/tool-text.mjs'

// The declarations, as the tools of the chat template of the model: the long form, for a model that was not fitted.
// The same tools and arguments, a line each and without a description: 602 tokens for 4,601. A fitted model knows what
// they mean, and in a browser, on one thread, the long form takes 53 seconds to read before the first answer, this 9.
export const signatures=config=>declarations(config).map(({function:f})=>f.name+'('+Object.keys(f.parameters?.properties??{}).join(',')+')')
export function declarations(config){
  return declare(config).map(({name,description,slots})=>({type:'function',function:{name,description,parameters:{type:'OBJECT',
    properties:Object.fromEntries(slots.map(s=>[s.name,{type:'STRING',description:s.takes}])),required:slots.map(s=>s.name)}}}))
}
export const escape='<escape>'
export function callText(name,args){
  return '<start_function_call>call:'+name+'{'+Object.keys(args).sort().map(k=>k+':'+escape+args[k]+escape).join(',')+'}<end_function_call>'
}
// One call as the model writes it, or null for anything else.
export function parseCall(text){
  const m=/^<start_function_call>call:([a-z_]+)\{(.*)\}<end_function_call>$/su.exec(text.trim())
  if(!m)return null
  const args={};let rest=m[2]
  while(rest){
    const a=/^([a-z]+):<escape>(.*?)<escape>(,|$)/su.exec(rest)
    if(!a||Object.hasOwn(args,a[1]))return null
    args[a[1]]=a[2];rest=rest.slice(a[0].length)
  }
  return {name:m[1],args}
}
export function inputText(tx,scene,text){
  return '<start_of_turn>user\n'+[...situation(tx,scene),'Request: '+clean(text)].join('\n')+'<end_of_turn>\n<start_of_turn>model\n'
}
// What a tool answered: what a later call can point at, the status, the reason of a refusal.
export function answerText(name,rows){
  const out={},put=(k,v)=>{(out[k]??=[]).push(clean(v))}
  for(const w of rows){
    if(w.type.startsWith('tool.')||['draw.revision','draw.view','draw.focus','draw.layout','draw.history'].includes(w.type))continue
    if(object(w))put('made',w.id)
    else if(w.type==='draw.selection'){put('row',w.id);for(const m of all(w,'member'))put('members',m)}
    else if(w.type==='draw.outcome'){put('status',get(w,'status'));for(const o of all(w,'object'))put('object',o)}
    else if(w.type==='draw.result'||w.type==='vm.result')put('status',get(w,'status'))
    else if(w.type==='host.rejection'){put('status','refused');put('reason',get(w,'reason')||get(w,'text')||get(w,'issue'))}
    else if(w.type==='knowledge.batch')put('batch',w.id)
    else if(['dialog.address','dialog.finding','dialog.entity'].includes(w.type))put(w.type.split('.')[1],w.id)
  }
  if(!Object.keys(out).length)out.status=['done']
  return '<start_function_response>response:'+name+'{'+Object.keys(out).sort().map(k=>k+':'+escape+[...new Set(out[k])].join(' ')+escape).join(',')+'}<end_function_response>'
}
export const endText='<end_of_turn>'
// A call of the tools as the text of the model, and back. mem holds every wire published so far.
export function toText(config,mem,{type,args}){
  const types=config.types[config.ops.indexOf(type)],shown={}
  for(const [k,id] of Object.entries(args)){
    if(fixed.has(types[k]))continue
    const w=mem.get(id)
    if(!w)throw Error('Unknown pointer '+id)
    shown[k]=faceOf(w,mem)
  }
  return callText(nameOf(type),shown)
}
