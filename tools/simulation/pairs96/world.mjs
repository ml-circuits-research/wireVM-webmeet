// Build typed training situations before an author supplies any utterance.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {add} from '../../../wireVMTools/diagram/scene.mjs'
import {file,digest,rng,shuffled} from '../backward31/core.mjs'
import {world,edit,vocab} from '../contrasts74/world.mjs'
import {frames,focused} from './enumerate.mjs'

export function themes(){
  const pool=[],sources={}
  for(const name of ['creative','places','work']){
    const path='../connections86/themes/'+name+'.jsonl'
    const raw=readFileSync(file(path),'utf8')
    sources[name]=digest(raw)
    for(const row of raw.trimEnd().split('\n').map(JSON.parse)){
      assert(row.setting&&row.labels.length===8)
      assert.equal(new Set(row.labels.map(x=>x.toLowerCase())).size,8)
      // Preserve the pre-existing family before any world or wording choices.
      pool.push({...row,family:'connections86-'+name+'-'+pool.length,split:'train'})
    }
  }
  assert.equal(new Set(pool.map(t=>t.setting)).size,pool.length)
  return {pool,sources}
}

const remarks=[
  'a memory of a previous draft','an observation from a different project',
  'a colleague’s earlier experiment','a personal association with this detail',
  'a design choice previously discussed','a recollection of a printed version',
  'a past mistake remembered in passing','a detail noticed in an earlier screenshot',
  'an anecdote about the team','a comparison with a separate drawing',
  'a passing observation about an unused idea','a historical detail in a project note'
]
const isLabel=action=>action==='rename'||action==='node'
const normalize=s=>s.normalize('NFKC').trim().toLowerCase()
function chooseLabel(labels,kind,pick,r){
  // Use a real theme word or title, reserving it before choosing distractors.
  // Codes and hyphens change a name, never generate visitor prose.
  const source=pick(labels.filter(s=>kind==='single'||kind==='code'?
    /^[a-z]+$/iu.test(s):/^[a-z]+ [a-z]+$/iu.test(s)))
  const name=kind==='hyphen'?source.replaceAll(' ','-'):kind==='code'?
    source+' '+pick('ABCDEFGHJKLMNPRSTUVWXYZ')+'-'+(1+r(999)):source
  return {source,name}
}

function reference(w,o,mode,role){
  const rankLeft=w.row.indexOf(o)+1,rankRight=w.row.length-rankLeft+1
  const phrase=mode==='pronoun'?w.pick(['it','this one','that one','this node','that node']):
    mode==='selection'?w.pick(['the selected node','the selection']):
    mode==='shape'||mode==='size'?o[mode]+' node':
    w.hint(o,mode==='right'&&w.r(2)?'reverse':mode)
  return {role,mode,phrase,object:o.id,label:o.label,rankLeft,rankRight}
}

function distractors(w,objects,modes){
  // Keep each property-based reference unique. Other nodes can still share
  // those properties with one another, including on the crowded boards.
  for(const attr of ['size','shape','colour']){
    const subjects=objects.filter((o,i)=>modes[i]===attr)
    const palette=shuffled(vocab[attr],w.r)
    for(const o of subjects)o[attr]=palette.pop()
    for(const o of w.row)if(!subjects.includes(o))o[attr]=w.pick(palette)
  }
}

function links(w,objects){
  const omit=(a,b)=>objects.length===2&&objects.includes(a)&&objects.includes(b)
  const options=w.row.flatMap(a=>w.row.filter(b=>b!==a&&!omit(a,b)).map(b=>[a,b]))
  let {scene}=w
  for(const [a,b] of shuffled(options,w.r).slice(0,1+w.r(w.row.length-1))){
    ;[scene]=add(scene,'edge','',{start:a.id,end:b.id})
  }
  return {...scene,revision:0}
}

export function board(scene,focus){
  const row=scene.objects.filter(o=>o.kind==='node').sort((a,b)=>a.x-b.x)
  const labels=new Map(row.map(o=>[o.id,o.label]))
  const arrows=scene.objects.filter(o=>o.kind==='edge').map(e=>[labels.get(e.start),labels.get(e.end)])
  assert(!focus||labels.has(focus))
  return {nodes:row.map(o=>[o.label,o.colour,o.shape,o.size]),arrows,selected:labels.get(focus)??null}
}

function order(action,r){
  if(action==='arrow')return r(2)?'source first':'destination first'
  if(action==='node')return r(2)?'new name first':'creation first'
  return r(2)?'reference first':'new value or change first'
}

export function situation(item,theme,attempt){
  const {pair,cell,split}=item
  assert.equal(theme.split,split)
  const {action,valueKind,subject,destination}=cell
  const seed=digest([pair,theme.family,attempt])
  const random=rng(seed)
  const n=cell.board==='empty'?0:cell.board==='plain'?3+random(2):
    cell.board==='crowded'?6+random(2):4+random(4)
  const w=world(seed,n)
  const reserved=isLabel(action)?chooseLabel(theme.labels,valueKind,w.pick,w.r):null
  const labels=shuffled(theme.labels.filter(k=>k!==reserved?.source),w.r)
  w.scene.objects.forEach((o,i)=>{o.label=labels[i]})
  assert(!reserved||!w.row.some(o=>normalize(o.label)===normalize(reserved.name)))
  const modes=[subject,destination].filter(mode=>mode!=='-')
  const objects=w.order.slice(0,modes.length)
  assert.equal(objects.length,modes.length)
  distractors(w,objects,modes)
  const scene=cell.board==='linked'?links(w,objects):w.scene
  const references=objects.map((o,i)=>reference(w,o,modes[i],action==='arrow'?(i?'to':'from'):'target'))
  const anchored=references.filter(r=>focused(r.mode))
  assert(anchored.length<=1)
  const focus=anchored[0]?.object??(n&&w.r(2)?w.pick(w.row).id:'')
  const value=reserved?.name??(action==='scale'?valueKind:action==='background'?
    w.pick(vocab.colour.filter(v=>v!==objects[0].colour)):w.value(action,objects[0]))
  const phrases=references.map(r=>r.phrase)
  const spans=[...phrases]
  if(value!==undefined&&action!=='scale')spans.push(value)
  assert.equal(new Set(spans.map(normalize)).size,spans.length,'Overlapping required mentions')
  const goal={action,...value!==undefined?{value}:{},references,spans}
  const guide={setting:theme.setting,frame:frames[cell.frame],order:order(action,w.r),
    selected:board(scene,focus).selected,remark:w.pick(remarks)}
  const common={pair,family:theme.family,split,zone:'P',cell:cell.id,goal,scene,focus,guide}
  return {common,edit:edit(action,objects,phrases,value),remark:edit('remark'),seed}
}
