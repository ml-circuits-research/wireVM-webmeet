// The tools as a language model reads them: one name, one description and one way to write a value, for the external
// model of the page and for FunctionGemma (tools/simulation/compare3). wireVSS and toolVSS point at the
// same values of the same menu, so that all four have the same tools (owner, 26 December).
import {get} from '../../wireVMTools/common/wires.mjs'
import {allowedPointer} from '../../wireVMTools/common/policy-contract.mjs'

// What each tool does, in one line. A tool of the menu without a line here is an error in declare().
export const about={
  "draw-node": "Add a node with this name.",
  "draw-arrow": "Draw an arrow from one node to another.",
  "draw-find": "Look up what a name or a description refers to on the drawing. Gives node or arrow ids, or a row of several.",
  "draw-set": "Change a property of a node, an arrow or a row.",
  "draw-scale": "Make a node or a row bigger or smaller.",
  "draw-delete": "Delete a node, an arrow or a row.",
  "draw-remove": "Take an object off the drawing.",
  "draw-rename": "Give a node or an arrow another name.",
  "draw-all": "Take all the nodes as one row.",
  "draw-pair": "Take two nodes as one row.",
  "draw-include": "Add a node to a row.",
  "draw-layout": "Arrange a row of nodes.",
  "draw-links": "Connect the nodes of a row by the arrows its layout suggests.",
  "draw-sketch": "Draw what the message tells about a subject.",
  "draw-discussion": "Switch drawing from the discussion on or off.",
  "draw-inspect": "Tell about one object of the drawing.",
  "draw-inventory": "Tell what is on the drawing.",
  "draw-count": "Count the objects of a kind.",
  "draw-explain": "Explain the last change.",
  "draw-shift": "Move a node by a distance.",
  "draw-move": "Move an object to a side of the drawing.",
  "draw-place": "Put a node beside another.",
  "draw-at": "Put a node at a position.",
  "draw-swap": "Exchange the places of two nodes.",
  "draw-stretch": "Change one side of a node by a distance.",
  "draw-dimensions": "Set the width and the height of a node.",
  "draw-bend": "Bend an arrow.",
  "draw-copy": "Copy a node.",
  "draw-shape": "Add a node of this shape.",
  "draw-group": "Group a row of nodes under a name.",
  "draw-ungroup": "Dissolve a group.",
  "draw-reverse": "Reverse an arrow.",
  "draw-reconnect": "Let an arrow start at another node.",
  "draw-redirect": "Let an arrow end at another node.",
  "draw-select": "Select an object.",
  "draw-undo": "Undo the last change.",
  "draw-redo": "Do again what was undone.",
  "draw-clear": "Remove everything from the drawing.",
  "draw-reset": "Start the drawing again.",
  "draw-cancel": "Say that no tool can do this and change nothing.",
  "draw-ask": "Ask for what is missing.",
  "draw-ask-link": "Ask for the other end of an arrow.",
  "draw-complete-link": "Answer with the missing end of an arrow.",
  "draw-help": "Tell what can be done.",
  "draw-examples": "Give example requests.",
  "draw-export": "Save the drawing as a file.",
  "draw-bar": "Add a bar to the chart.",
  "draw-clear-chart": "Remove the chart.",
  "dialog-reply": "Answer a remark that asks for nothing.",
  "dialog-ask": "Ask for a fact.",
  "dialog-owner": "Ask whose fact it is.",
  "dialog-pending": "Return to the open question.",
  "dialog-pick": "Take one of the offered answers.",
  "dialog-report": "Tell a fact that was found.",
  "dialog-resolve": "Find the person that a word refers to.",
  "frame-link": "Record a person or a thing related to somebody.",
  "frame-find": "Find who has this value.",
  "frame-set": "Record a fact.",
  "frame-lookup": "Look up a recorded fact.",
  "frame-confirm": "Check a recorded fact.",
  "frame-address": "Name a fact without a value.",
  "frame-update": "Change the fact at an address.",
  "frame-get": "Read the fact at an address.",
  "frame-inverse": "Find who has this value of a field.",
  "frame-related": "Find who is related to somebody.",
  "identity-also": "Record that a person is also this to somebody.",
  "identity-except": "Exclude one of the people meant.",
  "knowledge-find": "Look up a word in the library.",
  "knowledge-get": "Read a field of what the library found.",
  "profile-observe": "Record a score the visitor states about themselves.",
  "profile-infer": "Record a score that follows from what the visitor tells.",
  "profile-retract": "Take back a recorded score.",
  "profile-ask": "Ask the next question of the interview.",
  "profile-close": "Close the open question of the interview."
}
export const fixed=new Set(['draw.revision','channel.turn'])
// Types whose constants are written without the prefix of their id. The names are unique within each slot.
const short={'profile.axis':'axis.','profile.score':'score.','dialog.choice':'speech.','profile.action':'action.','profile.status':'status.',
  'dialog.predicate':'field.','knowledge.field':'kb.','frames.direction':'direction.','knowledge.source':'knowledge.','dialog.subject':'party.',
  'draw.issue':'issue.','frames.act':'act.','frames.relation':'relation.','dialog.category':''}
// Slots whose value is a constant of the menu: there the constant is meant when a word of the request reads the same.
export const constant=new Set(['property','direction','position','relation','change','kind'])
export const nameOf=op=>op.slice(5).replaceAll('-','_')
export const clean=s=>String(s).replaceAll('<','‹').replaceAll('>','›').replace(/\s+/gu,' ').trim()

export function menuOf(config){
  return config.ops.slice(1).map((op,k)=>({op,name:nameOf(op),slots:config.slots[k+1].filter(s=>!fixed.has(config.types[k+1][s]))}))
}
const kinds={'draw.node':'node id','draw.edge':'arrow id','draw.object':'id of a node, an arrow or a row','draw.selection':'row id','draw.group':'group id'}
// name, description and arguments of each tool of a menu, with a word on what each argument takes.
export function declare(config){
  return menuOf(config).map(({op,name,slots})=>{
    const types=config.types[config.ops.indexOf(op)]
    if(!about[op.slice(5)])throw Error('No description of '+op)
    return {op,name,description:about[op.slice(5)],slots:slots.map(s=>({name:s,type:types[s],takes:
      constant.has(s)&&types[s]==='vm.value'?'a constant':types[s]==='vm.value'?'words of the request':types[s] in short&&types[s]!=='profile.score'?types[s].split('.')[1]:types[s]==='profile.score'?'1 to 5':kinds[types[s]]??types[s].split('.')[1]+' id'}))}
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
// The drawing by its names and ids, and the question of the interview that stands open with the last score noted.
export function situation(tx,scene){
  const lines=[],nodes=scene.objects.filter(o=>o.kind==='node')
  if(nodes.length)lines.push('Nodes: '+nodes.map(o=>o.id+' '+clean(o.label||'(no name)')).join('; '))
  const groups=scene.objects.filter(o=>o.kind==='group')
  if(groups.length)lines.push('Groups: '+groups.map(o=>o.id+' '+clean(o.label)).join('; '))
  const open=new Set(tx.markers.filter(w=>w.type==='profile.open-reading').map(w=>get(w,'question')))
  const asked=tx.markers.filter(w=>w.type==='profile.question'&&open.has(w.id)).at(-1)
  if(asked)lines.push('Question: '+asked.id+' '+clean(get(asked,'prompt')))
  const noted=tx.markers.filter(w=>w.type==='profile.observation').at(-1)
  if(noted)lines.push('Noted: '+noted.id+' '+get(noted,'axis').slice(5)+' '+get(noted,'score').slice(6))
  return lines
}
export function wiresOf(config,tx){
  const mem=new Map()
  for(const w of [...config.public,...tx.stateWires,...tx.inputWires,...tx.markers])mem.set(w.id,w)
  return mem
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
