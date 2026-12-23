// Pre-author assignments only. Each pair has exactly one proposed action.
// Neither visitor wording nor a learned decision is an input.
import assert from 'node:assert/strict'
import {add} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {edit,vocab,world} from '../contrasts74/world.mjs'
import {argumentKey} from '../clauses99/design.mjs'
import {compareSpans} from '../pairs96/mentions.mjs'
import {fold} from '../count104/design.mjs'

export {fold}
export const stage='contrast138',top='../'+stage+'/',packets=60
export const where=name=>'subscription/'+name+'/'
export const campaigns=['opus','sonnet','haiku'].map(w=>w+stage)
export const operations=['colour','background','size','shape','rename','arrow']
export const categories=['reported','opinion','hypothetical','negative']
export const kinds=['edit','remark']
const modes=['name','colour','left','name','shape','right']
const voices=['casual','concise','conversational','professional','reflective','practical','informal','matter of fact']
const treatment=['O0','V0','O0','V0','O1+','V1+','O1-','V1-']
const seq=n=>Array.from({length:n},(_,i)=>i)
const id=n=>stage+'-'+String(n).padStart(5,'0')
const pick=(a,r)=>{assert(a.length);return a[r(a.length)]}
const normal=s=>s.normalize('NFKC').trim().toLowerCase()
export const group=m=>m==='name'?'name':m==='left'||m==='right'?'place':'attribute'

// Each writer has 24 operation/category decks of 40 pairs, and one deck
// of 40 rotating extras. Across all writers every cell gets 125 pairs.
const cache=new Map()
function deck(writer,bucket){
  const key=writer+'/'+bucket
  if(cache.has(key))return cache.get(key)
  const indices=seq(40)
  const mix=(label,items)=>shuffled(items,rng([stage,key,label]))
  const fill=(label,items)=>mix(label,indices.map(j=>items[(writer*1000+bucket*40+j)%items.length]))
  const attrs={subject:fill('subject',modes),destination:fill('destination',modes),
    treatment:fill('treatment',treatment),n:fill('nodes',[4,6,8]),linked:fill('linked',[false,true]),
    focus:fill('focus',['none','none','subject','other']),owner:fill('source',kinds),
    register:fill('register',voices)}
  // Include every mode in both original folds in each full deck.
  const order=mix('fold',indices),seen=new Set(),held=new Set()
  for(const j of order){
    const mode=attrs.subject[j]
    if(!seen.has(mode)){seen.add(mode);held.add(j)}
  }
  const count=9+Number((bucket+writer*7)%25<5+Number(writer!==0))
  for(const j of order)if(held.size<count)held.add(j)
  const result=indices.map(j=>({...Object.fromEntries(Object.entries(attrs).map(([k,v])=>[k,v[j]])),
    fold:held.has(j)?'development':'train'}))
  cache.set(key,result)
  return result
}

export function schedule(packet){
  assert(Number.isInteger(packet)&&packet>=0&&packet<packets)
  const writer=packet%3,round=Math.floor(packet/3)
  const assignments=shuffled(seq(100),rng([stage,packet,'location']))
  const slots=shuffled(seq(50),rng([stage,packet,'pair']))
  return slots.map((i,ordinal)=>{
    const extra=i>=48,j=40*writer+2*round+i%2
    const cell=extra?j%24:i%24
    const index=extra?2*round+i%2:2*round+Math.floor(i/24)
    const {treatment:order,destination,...params}=deck(writer,extra?24:cell)[index]
    const op=operations[cell%6],category=categories[(cell+Math.floor(cell/12))%4]
    const aside=order.endsWith('-')?'negative':order.endsWith('+')?'affirmative':'none'
    const spec={...params,category,op,action:op,cell:order.slice(0,2),aside,
      unrelatedNegation:aside==='negative',destination:op==='arrow'?destination:'-',
      hypotheticalQuestion:category==='hypothetical'&&(extra?Math.floor(j/4):index)%2===0}
    const pair=stage+'-pair-'+String(packet*50+ordinal).padStart(4,'0')
    const indices=assignments.slice(2*ordinal,2*ordinal+2).map(k=>packet*100+k)
    return {pair,indices,spec}
  })
}

// Independent permutations preserve each family's total use and prevent
// either role being predicted from a particular theme. The two half-decks
// do not overlap within a packet. Both partners always use the same fold.
export function allocateFamilies(eligible){
  const decks={},at={train:0,development:0}
  for(const role of Object.keys(at)){
    decks[role]=shuffled(eligible.filter(t=>fold(t.family)===role),rng([stage,role,'theme']))
    assert(decks[role].length)
  }
  return seq(packets).map(packet=>{
    const pairs=schedule(packet)
    for(const role of Object.keys(at)){
      const selected=pairs.filter(p=>p.spec.fold===role)
      const themes=decks[role],n=themes.length
      assert(2*selected.length<=n,'Not enough distinct families in this packet')
      for(const [side,kind] of kinds.entries()){
        const group=seq(selected.length).map(i=>themes[(i+at[role]+side*Math.floor(n/2))%n])
        const order=shuffled(group,rng([stage,role,kind,packet]))
        for(const [j,pair] of selected.entries())pair[kind]=order[j]
      }
      at[role]+=selected.length
    }
    return pairs
  })
}

export function mentions(goal,spec){
  const [a,b]=goal.references
  const pair=[a.phrase,b?.phrase??goal.value]
  for(const [i,phrase] of pair.entries()){
    assert(phrase&&phrase.trim()===phrase&&!phrase.includes('|||'))
    assert.equal(compareSpans(phrase,[pair[1-i]]).absent.length,1,'Overlapping reference and change')
  }
  return spec.cell[0]==='O'?pair:pair.reverse()
}

function common(pair,attempt){
  const spec=pair.spec
  const seed=digest([stage,pair.pair,pair.edit.family,pair.remark.family,attempt])
  const random=rng(seed)
  const owner=pair[spec.owner]
  const names=shuffled(owner.labels,random)
  const ranks=shuffled(seq(spec.n),random)
  const available={colour:shuffled(vocab.colour,random),shape:shuffled(vocab.shape,random)}
  const references=[spec.subject,spec.destination].filter(m=>m!=='-').map((mode,i)=>{
    if(mode==='name')return {mode,label:names.pop(),family:owner.family}
    if(mode==='left'||mode==='right')return {mode,rank:ranks[i]}
    return {mode,attribute:available[mode].pop()}
  })
  let value,renameSource
  if(spec.op==='rename'){
    const label=names.pop()
    const suffix=spec.n===8||random(3)===0?' '+(1+random(99)):''
    value=label+suffix
    renameSource={family:owner.family,label,suffix}
  }else if(spec.op!=='arrow'){
    const choices=vocab[spec.op==='background'?'colour':spec.op]
    value=pick(choices.filter(v=>!references.some(q=>q.attribute===v)),random)
  }
  return {seed,references,value,renameSource}
}

function subjects(w,refs){
  const reserved=refs.filter(ref=>ref.rank!==undefined).map(ref=>w.row[ref.rank])
  const free=w.order.filter(o=>!reserved.includes(o))
  const picked=refs.map(ref=>ref.rank!==undefined?w.row[ref.rank]:free.pop())
  for(const field of ['colour','shape']){
    const used=new Set(refs.filter(r=>r.mode===field).map(r=>r.attribute))
    const palette=vocab[field].filter(v=>!used.has(v))
    for(const o of w.row)o[field]=w.pick(palette)
    for(const [i,q] of refs.entries())if(q.mode===field)picked[i][field]=q.attribute
  }
  return picked
}

function proposal(w,objects,theme,chosen,spec){
  const forbidden=new Set(chosen.references.filter(r=>r.label).map(r=>normal(r.label)))
  if(spec.op==='rename')forbidden.add(normal(chosen.value))
  const names=shuffled(theme.labels.filter(label=>!forbidden.has(normal(label))),w.r)
  for(const o of w.row){
    const source=chosen.references[objects.indexOf(o)]
    o.label=source?.label??names.pop()
    assert(o.label,'No unused label on this board')
  }
  const [target]=objects
  if(spec.op!=='rename'&&spec.op!=='arrow'){
    const field=spec.op
    if(field==='background'||field==='colour'){
      // A requested colour must change the indicated channel only.
      const already=chosen.references.filter(q=>q.mode==='colour').map(q=>q.attribute)
      if(target.colour===chosen.value)target.colour=w.pick(vocab.colour.filter(v=>v!==chosen.value&&!already.includes(v)))
      if(w.r(2))target.background=w.pick(vocab.colour.filter(v=>v!==chosen.value&&v!==target.colour))
    }else if(target[field]===chosen.value){
      const reserved=chosen.references.filter(q=>q.mode===field).map(q=>q.attribute)
      target[field]=w.pick(vocab[field].filter(v=>v!==chosen.value&&!reserved.includes(v)))
    }
  }
  const references=objects.map((o,i)=>{
    const ref=chosen.references[i],mode=ref.mode
    const phrase=mode==='shape'?o.shape+' node':w.hint(o,mode)
    const j=w.row.indexOf(o),role=spec.op==='arrow'?(i?'to':'from'):'target'
    return {role,mode,phrase,object:o.id,label:o.label,rankLeft:j+1,rankRight:w.row.length-j,
      source:ref.family??theme.family}
  })
  const goal={action:spec.op,references,...chosen.value===undefined?{}:{value:chosen.value}}
  goal.spans=mentions(goal,spec)
  return goal
}

function connected(w,objects){
  const choices=w.row.flatMap(a=>w.row.filter(b=>a!==b&&!(objects.includes(a)&&objects.includes(b))).map(b=>[a,b]))
  let scene=w.scene
  for(const [a,b] of shuffled(choices,w.r).slice(0,1+w.r(w.row.length-1))){
    ;[scene]=add(scene,'edge','',{start:a.id,end:b.id})
  }
  return {...scene,revision:0}
}

export function proposed(goal,spec,kind){
  if(kind==='remark')return edit('remark')
  const op=goal.action
  const item=edit(op,goal.references.map(ref=>({id:ref.object})),goal.references.map(ref=>ref.phrase),goal.value)
  if(op==='arrow'&&spec.cell[0]==='V'){
    const [a,b,line]=item.calls
    item.calls=[b,a,line]
    item.hints.reverse()
  }
  return item
}

export const semanticKey=(kind,goal)=>digest([kind,goal.action,goal.references.map(r=>r.label),goal.value??null])
export function design(pair,attempt){
  const chosen=common(pair,attempt)
  return kinds.map((kind,j)=>{
    const theme=pair[kind]
    const spec={...pair.spec,kind}
    assert(spec.fold===fold(theme.family)&&theme.split==='train')
    const seed=digest([chosen.seed,kind,theme.family])
    const w=world(seed,spec.n)
    const objects=subjects(w,chosen.references)
    const goal=proposal(w,objects,theme,chosen,spec)
    const scene=spec.linked?connected(w,objects):w.scene
    const focus=spec.focus==='subject'?objects[0].id:
      spec.focus==='other'?w.pick(w.row.filter(o=>!objects.includes(o))).id:''
    const intent=proposed(goal,spec,kind)
    const key=digest([scene,focus,[intent.calls]])
    return {id:id(pair.indices[j]),pair:pair.pair,twin:id(pair.indices[1-j]),kind,operation:spec.op,
      family:theme.family,split:'train',fold:spec.fold,zone:stage,key,program:key,
      arguments:argumentKey(intent.calls),semantic:semanticKey(kind,goal),orderCell:spec.cell,
      spec,seed,goal,scene,focus,mention:goal.spans,context:{topic:theme.setting,voice:spec.register,
        selected:w.row.find(o=>o.id===focus)?.label??null,...kind==='remark'?{remark:spec.category}:{}},
      sources:{nameFamily:pair[spec.owner].family,rename:chosen.renameSource??null,seed:chosen.seed},intent}
  })
}
