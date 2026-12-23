// Offline typed plans only. No utterance is available during construction.
import assert from 'node:assert/strict'
import {edit as advance,initial,add,nodes,start} from '../../../wireVMTools/diagram/scene.mjs'
import {openState,readState} from '../../../wireVMTools/common/state.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {edit,verify,vocab} from '../contrasts74/world.mjs'

export const actions=['rename','node','arrow','size','scale','colour','background','shape']
const styles=actions.slice(3)
const pick=(r,items)=>{assert(items.length);return items[r(items.length)]}
const sized=k=>k==='size'||k==='scale'
const fields=k=>sized(k)?'size':k
const creation=k=>k==='node'||k==='rename'
const rank=['','first','second','third','fourth','fifth','sixth','seventh','eighth']
const styleBy={shape:vocab.shape,size:vocab.size,colour:vocab.colour,background:vocab.colour}
const voices=['brief colleague','polite question','spoken request','desired end state',
  'note to an editor','informal chat','direct instruction','fragmentary shorthand']
const reasons=['audience needs','a recent revision','a confusing detail','a practical constraint',
  'an upcoming handover','a previous draft','a colleague’s feedback','an event in the project']
const structures=['one sentence','one sentence','brief related sentences','one sentence with an aside','natural free form']
const singles=['one sentence','two sentences, one is context','a short explanation plus the edit',
  'one sentence with an aside','several related sentences with one edit']
function quota(packet){
  const remaining=Object.fromEntries(actions.map((a,i)=>[a,31+Number(Math.floor(i/2)===packet%4)]))
  function take(k){
    assert(remaining[k]>0,k)
    remaining[k]--
    return k
  }
  return {remaining,take}
}

// A packet has 25 plans of each length and 250 edits. The two extra slots
// rotate among the eight actions. A scene cannot depend on a future edit.
export function schedule(packet){
  assert(Number.isInteger(packet)&&packet>=0&&packet<100)
  const random=rng(['clauses99',packet])
  const {remaining,take}=quota(packet)
  const slots=[],free=[]
  const field=(action,...subjects)=>({action:take(action),subjects})
  const style=(used=[])=>pick(random,styles.filter(v=>!used.includes(fields(v))&&remaining[v]))
  for(let count=1;count<=4;count++)for(let i=0;i<25;i++){
    const goals=Array(count)
    const empty=i<(count===1?1:count===2?3:4)
    let structure=empty?'empty':count===1?'single':i<7?'fresh':i<11?'renamed':i<15?'same':'independent'
    if(empty){
      goals[0]=field('node','newA')
      if(count===2)goals[1]=field(style(),'newA')
      if(count===3){
        if(i<2){
          goals[1]=field('node','newB')
          goals[2]=field('arrow',...shuffled(['newA','newB'],random))
        }else{
          goals[1]=field(style(),'newA')
          goals[2]=field(style([fields(goals[1].action)]),'newA')
        }
      }
      if(count===4){
        const at=1+random(2)
        goals[at]=field('node','newB')
        goals[3-at]=field(style(),at===1&&random(2)?'newB':'newA')
        goals[3]=field('arrow',...shuffled(['newA','newB'],random))
      }
    }else if(!['independent','single'].includes(structure)){
      const made=structure==='fresh',shared=made?'newA':'primary'
      const first=random(count-1)
      const next=structure==='same'?first+1:first+1+random(count-first-1)
      goals[first]=field(made?'node':structure==='renamed'?'rename':style(),shared)
      if(random(3)===0)goals[next]=field('arrow',...shuffled([shared,'peer'],random))
      else goals[next]=field(style([fields(goals[first].action)]),shared)
    }
    for(let j=0;j<count;j++)if(!goals[j])free.push({goals,j})
    slots.push({count,structure,goals,voice:voices[(i+packet+count)%voices.length],
      sentence:(count===1?singles:structures)[(i+packet)%5],reason:reasons[(packet+i+2*count)%reasons.length]})
  }
  const pool=shuffled(actions.flatMap(a=>Array(remaining[a]).fill(a)),random)
  assert.equal(pool.length,free.length)
  for(const {goals,j} of free){
    const kind=pool.pop()
    const name='solo'+j
    goals[j]=field(kind,...(kind==='arrow'?[name,name+'End']:[kind==='node'?'new'+j:name]))
  }
  assert(Object.values(remaining).every(x=>x===0))
  return shuffled(slots,random)
}

function describe(scene,object,mode,r){
  const order=nodes(scene).sort((a,b)=>a.x-b.x)
  const where=order.findIndex(o=>o.id===object.id)
  assert(where>=0)
  if(mode==='name')return object.label
  if(mode==='selection')return pick(r,['the selected node','the selection'])
  if(mode==='pronoun')return pick(r,['it','this one','that one','this node','that node'])
  if(mode==='left')return where===0?'leftmost node':rank[where+1]+' from the left'
  if(mode==='right')return where===order.length-1?'rightmost node':rank[order.length-where]+' from the right'
  return object[mode]+' node'
}
function references(scene,objects,focus,step,linked,r){
  const previous=linked.find(i=>i>=0)
  const ordered=nodes(scene)
  const refs=[]
  for(const [j,obj] of objects.entries()){
    const canPoint=obj.id===focus
    const follow=linked[j]!==-1
    const modes=['name','name']
    if(!follow){
      if(ordered.length>1)modes.push('left','right')
      for(const k of ['shape','colour','size'])if(ordered.filter(o=>o[k]===obj[k]).length===1)modes.push(k)
    }
    if(canPoint)modes.push('selection','pronoun','pronoun')
    // Keep some later references completely explicit, especially on a chain.
    const mode=follow&&canPoint&&r(2)?'pronoun':pick(r,modes)
    const role=objects.length===1?'target':j===0?'from':'to'
    refs.push({role,mode,object:obj.id,label:obj.label,phrase:describe(scene,obj,mode,r)})
  }
  assert(previous===undefined||previous<step)
  return refs
}

function startingBoard(spec,theme,r){
  const labels=shuffled(theme.labels,r)
  const introduced=new Set(spec.goals.filter(g=>g.action==='node').flatMap(g=>g.subjects))
  const existing=[...new Set(spec.goals.flatMap(g=>g.subjects).filter(k=>!introduced.has(k)))]
  const reserved=spec.goals.filter(g=>creation(g.action)).length
  const nMax=labels.length-reserved,nMin=Math.max(2,existing.length)
  const empty=spec.structure==='empty'
  assert(empty?!existing.length:nMax>=nMin)
  const count=empty?0:nMin+r(nMax-nMin+1)
  const rich=count&&r(4)!==0
  const colours=shuffled(vocab.colour,r)
  const used=labels.splice(0,count)
  let scene=initial(used.map((name,i)=>[name,rich?colours[i]:'grey']))
  const order=shuffled(nodes(scene),r)
  if(rich){
    scene.layout.manual=true
    const shapes=shuffled(vocab.shape,r),sizes=shuffled(vocab.size,r)
    for(const [i,node] of order.entries())Object.assign(node,{x:i*800,shape:shapes[i],size:sizes[i%sizes.length]})
  }
  const idMap=new Map(existing.map((k,i)=>[k,order[i].id]))
  if(count>2&&r(3)===0){
    const avoid=spec.goals.filter(g=>g.action==='arrow').map(g=>g.subjects.map(s=>idMap.get(s)))
    const choices=order.flatMap(a=>order.filter(b=>a.id!==b.id&&
      !avoid.some(ids=>ids.includes(a.id)&&ids.includes(b.id))).map(b=>[a.id,b.id]))
    for(const [start,end] of shuffled(choices,r).slice(0,1+r(count-1))){
      ;[scene]=add(scene,'edge','',{start,end})
    }
    scene.revision=0
  }
  const primary=spec.goals[0].subjects.map(k=>idMap.get(k)).filter(Boolean)
  const focus=primary.length&&r(2)?pick(r,primary):count&&r(3)===0?pick(r,order).id:''
  const board=empty?'empty':scene.objects.length>count?'linked':!rich?'plain':count>=6?'crowded':'styled'
  return {scene,idMap,labels,focus,board}
}

// Direct state advancement is used only to prepare the next typed draft.
// Both complete and grouped executor witnesses are required separately below.
function effect(host,scene,action,objects,value){
  const target=objects[0]?.id
  if(action==='arrow')return advance(host,scene,action,{from:target,to:objects[1].id})
  if(creation(action))return advance(host,scene,action,{target,name:value})
  if(action==='scale')return advance(host,scene,action,{target,direction:value})
  return advance(host,scene,'set',{target,property:action,value})
}
function chooseValue(action,obj,labels,r){
  if(creation(action)){assert(labels.length);return labels.pop()}
  if(action==='arrow')return
  if(action==='scale')return obj.size===vocab.size[0]?'grow':
    obj.size===vocab.size.at(-1)?'shrink':pick(r,['grow','shrink'])
  return pick(r,styleBy[action].filter(v=>v!==obj[action]&&
    (action!=='background'||v!==obj.colour)&&(action!=='colour'||v!==obj.background)))
}
export const argumentKey=calls=>digest(calls.map(c=>[c.type,Object.entries(c.args).sort(([a],[b])=>a<b?-1:a>b?1:0)]))
// On a retry the same change may address the most recent creation instead.
// Reshaping an earlier creation in a single transaction can append it again
// after the other nodes, while an edit in a subsequent turn keeps it in place.
// Keep the first, unsuccessful draft in the attempt ledger and reverify both.
export function candidateGoals(spec,attempt){
  if(!attempt)return spec.goals
  const born=new Set()
  let newest
  return spec.goals.map(slot=>{
    if(slot.action==='node'){
      newest=slot.subjects[0]
      born.add(newest)
    }
    if(slot.action==='shape'&&born.has(slot.subjects[0])&&slot.subjects[0]!==newest)
      return {...slot,subjects:[newest]}
    return slot
  })
}
export function propose(host,spec,theme,index,attempt){
  const seed=digest(['clauses99',index,theme.family,attempt])
  const r=rng(seed)
  const {scene,focus,labels,idMap,board}=startingBoard(spec,theme,r)
  const prior=new Map(),dependency=new Map()
  const goals=[],intents=[],states=[]
  let current=scene,selected=focus
  for(const [i,slot] of candidateGoals(spec,attempt).entries()){
    const {action,subjects}=slot
    const objects=action==='node'?[]:subjects.map(k=>nodes(current).find(o=>o.id===idMap.get(k)))
    assert(objects.every(Boolean))
    const linked=objects.map(o=>prior.get(o.id)??-1)
    const after=[...new Set(linked.filter(x=>x>=0))].sort((a,b)=>a-b)
    const refs=references(current,objects,selected,i,linked,r)
    const value=chooseValue(action,objects[0],labels,r)
    const names=refs.map(h=>h.phrase)
    const spans=[...names,...(value!==undefined&&action!=='scale'?[value]:[])]
    assert.equal(new Set(spans.map(s=>s.toLowerCase())).size,spans.length,'Repeated required span')
    const intent=edit(action,objects,names,value)
    const dependencies=refs.map(ref=>dependency.get(ref.object)??
      (ref.mode==='selection'||ref.mode==='pronoun'?ref.mode:ref.mode==='name'?'existing':'description'))
    goals.push({action,...value!==undefined?{value}:{},references:refs,spans,after,
      dependency:dependencies.join('+')||'creation'})
    intents.push(intent)
    const [next,id]=effect(host,current,action,objects,value)
    assert.equal(next.revision,current.revision+1)
    assert(id)
    // The live editor projects its graph back to a scene after each change.
    // The constructor and projection use different object key orders.
    const projected=readState(host,openState(host,start(next))).scene
    assert.deepEqual(projected,next)
    states.push({effect:digest(projected),focus:id})
    if(action==='node')idMap.set(subjects[0],id)
    if(action!=='arrow'){
      prior.set(id,i)
      dependency.set(id,action==='node'?'fresh':action==='rename'?'renamed':'same')
    }
    current=projected
    selected=id
  }
  const id='clauses99-'+String(index).padStart(5,'0')
  const context={topic:theme.setting,board,structure:spec.structure,dependencies:goals.map(g=>g.dependency),
    sentence:spec.sentence,voice:spec.voice}
  const guide={setting:theme.setting,sentence:spec.sentence,voice:spec.voice,reason:spec.reason,
    reasonAt:r(goals.length),mention:goals.map(g=>g.action==='arrow'?pick(r,['destination first','source first']):
      pick(r,['subject first','change first','free order']))}
  const calls=intents.flatMap(t=>t.calls)
  const program=digest([scene,focus,[calls]])
  return {id,key:program,program,arguments:argumentKey(calls),family:theme.family,split:'train',zone:'clauses99',
    context,guide,scene,focus,goals,seed,states,intents}
}

export function witness(runtime,draft){
  const {intents,states,...plan}=draft
  const {scene,focus}=plan
  const before=digest(scene)
  const trail=verify(runtime,scene,[intents],focus)
  const steps=verify(runtime,scene,intents.map(intent=>[intent]),focus)
  assert.equal(trail.length,1)
  assert.equal(steps.length,intents.length)
  const summary=({effect,focus})=>({effect,focus})
  assert.deepEqual(steps.map(summary),states)
  assert.deepEqual(summary(steps.at(-1)),summary(trail[0]))
  assert.equal(digest(scene),before)
  assert.equal(digest([scene,focus,trail.map(t=>t.calls)]),plan.program)
  assert.equal(argumentKey(trail[0].calls),plan.arguments)
  return {...plan,trail,steps}
}
