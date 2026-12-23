// Ordered training goals and numerical roles. No visitor text is produced.
import assert from 'node:assert/strict'
import {add,initial,nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {parse,readValue} from '../../../wireVMTools/common/parser.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {vocab} from '../contrasts74/world.mjs'
import {data} from '../quantity100/sources.mjs'

export const top='../count104/'
export const campaigns=['opuscount104','sonnetcount104','haikucount104']
export const where=name=>'subscription/'+name+'/'
export const fold=family=>parseInt(digest(family).slice(0,8),16)%5===0?'development':'train'
export const stage='count104'
const pick=(a,r)=>a[r(a.length)]
const voices=['brief spoken request','confident colleague','a sketch in progress','informal note',
  'polite request','a revision to an old plan','a follow-up from a meeting','a practical constraint']
const settings=['budget','edition','delivery day','time available','a page reference',
  'a different project','a prior draft','the size of the audience','an event','a shift change']

export function words(index){
  const result=new Map()
  for(const row of parse(data('worlds/common/w.lang.en/shards/number-words.sop'),{ordered:true})){
    if(row.type!=='w.lang.en.number'||row.attrs.kind?.[0]!=='cardinal')continue
    const value=Number(row.attrs.value[0]),word=readValue(row.attrs.text[0]).v
    if(value>=1&&value<=100&&index.get(word)?.value===value){
      assert(!result.has(value))
      result.set(value,word)
    }
  }
  assert.equal(result.size,100)
  return result
}

// Each writer sees a complete pass over 1..100, then 300 small quantities.
// Matched quantity/name rows share the salient number, form and board condition.
// A writer never gets two packets for the same plan.
export function schedule(packet){
  assert(Number.isInteger(packet)&&packet>=0&&packet<30)
  const writer=packet%3,cycle=Math.floor(packet/3)
  const random=rng([stage,'packet',packet])
  const mix=shuffled(Array.from({length:10},(_,i)=>i),random)
  const rows=[]
  for(let j=0;j<40;j++){
    const value=j<10?10*cycle+mix[j]+1:1+(cycle*30+j-10+writer*5)%12
    const phase=(value+writer)%3
    const form=(value+writer+Math.floor(j/10)+cycle)%2?'digit':'word'
    // Exactly ten mixed blank and ten mixed occupied examples in each arm.
    const overflow=Array.from({length:10},(_,i)=>i+10*cycle+1).filter(n=>(n+writer)%3===1).length
    const mixed=j<10?phase===1:j<30-overflow
    const blank=j<10?phase===0:j<20
    const order=mixed?(random(2)?'first':'last'):'alone'
    const format=mixed?pick(['plain','suffix','prefix','code','suffix','hyphen'],random):null
    for(const kind of ['count','name'])rows.push({kind,value,form,order,blank,format})
  }
  for(let j=0;j<20;j++)rows.push({kind:'remark',value:1+(j+cycle*20+writer*7)%100,
    form:j%2?'word':'digit',order:'none',blank:false,format:null})
  return shuffled(rows,random)
}

function sceneFor(spec,labels,r){
  if(spec.blank)return {scene:initial([]),focus:''}
  const ink=shuffled(vocab.colour,r),plain=!r(4)
  const labelsOnBoard=labels.slice(0,2+r(5))
  // Include occupied auto-names and numeric-looking existing subjects.
  switch(r(6)){
    case 0:labelsOnBoard[0]='Node';break
    case 1:labelsOnBoard[1]='Node '+pick([2,3,4,5,6,7,8,9].filter(v=>v!==spec.value),r);break
    case 2:labelsOnBoard[0]=String(spec.value%100+1);break
  }
  assert.equal(new Set(labelsOnBoard.map(x=>x.toLowerCase())).size,labelsOnBoard.length)
  let scene=initial(labelsOnBoard.map((s,i)=>[s,plain?'grey':ink[i]]))
  const entries=nodes(scene)
  if(!plain)for(const o of entries)Object.assign(o,{shape:pick(vocab.shape,r),size:pick(vocab.size,r)})
  // Use the spacing of populated paths100 worlds. The ordinary initial row
  // spacing assumed a medium rounded box before size and shape were chosen.
  const horizontal=shuffled(entries,r)
  scene.layout.manual=true
  for(const [i,o] of horizontal.entries())o.x=i*860
  if(r(2)){
    const [a,b]=shuffled(entries,r)
    ;[scene]=add(scene,'edge','',{start:a.id,end:b.id})
    scene.revision=0
  }
  return {scene,focus:r(2)?pick(entries,r).id:''}
}

function formatted(label,n,format){
  if(format==='prefix')return [String(n),label]
  if(format==='suffix')return [label,String(n)]
  if(format==='hyphen')return [label+'-'+n]
  if(format==='code')return [label+' A'+String(n).padStart(2,'0')]
  return [label]
}

export function design(spec,theme,index,attempt,terms){
  const {kind,value,form,order,format}=spec
  const seed=digest([stage,index,theme.family,attempt])
  const r=rng(seed)
  const labels=shuffled(theme.labels,r)
  const {scene,focus}=sceneFor(spec,labels,r)
  const numeral=(n,f)=>f==='digit'?String(n):terms.get(n)
  const text=numeral(value,form)
  const fresh=shuffled(Array.from({length:100},(_,i)=>i+1).filter(n=>n!==value),r)
  const auxiliary=formatted(labels.at(-1),fresh[0],format)
  const primary=kind==='count'?{kind,value,form,text}:{kind,label:text}
  const secondary={kind:'name',label:auxiliary.join(' ')}
  const goals=kind==='remark'?[{kind}]:order==='alone'?[primary]:
    order==='first'?[primary,secondary]:[secondary,primary]
  const mentions=goals.map((g,i)=>{
    const main=g===primary
    const role=kind==='remark'?'remark':main?kind==='count'?'quantity':'numeric-name':'other-name'
    return {role,goal:i,parts:main||kind==='remark'?[text]:auxiliary}
  })
  const present=nodes(scene).map(o=>o.label)
  const forms=new Map([...terms].flatMap(([n,t])=>[[t,{value:n,form:'word'}],[String(n),{value:n,form:'digit'}]]))
  const potential=s=>forms.get(s.toLowerCase())
  const addAside=(role,parts)=>{
    const where=r(2)?'before':'after'
    mentions[where==='before'?'unshift':'push']({role,goal:null,parts,where})
  }
  if(present.length&&(kind==='remark'||r(2))){
    const offer=present.filter(label=>!label.split(' ').some(token=>potential(token)?.value===value))
    addAside('present',pick(offer,r).split(' '))
  }
  if(r(2))addAside('aside',[numeral(fresh[1],r(2)?'digit':'word')])
  const numbers=[],embeddedDigits=[]
  for(const [m,entry] of mentions.entries()){
    // Only preassigned titles are decomposed here. Each internal numeral
    // remains part of its complete name, even when it also has a count slot.
    if(entry.role==='other-name')entry.parts=entry.parts.flatMap(v=>v.split(' '))
    entry.surface=entry.parts.join(' ')
    for(const [slot,token] of entry.parts.entries()){
      const numeric=potential(token)
      if(numeric)numbers.push({mention:m,slot,goal:entry.goal,role:entry.role,text:token,...numeric})
      else if(/[0-9]/.test(token))embeddedDigits.push({mention:m,slot,goal:entry.goal,role:entry.role,token})
    }
  }
  const main=numbers.filter(v=>v.value===value)
  assert.equal(main.length,1,'Ambiguous primary cardinal')
  const expected=kind==='remark'?'remark':kind==='count'?'quantity':'numeric-name'
  assert.equal(main[0].role,expected)
  const mainNames=goals.filter(g=>g.kind==='name').map(g=>g.label.toLowerCase())
  assert.equal(new Set([...mainNames,...present.map(s=>s.toLowerCase())]).size,mainNames.length+present.length,
    'A requested name is already present')
  const context={topic:theme.setting,kind,value,form,text,order,format,blank:spec.blank,
    embedded:format&&format!=='plain'?{label:secondary.label,value:fresh[0],format}:null,
    voice:pick(voices,r),asideTopic:pick(settings,r),quote:kind==='name'?pick(['quoted','unquoted'],r):null,
    numbers,embeddedDigits,mentions}
  return {id:stage+'-'+String(index).padStart(4,'0'),zone:stage,split:'train',fold:fold(theme.family),
    family:theme.family,seed,scene,focus,context,goals,
    semantic:digest([scene,goals.map(g=>g.kind==='count'?['quantity',g.value]:[g.kind,g.label??null])])}
}
