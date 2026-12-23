// Training design. An author gets a topic and two contiguous anchors.
// No user wording, reader, benchmark prompt or neural prediction is used.
import assert from 'node:assert/strict'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {argumentKey} from '../clauses99/design.mjs'
import {fold} from '../count104/design.mjs'
import {focused,labelKinds,modes} from '../pairs96/enumerate.mjs'
import {compareSpans} from '../pairs96/mentions.mjs'
import {situation} from '../pairs96/world.mjs'

export {fold}
export const stage='rectangle108'
export const top='../'+stage+'/'
export const where=name=>'subscription/'+name+'/'
export const campaigns=['opus','sonnet','haiku'].map(v=>v+stage)
export const packets=120
export const operations=['colour','background','size','shape','rename','grow','shrink','arrow']
export const quota={O0:1,O1:3,V0:3,V1:5}
const anchors={
  grow:{O:['bigger','a bit larger','larger','slightly bigger','one size up','a little bigger','one size larger'],
    V:['grow','enlarge','scale up','increase the size of','a little bigger','larger','one size up']},
  shrink:{O:['smaller','a bit smaller','slightly smaller','one size down','a little smaller','one size smaller','scaled down'],
    V:['shrink','scale down','reduce the size of','decrease the size of','a little smaller','smaller','one size down']}
}
const voices=['offhand note','polite request','spoken conversation','professional shorthand',
  'matter of fact','warm and friendly','a change of mind','a colleague in a hurry',
  'conversational','enthusiastic','a restrained suggestion','direct and practical']
const boards=['plain','crowded','linked']
const names=[...modes,'name','name']
// Selection and pronoun both require the one currently selected node.
export const pairs=modes.flatMap(a=>modes.filter(b=>!focused(a)||!focused(b)).map(b=>[a,b]))
const pick=(r,items)=>items[r(items.length)]
const relative=op=>Object.hasOwn(anchors,op)

// Each writer receives the same quotas. The short cycles give every
// operation and cell every reference method. Each directed endpoint pair
// occurs equally often per cell across the three writers together.
export function schedule(packet){
  assert(Number.isInteger(packet)&&packet>=0&&packet<packets)
  const role=packet%3,round=Math.floor(packet/3)
  const random=rng([stage,'packet',packet])
  const out=[]
  function include(kind,op,cell,j){
    const action=relative(op)?'scale':op
    const sequence=shuffled(op==='arrow'?pairs:names,rng([stage,kind,op,cell]))
    const k=kind==='edit'?round*quota[cell]+j+role*40*quota[cell]:packet
    const [subject,destination]=op==='arrow'?sequence[k%sequence.length]:[sequence[k%sequence.length],'-']
    const valueKind=relative(op)?op:op==='rename'?labelKinds[(k+role)%labelKinds.length]:op
    const anchor=relative(op)?pick(random,anchors[op][cell[0]]):null
    out.push({kind,op,action,cell,subject,destination,valueKind,anchor,
      board:pick(random,boards),voice:pick(random,voices)})
  }
  for(const op of operations)for(const [cell,n] of Object.entries(quota)){
    for(let j=0;j<n;j++)include('edit',op,cell,j)
  }
  for(const [i,cell] of Object.keys(quota).entries()){
    include('remark',operations[(round+role+2*i)%8],cell,0)
  }
  assert.equal(out.length,100)
  return shuffled(out,random)
}

export function mentions(goal,spec){
  const [left,right]=goal.references
  const spans=[left.phrase,right?.phrase??spec.anchor??goal.value]
  for(const [i,item] of spans.entries()){
    assert(item&&item.trim()===item&&!item.includes('|||'))
    assert.equal(compareSpans(item,[spans[1-i]]).absent.length,1,'Overlapping anchors')
  }
  return spec.cell[0]==='O'?spans:spans.reverse()
}

export function design(spec,theme,index,attempt){
  const id=stage+'-'+String(index).padStart(5,'0')
  const {kind,action,subject,destination,valueKind,board,cell:orderCell,op:operation}=spec
  const item={pair:id,split:'train',cell:{id:[operation,orderCell,subject,destination,board].join('/'),
    action,subject,destination,valueKind,board,frame:'concise'}}
  const draft=situation(item,theme,attempt)
  const {scene,focus,goal,guide,family}=draft.common
  const mention=mentions(goal,spec)
  goal.spans=mention
  const intent=draft[kind]
  if(kind==='edit'&&action==='arrow'&&orderCell[0]==='V'){
    // Keep the directed arrow itself unchanged. Lookup order follows the
    // author assignment instead of making the first lookup the source by fiat.
    intent.hints.reverse()
    const [a,b,arrow]=intent.calls
    intent.calls=[b,a,arrow]
  }
  const key=digest([scene,focus,[intent.calls]])
  const semantic=semanticKey(kind,goal)
  return {id,family,split:'train',fold:fold(family),zone:stage,kind,operation,orderCell,mention,
    key,program:key,semantic,arguments:argumentKey(intent.calls),seed:draft.seed,spec,goal,scene,focus,
    context:{topic:theme.setting,voice:spec.voice,selected:guide.selected,
      ...(kind==='remark'?{remark:guide.remark}:{})},intent}
}

// The same targets and end result count as one meaning, irrespective of
// the wording, the mode used to describe them or their storage addresses.
export function semanticKey(kind,goal){
  return digest([kind,goal.action,goal.references.map(r=>r.label),goal.value??null])
}
