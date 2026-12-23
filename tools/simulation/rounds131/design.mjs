// Offline programs for two consecutive changes to a previously committed graph.
import assert from 'node:assert/strict'
import {nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,rng,shuffled,literal} from '../backward31/core.mjs'
import {edit,vocab} from '../contrasts74/world.mjs'
import {tool} from '../drawPlans38/world.mjs'
import {fold} from '../count104/design.mjs'

export {fold}
export const stage='rounds131',packets=60,top='../'+stage+'/'
export const where=name=>'subscription/'+name+'/'
export const campaigns=['opus','sonnet','haiku'].map(w=>w+stage)
export const kinds=['place','decorate','rename','new','newLook','newLink','newBranch',
  'existingLink','separate','linkFirst']
export const other=['revision','connection','addition','appearance','position']
const directions=['above','below','left','right']
const one=(r,items)=>{assert(items.length);return items[r(items.length)]}
export function schedule(packet){
  const rows=[]
  const deck=(field,values)=>shuffled(Array.from({length:100},(_,i)=>values[i%values.length]),rng([stage,field,packet]))
  const after=deck('order',[1,2]),forward=deck('orientation',[true,false]),references=deck('reference',[true,false])
  const styles=deck('speaker',['concise','casual','planning','correction','narrative'])
  const asides=deck('aside',[packet%3===0,packet%3===1,packet%3===2])
  for(const kind of kinds)for(const companion of other)for(const anchorFirst of [false,true]){
    const i=rows.length
    const role=Math.floor(packet/3)
    const side=directions[(i+role)%4]
    rows.push({kind,companion,anchorFirst,side,placementTurn:after[i],
      outgoing:forward[i],aside:asides[i],
      useFocus:references[i],register:styles[i]})
  }
  return shuffled(rows,rng([stage,packet]))
}

// Every action refers to an existing identity or a node created in this turn.
// Find a prior object once on its first use. Later actions reuse the handle.
export function describe(scene,focus,theme,spec,turn,seed,pastLabels=[]){
  const r=rng([stage,seed,turn])
  const existing=shuffled(nodes(scene),r)
  assert(existing.length>=2)
  const selected=existing.find(o=>o.id===focus)
  const startsWithNew=turn===spec.placementTurn?
    ['new','newLook','newLink','newBranch','linkFirst'].includes(spec.kind):spec.companion==='addition'
  const refer=!!selected&&spec.useFocus&&turn===2&&!startsWithNew
  if(refer)existing.unshift(...existing.splice(existing.indexOf(selected),1))
  const [a,b]=existing
  const c=existing[2]??b
  const used=new Set([...existing.map(o=>o.label),...pastLabels].map(s=>s.toLowerCase()))
  const supply=shuffled(theme.labels.filter(x=>!used.has(x.toLowerCase())),r)
  const fresh=()=>{
    let label=supply.pop()
    if(!label){
      const stem=one(r,theme.labels)
      do{label=stem+' '+(1+r(999))}while(used.has(label.toLowerCase()))
    }
    if(r(2))label=label.toLowerCase()
    used.add(label.toLowerCase())
    return label
  }
  const named=new Map(existing.map(o=>[o.id,refer&&o===a?'it':o.label]))
  const original=new Set(named.keys()),known=new Set(),intents=[],goals=[]
  let serial=scene.serial
  const title=o=>named.get(o.id)
  function emit(op,objects,value,args,publicGoal){
    const refs=objects.filter(o=>original.has(o.id)&&!known.has(o.id))
    const hints=refs.map(o=>({phrase:title(o),objects:[o.id],status:'found'}))
    for(const obj of objects)known.add(obj.id)
    const cmd=args?tool(op,args):edit(op,objects,objects.map(title),value).calls.at(-1)
    const calls=[...hints.map(h=>tool('find',{query:literal(h.phrase)})),cmd]
    const intent={action:op,...(value!==undefined?{value}:{})}
    intents.push({intent,hints,calls})
    goals.push(publicGoal)
  }
  function create(){
    const name=fresh(),o={id:'obj'+(++serial),label:name,colour:'grey',background:'',shape:'rounded',size:'medium'}
    named.set(o.id,name)
    emit('node',[],name,null,{add:name})
    return o
  }
  function rename(o){
    const value=fresh()
    emit('rename',[o],value,null,{rename:title(o),newName:value})
    named.set(o.id,value)
  }
  function decorate(o,mode=one(r,['scale','shape','colour','background','size'])){
    const value=mode==='scale'?one(r,['grow','shrink']):one(r,vocab[mode==='background'?'colour':mode].filter(k=>k!==o[mode]))
    emit(mode,[o],value,null,{change:title(o),[({colour:'outline',background:'fill'})[mode]??mode]:value})
  }
  const occupied=new Set(scene.objects.filter(o=>o.kind==='edge').map(o=>o.start+'/'+o.end))
  function edge(a,b){
    assert(a.id!==b.id&&!occupied.has(a.id+'/'+b.id),'Link already present')
    emit('arrow',[a,b],undefined,null,{from:title(a),to:title(b)})
    occupied.add(a.id+'/'+b.id)
    serial++
  }
  function join(a,b,forward=spec.outgoing){return forward?edge(a,b):edge(b,a)}
  function existingLink(){
    const options=existing.flatMap(u=>existing.filter(v=>u!==v&&!occupied.has(u.id+'/'+v.id))
      .map(v=>[u,v]))
    if(!options.length)return join(create(),a)
    const withSelected=options.filter(pair=>pair.includes(a))
    edge(...one(r,withSelected.length?withSelected:options))
  }
  function place(target,anchor,side=spec.side){
    assert.notEqual(target.id,anchor.id)
    emit('place',[target,anchor],undefined,{target:target.id,relation:'p.'+side,anchor:anchor.id},
      {move:title(target),side,relativeTo:title(anchor),mentionFirst:spec.anchorFirst?title(anchor):title(target)})
  }
  function move(target,side=one(r,['up','down','left','right'])){
    emit('move',[target],undefined,{target:target.id,position:'p.'+side},{nudge:title(target),direction:side})
  }
  if(turn===spec.placementTurn){
    // New vertices append at the right of the default row. A new request
    // for that same location would be a no-op. Move its anchor vertically
    // first if the board has no other row, and tell the writer about it.
    const add=['new','newLook','newLink','newBranch','linkFirst'].includes(spec.kind)
    if(add&&spec.side==='right'&&a.y===0)move(a,one(r,['up','down']))
    const o=add?create():a
    switch(spec.kind){
      case 'place':place(a,b);break
      case 'decorate':decorate(a);place(a,b);break
      case 'rename':rename(a);place(a,b);break
      case 'new':place(o,a);break
      case 'newLook':decorate(o);place(o,a);break
      case 'newLink':place(o,a);join(o,a);break
      case 'newBranch':place(o,a);join(o,a);join(o,b,!spec.outgoing);break
      case 'existingLink':place(a,b);existingLink();break
      case 'separate':place(a,b);decorate(c);break
      case 'linkFirst':join(o,a);place(o,b);break
      default:throw Error('Unknown placement family')
    }
  }else{
    switch(spec.companion){
      case 'revision':rename(a);if(r(2))decorate(b);break
      case 'connection':existingLink();if(r(2))decorate(c);break
      case 'addition':{const o=create();join(o,a);if(r(2))decorate(o);break}
      case 'appearance':decorate(a);if(r(2))decorate(b);break
      case 'position':move(a);if(r(2))decorate(a);break
      default:throw Error('Unknown companion family')
    }
  }
  const calls=intents.flatMap(t=>t.calls)
  return {intents,calls,goals,selected:selected?.label??null,
    pronoun:intents.some(t=>t.hints.some(h=>h.phrase==='it')),added:goals.map(g=>g.add??g.newName).filter(Boolean)}
}
