// What the language model is shown and what it answers with, for one message or one part of it. The converter of the
// training rows and the policy that runs the model use this file, so that both write the same text.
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
import {readFileSync} from 'node:fs'
import {get,all,object} from '../../../wireVMTools/common/wires.mjs'
import {allowedPointer} from '../../../wireVMTools/common/policy-contract.mjs'

const about=JSON.parse(readFileSync(new URL('menu.json',import.meta.url)))
export const fixed=new Set(['draw.revision','channel.turn'])
// Types whose constants are written without the prefix of their id. The names are unique within each slot.
const short={'profile.axis':'axis.','profile.score':'score.','dialog.choice':'speech.','profile.action':'action.','profile.status':'status.',
  'dialog.predicate':'field.','knowledge.field':'kb.','frames.direction':'direction.','knowledge.source':'knowledge.','dialog.subject':'party.',
  'draw.issue':'issue.','frames.act':'act.','frames.relation':'relation.','dialog.category':''}
// Slots whose value is a constant of the menu: there the constant is meant when a word of the request reads the same.
const constant=new Set(['property','direction','position','relation','change','kind'])
export const nameOf=op=>op.slice(5).replaceAll('-','_')
const clean=s=>String(s).replaceAll('<','‹').replaceAll('>','›').replace(/\s+/gu,' ').trim()

export function menuOf(config){
  return config.ops.slice(1).map((op,k)=>({op,name:nameOf(op),slots:config.slots[k+1].filter(s=>!fixed.has(config.types[k+1][s]))}))
}
const kinds={'draw.node':'node id','draw.edge':'arrow id','draw.object':'id of a node, an arrow or a row','draw.selection':'row id','draw.group':'group id'}
// The declarations, as the tools of the chat template of the model.
export function declarations(config){
  const open=new Map()
  for(const w of config.public)if(w.type in short||w.type==='vm.value')(open.get(w.type)??open.set(w.type,[]).get(w.type)).push(faceOf(w))
  return menuOf(config).map(({op,name,slots})=>{
    const types=config.types[config.ops.indexOf(op)]
    if(!about[op.slice(5)])throw Error('No description of '+op)
    const properties=Object.fromEntries(slots.map(s=>[s,{type:'STRING',description:
      constant.has(s)&&types[s]==='vm.value'?'a constant':types[s]==='vm.value'?'words of the request':types[s] in short&&types[s]!=='profile.score'?types[s].split('.')[1]:types[s]==='profile.score'?'1 to 5':kinds[types[s]]??types[s].split('.')[1]+' id'}]))
    return {type:'function',function:{name,description:about[op.slice(5)],parameters:{type:'OBJECT',properties,required:slots}}}
  })
}
// The text of a value the model can point at.
export function faceOf(w,mem){
  if(w.type==='vm.value')return clean(get(w,'text'))
  if(w.type==='profile.live-source'){
    const s=mem?.get(get(w,'syntax'))
    return s?clean(s.slots.filter(q=>q[1]==='str').map(q=>q[2]).join(' ')):w.id
  }
  const prefix=short[w.type]
  return prefix!==undefined&&w.id.startsWith(prefix)?w.id.slice(prefix.length):w.id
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
const words=s=>s.toLowerCase().normalize('NFKC')
// The part of a message that a list of words of its reading covers, as it was written, with its punctuation.
// from: where the parts before it end. later: take the last place it fits, for a row that says only it is not the first.
export function spanOf(text,order,{from=0,later=false}={}){
  const want=words(order.flat().map(p=>p.value).join('')).replace(/[^\p{L}\p{N}]/gu,'')
  let have='';const at=[]
  for(let i=from;i<text.length;){
    const c=String.fromCodePoint(text.codePointAt(i))
    for(const d of words(c).replace(/[^\p{L}\p{N}]/gu,'')){have+=d;for(let k=0;k<d.length;k++)at.push(i)}
    i+=c.length
  }
  const k=!want?-1:later?have.lastIndexOf(want):have.indexOf(want)
  if(k<0)return null
  let a=at[k],b=at[k+want.length-1]+1
  while(a>from&&/["'“‘(\[#-]/u.test(text[a-1]))a--
  while(b<text.length&&/[^\s\p{L}\p{N}]/u.test(text[b])&&!/["“‘(\[]/u.test(text[b])||/["]/u.test(text[b]??'')&&(text.slice(a,b).split('"').length%2===0))b++
  return {text:text.slice(a,b),end:b}
}
export function inputText(tx,scene,text){
  const lines=[],nodes=scene.objects.filter(o=>o.kind==='node')
  if(nodes.length)lines.push('Nodes: '+nodes.map(o=>o.id+' '+clean(o.label||'(no name)')).join('; '))
  const groups=scene.objects.filter(o=>o.kind==='group')
  if(groups.length)lines.push('Groups: '+groups.map(o=>o.id+' '+clean(o.label)).join('; '))
  const open=new Set(tx.markers.filter(w=>w.type==='profile.open-reading').map(w=>get(w,'question')))
  const asked=tx.markers.filter(w=>w.type==='profile.question'&&open.has(w.id)).at(-1)
  if(asked)lines.push('Question: '+asked.id+' '+clean(get(asked,'prompt')))
  const noted=tx.markers.filter(w=>w.type==='profile.observation').at(-1)
  if(noted)lines.push('Noted: '+noted.id+' '+get(noted,'axis').slice(5)+' '+get(noted,'score').slice(6))
  lines.push('Request: '+clean(text))
  return '<start_of_turn>user\n'+lines.join('\n')+'<end_of_turn>\n<start_of_turn>model\n'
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
export function wiresOf(config,tx){
  const mem=new Map()
  for(const w of [...config.public,...tx.stateWires,...tx.inputWires,...tx.markers])mem.set(w.id,w)
  return mem
}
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
// Returns {type,args} for the tools, or throws with what is wrong in the text. A value the request does not offer and an
// id that does not exist are errors here, as a pointer outside its domain is one for the other policies.
export function fromText(config,mem,enc,parsed,revision){
  const k=config.ops.findIndex(op=>op&&nameOf(op)===parsed.name)
  if(k<0)throw Error('No tool '+parsed.name)
  const type=config.ops[k],args={}
  for(const s of Object.keys(parsed.args))if(!config.slots[k].includes(s))throw Error('No argument '+s+' of '+parsed.name)
  for(const [i,s] of config.slots[k].entries()){
    const kind=config.types[k][s]
    if(kind==='draw.revision'){args[s]=revision;continue}
    if(kind==='channel.turn'){args[s]='user';continue}
    if(!Object.hasOwn(parsed.args,s))throw Error('Missing argument '+s+' of '+parsed.name)
    const want=parsed.args[s],found=[]
    for(let j=0;j<enc.handles.length;j++){
      const id=enc.handles[j]
      if(!id||!allowedPointer(config,k,i,enc.types,j))continue
      const w=mem.get(id)
      if(w&&faceOf(w,mem)===want)found.push([id,j<config.public.length])
    }
    if(!found.length)throw Error('No such '+s+': '+want)
    args[s]=(found.find(([,shared])=>shared===constant.has(s))??found[0])[0]
  }
  return {type,args}
}
