// Offline graph supervision. No visitor text, policy or editor command parsing.
import assert from 'node:assert/strict'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {edit,vocab} from '../contrasts74/world.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {semanticKey} from '../paths100/design.mjs'
import {argumentKey} from '../clauses99/design.mjs'
import {fold} from '../count104/design.mjs'

export {fold}
export const stage='sketch127',top='../sketch127/',packets=96
export const where=name=>'subscription/'+name+'/'
export const campaigns=['opus','sonnet','haiku'].map(writer=>writer+stage)
export const voices=['workflow','explicit','list','conversation','notation']
const styles=['colour','size','shape','background']
const id=i=>'obj'+(i+1)
const one=(r,items)=>items[r(items.length)]
const seq=n=>Array.from({length:n},(_,i)=>i)
const chain=n=>seq(n-1).map(i=>[i,i+1])
const reverse=pairs=>pairs.map(([a,b])=>[b,a])

// This order defines both the logical graph and the order in which its
// vertices first appear. A receiver can be mentioned before its sender.
export function graphs(n){
  const path=chain(n)
  const all={chain:path}
  if(n>=3){
    const fan=seq(n-1).map(i=>[0,i+1])
    Object.assign(all,{fork:fan,join:reverse(fan),cycle:[...path,[n-1,0]]})
  }
  if(n>=4){
    const mid=Math.floor(n/2)
    const routes=path.filter(([a,b])=>b!==mid)
    Object.assign(all,{
      independent:routes,
      split:[...chain(n-2),[n-3,n-2],[n-3,n-1]],
      merge:reverse([...chain(n-2),[n-3,n-2],[n-3,n-1]]),
      diamond:[[0,1],[0,2],[1,3],[2,3],...path.slice(3)]
    })
  }
  if(n>=5)Object.assign(all,{
    branch:[[0,1],[0,2],[1,3],[2,4],...path.slice(4)],
    twoSources:[[0,1],[2,1],[1,3],[1,4],...path.slice(4)],
    feedback:[...path,[n-1,1]]
  })
  return all
}

// Five cardinalities by five registers by two directions by two casing
// conventions. Rotate secondary attributes and graph kinds within each cell.
export function schedule(packet){
  const rows=[]
  // Rotate independent decks. A graph family or the spelling of a name must
  // not predict a formatting request or a personal aside.
  const deck=(name,items)=>shuffled(items,rng([stage,packet,name]))
  const format=deck('format',seq(100).map(i=>i<25?styles[(packet+i)%4]:null))
  const asides=deck('aside',seq(100).map(i=>(packet+i)%3===0))
  const suffixes=deck('suffix',seq(50).map(i=>(packet+i)%3===0))
  const shapes=[2,3,4,5,6].map(n=>{
    const keys=Object.keys(graphs(n))
    return deck('topology'+n,seq(20).map(i=>keys[(Math.floor(packet/3)*20+i)%keys.length]))
  })
  for(const n of [2,3,4,5,6])for(const voice of voices)
    for(const receiver of [false,true])for(const lower of [false,true]){
      rows.push({n,voice,receiver,lower,topology:shapes[n-2].pop(),style:format.pop(),
        aside:asides.pop(),suffix:!lower&&suffixes.pop()})
    }
  assert.equal(rows.length,100)
  return shuffled(rows,rng([stage,'packet',packet]))
}

const transaction=intents=>({intents,calls:intents.flatMap(t=>t.calls)})
const direct=t=>({...t,hints:[],calls:[t.calls.at(-1)]})
export function draft(spec,theme,index,attempt){
  const seed=digest([stage,'graph',index,theme.family,attempt])
  const r=rng(seed),{n,topology,receiver,style}=spec
  const labels=shuffled(theme.labels,r).slice(0,n).map(x=>spec.lower?x.toLowerCase():x)
  if(spec.suffix)labels[r(n)]+=' '+(1+r(99))
  assert.equal(new Set(labels.map(k=>k.toLowerCase())).size,n)
  const pairs=graphs(n)[topology]
  const arcs=receiver?reverse(pairs):pairs
  assert.deepEqual([...new Set(pairs.flat())].sort((a,b)=>a-b),seq(n))
  assert.equal(new Set(arcs.map(a=>a.join('/'))).size,arcs.length)
  const vertices=labels.map((label,i)=>({label,id:id(i),old:false}))
  const styles=[]
  if(style){
    const label=labels[r(n)],defaultValue={size:'medium',shape:'rounded',colour:'grey'}[style]
    const value=one(r,vocab[style==='background'?'colour':style].filter(k=>k!==defaultValue))
    assert(value&&!labels.includes(value))
    styles.push({label,property:style,value})
  }
  const introduce=labels.flatMap((name,i)=>[
    edit('node',[],[],name),
    ...styles.filter(x=>x.label===name).map(x=>direct(edit(x.property,[vertices[i]],[name],x.value)))
  ])
  const relations=arcs.map(([a,b])=>edit('arrow',[vertices[a],vertices[b]],[labels[a],labels[b]]))
  const whole=transaction([...introduce,...relations.map(direct)])
  const pieces=[transaction(introduce),...relations.map(t=>transaction([t]))]
  const goals=[{kind:'introduce',create:labels,styles,spans:[...labels,...styles.map(s=>s.value)]},
    ...arcs.map(([a,b])=>({kind:'relation',from:labels[a],to:labels[b],create:[],styles:[],
      mention:a<b?'source first':'destination first',spans:[labels[a],labels[b]]}))]
  const scene=initial([]),focus=''
  const program=digest([scene,focus,[whole.calls]])
  const context={topic:theme.setting,kind:'blank',layout:'grouped',graph:topology,
    vertices,voice:spec.voice,style,traversal:arcs[0][0]>arcs[0][1]?'receiver':'sender'}
  return {id:stage+'-'+String(index).padStart(5,'0'),key:program,program,arguments:argumentKey(whole.calls),
    semantic:semanticKey(goals),family:theme.family,fold:fold(theme.family),split:'train',zone:stage,
    context,goals,scene,focus,spec,seed,whole,pieces}
}
