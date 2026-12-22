// Training-only relative drawing plans. Board witnesses are specified before
// replay. The shared drawing executor checks them and never chooses the labels.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {unpack} from '../../../models/common/archive.mjs'
import {asset} from '../../../models/common/release.mjs'
import {initial,start,dimensions} from '../../../wireVMTools/diagram/scene.mjs'
import book from '../../../wireVMTools/diagram/lookup-book.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {extendViewSchema} from '../../../wireVMTools/common/restore-menu.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {withValue} from '../drawPlans38/world.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {callsFor,pattern} from './plans.mjs'

const root=new URL('../../../../sop-llm-dataset/',import.meta.url)
const out=new URL('datasets/common/simulation/batches/lookup41/',root)
const vocabulary=new URL('worlds/diagram/editor/lookup.json',root)
assert.deepEqual(book,JSON.parse(readFileSync(vocabulary)))
// Read only the drawing session contract. No weights or language model.
const text=new TextDecoder().decode((await unpack(await asset('runtime.zip'))).get('menu'))
const {host}=JSON.parse(text,(_,v)=>v?.__map?new Map(v.__map):v?.__set?new Set(v.__set):v)
extendViewSchema(host.sessionProfile)
const palette=Object.keys(host.ink).filter(k=>!['gray','white'].includes(k))
const shapes=Object.keys(host.book.primitives)
const sizes=Object.keys(host.book.scale)
const catalog={colour:palette,shape:shapes,size:sizes}
const choose=(r,list)=>{assert(list.length);return list[r(list.length)]}
const omit=(items,...skip)=>items.filter(x=>!skip.includes(x))
const opposite={left:'right',right:'left',top:'bottom',bottom:'top'}
const signs={left:-1,right:1,top:-1,bottom:1}
const vertical=side=>['top','bottom'].includes(side)
const properties={
  size:['size'],shape:['shape'],colour:['colour'],sizeShape:['size','shape'],
  sizeColour:['size','colour'],colourShape:['colour','shape'],triple:['size','colour','shape'],
  sideShape:['shape'],ordinalColour:['colour']
}
const anchors=['label','focus','colour','size','shape','colourShape','sizeShape','triple','sideShape','ordinalColour']
const filters=['plain','colour','size','shape','colourShape','sizeShape','sizeColour','triple','side','ordinal','sideShape','extremum']
const actions=['colour','shape','size','background','rename','grow','shrink','copy','delete','inspect','select','arrow']
const modifiers=['colour','shape','size','background','rename','grow','shrink','arrow']

// Label style belongs to a board position before assigning any semantic roles.
// Invented words and technical codes use the same pools for targets and distractors.
const people='Sora Louis Anika Petra Denis Hadi Tessa Amira Solange Priya Luca Henrik Nadine Mateo June Orla Gita Elise Mimi Jonas Kira Bilal Xavi Saskia'.split(' ')
const nouns='Quartzite Orchard Shuttle Makerspace Bakery Township Survey Brewery Schoolhouse Census Charter Plenary Budget Payroll Scanner Clinic Theatre Printer Donations Samples Courier Transit Viaduct Meadow Marina Kiln Quarry Bookings Returns Badges Access Assembly Refinery Staging Packing Shifts Forecast Permits Storage Foundry'.split(' ')
const modifiersOfNames='Regional Evening Annual New External Emergency Sunrise Internal Rental Remote Seasonal Daily Weekend Local Monthly Coastal Civic Public Rural Urban Mobile Shared Campus'.split(' ')
const syllables='ba ci du ev fre go hy io ju ke lu me ni or pa qua ro si tra um ve wi xe ya zo'.split(' ')
function labelSource(r){
  const pick=items=>choose(r,items)
  const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const code=n=>Array.from({length:n},()=>pick(letters)).join('')
  const invented=()=>code(1)+pick(syllables)+pick(syllables)+pick(syllables)
  const number=()=>10+r(990)
  const styles=[
    ()=>pick(people),()=>pick(nouns),()=>pick(modifiersOfNames)+' '+pick(nouns),
    ()=>pick(nouns)+' '+number(),()=>invented(),()=>pick(nouns)+pick(nouns),
    ()=>Array.from({length:2+r(3)},()=>pick('BCDFGHJKLMNPQRSTVWXYZ')).join(''),()=>code(2)+'-'+number(),()=>code(1)+number()+code(1),
    ()=>code(1).toLowerCase()+code(1)+number(),()=>invented()+number(),
    ()=>pick(people)+' '+pick(nouns)
  ]
  const used=new Set()
  let deck=[]
  return ()=>{
    if(!deck.length)deck=shuffled(styles,r)
    const next=deck.pop()
    for(;;){
      const label=next(),key=label.toLowerCase()
      if(!used.has(key)&&!book.focus.includes(key)){
        used.add(key)
        return label
      }
    }
  }
}

function description(f){
  if(f.label||f.focus)return f.label||f.focus
  const ordinal=f.ordinal===2?'2nd':f.ordinal===4?'4th':null
  return [f.extremum,ordinal,ordinal?null:f.side,f.size,f.colour,f.shape,f.kind,
    ordinal?'from the '+f.side:null].filter(Boolean).join(' ')
}
function attributes(tag,values){
  const f={}
  for(const k of properties[tag]??[])f[k]=values[k]
  if(!f.shape||f.shape==='rounded')f.kind='node'
  return f
}
function hint(features,nodes,phrase=description(features),status){
  const objects=nodes.map(o=>o.id).sort((a,b)=>Number(a.slice(3))-Number(b.slice(3)))
  return {kind:'node',features,phrase,status:status??(objects.length>1?'ambiguous':objects.length?'found':'missing'),objects}
}
function relative(r,field,side,anchor,nodes,status){
  const prefix=description(field)
  const marker=choose(r,Object.keys(book.relative).filter(k=>book.relative[k]===side))
  const reference=description(anchor)
  const phrase=[prefix,marker,(anchor.label||anchor.focus?'':'the ')+reference].join(' ')
  return hint({...field,relative:side,anchor},nodes,phrase,status)
}
function position(scene,r,side,offsets){
  const [x0,y0]=[r(1400)-700,r(1200)-600]
  const wide=1070+r(250),high=820+r(200)
  for(const [o,[distance,cross]] of offsets){
    const d=signs[side]*distance
    o.x=x0+wide*(vertical(side)?cross:d)
    o.y=y0+high*(vertical(side)?d:cross)
  }
  assert.equal(offsets.size,scene.objects.length)
  scene.layout={axis:vertical(side)?'column':'row',manual:true,
    order:[...scene.objects].sort((a,b)=>vertical(side)?a.y-b.y||a.x-b.x:a.x-b.x||a.y-b.y).map(o=>o.id)}
}

function board(r,side,reference,filter,scenario){
  const label=labelSource(r)
  const scene=initial(Array.from({length:10+r(4)},()=>[label(),choose(r,palette)]))
  const [anchor,twin,target,near,far,shadow,auxA,auxB,endA,endB,...rest]=shuffled(scene.objects,r)
  const main={},pivot={},extras={}
  const extreme=r(2)?'largest':'smallest'
  for(const [key,pool] of Object.entries(catalog)){
    main[key]=filter==='extremum'&&key==='size'?(extreme==='largest'?'huge':'tiny'):choose(r,pool)
    pivot[key]=choose(r,omit(pool,main[key]))
    const reserved=[main[key],pivot[key]]
    if(key!=='size'){
      extras[key]=choose(r,omit(pool,...reserved))
      reserved.push(extras[key])
    }
    const others=omit(pool,...reserved)
    for(const o of scene.objects)o[key]=choose(r,others)
  }
  auxA.colour=extras.colour
  auxB.shape=extras.shape

  const absent=scenario==='missingAnchor',uncertain=scenario==='ambiguousAnchor'
  const missing=scenario==='missingTarget',duplicate=scenario==='ambiguousTarget'
  const fields=properties[filter]??[],keys=properties[reference]??[]
  function copy(o,keys,v){for(const key of keys)o[key]=v[key]}
  let ref,focus=r(3)?'':twin.id
  if(reference==='label')ref={label:absent?label():anchor.label}
  else if(reference==='focus'){
    ref={focus:choose(r,book.focus)}
    focus=absent?'':anchor.id
  }else{
    ref=attributes(reference,pivot)
    if(!absent){
      copy(anchor,keys,pivot)
      if(uncertain||reference==='sideShape'||reference==='ordinalColour')copy(twin,keys,pivot)
      else if(keys.length>1)copy(twin,keys.slice(1),pivot)
    }
    if(reference==='sideShape')ref.side=side
    if(reference==='ordinalColour')Object.assign(ref,{side:opposite[side],ordinal:2})
  }
  const attrs=attributes(filter,main)
  const transverse=choose(r,vertical(side)?['left','right']:['top','bottom'])
  const indexed=filter==='ordinal',edged=filter==='side'||filter==='sideShape'
  if(edged)attrs.side=transverse
  if(indexed)Object.assign(attrs,{side:transverse,ordinal:missing?4:2})
  if(filter==='extremum')attrs.extremum=extreme
  const targetFields=filter==='extremum'?['size']:fields
  if(!missing)copy(target,targetFields,main)
  copy(shadow,targetFields,main)
  if(duplicate||edged)copy(near,targetFields,main)
  else if(fields.length>1)copy(near,fields.slice(1),main)
  if(edged)copy(far,fields,main)
  else if(fields.length>1)copy(far,fields.slice(0,-1),main)

  // Positive distance is always in the requested half-plane. A matching
  // object on the opposite side prevents the target attributes alone from
  // identifying the intended object. Storage order is independently shuffled.
  const offset=new Map()
  const place=(o,d,cross)=>offset.set(o,[d,cross])
  const distance=shuffled([1,2,3],r)
  const emptySide=missing&&['plain','side','sideShape','extremum'].includes(filter)
  const lateral=edged?signs[transverse]:0
  const back=[shadow,auxA,auxB,endA,endB,...rest]
  place(anchor,0,0)
  if(uncertain)place(twin,0,r(2)?1:-1)
  else back.push(twin)
  if(emptySide)back.push(target,near,far)
  else{
    place(target,distance[0],indexed?0:edged?lateral:r(3)-1)
    if(filter==='plain'&&!duplicate)back.push(near)
    else place(near,distance[1],duplicate&&indexed?0:indexed?-1:edged?(duplicate?lateral:0):r(3)-1)
    if(filter==='plain')back.push(far)
    else place(far,distance[2],indexed?1:edged?-lateral:r(3)-1)
  }
  const locations=shuffled(Array.from({length:15},(_,i)=>[-1-Math.floor(i/3),i%3-1]),r)
  for(const o of back)place(o,...locations.pop())
  position(scene,r,side,offset)

  const targets=missing||absent?[]:duplicate?[target,near]:[target]
  const mainHint=relative(r,attrs,side,ref,targets,uncertain?'ambiguous':undefined)
  const reverse=fields.length&&!edged&&mainHint.status==='found'?
    relative(r,attrs,opposite[side],ref,[shadow]):null
  return {scene,focus,targets,target,mainHint,reverse,auxA,auxB,endA,endB,label,extras}
}

const named=o=>hint({label:o.label},[o])
function goal(hints,intent){
  hints=hints.map((h,i)=>({...h,slot:intent.action==='arrow'?i?'to':'from':'target'}))
  return {hints,intent,calls:callsFor(hints,intent)}
}
function task(r,b,action,objects){
  let value
  if(action==='rename')value=b.label()
  else if(action==='background')value=choose(r,palette)
  else if(catalog[action])value=choose(r,omit(catalog[action],b.extras[action],...objects.map(o=>o[action])))
  return value?{action,value}:{action}
}

function compose(r,b,action,reference){
  const {mainHint,targets,target,reverse,auxA,auxB,endA,endB}=b
  const solved=mainHint.status==='found'
  let main
  if(action==='arrow'){
    const second=reverse&&r(2)?reverse:named(endA)
    main=goal(solved&&r(2)?[mainHint,second]:[second,mainHint],{action})
  }else main=goal([mainHint],task(r,b,action,targets.length?targets:[target]))
  const n=solved?choose(r,[1,2,2,3,3]):reference==='focus'?1:choose(r,[1,1,2,3])
  const additional=shuffled(omit(solved?modifiers:['rename','background','inspect','select'],action),r)
  const extra=[]
  for(let i=0;i<n-1;i++){
    const op=additional.pop()
    const object=i?auxB:auxA
    const f=attributes(i?'shape':'colour',object)
    const h=r(2)?named(object):hint(f,[object])
    if(op==='arrow')extra.push(goal(r(2)?[h,named(endB)]:[named(endB),h],{action:op}))
    else extra.push(goal([h],task(r,b,op,[object])))
  }
  // Any unresolved reference is terminal. No later writes follow a pending
  // clarification, and focus-dependent references see the original selection.
  return solved?[main,...extra]:[...extra,main]
}

export function *relativePlans(){
  for(const side of Object.keys(opposite))for(const reference of anchors)for(const filter of filters){
    const cases=['missingTarget','ambiguousTarget','missingAnchor']
    if(reference!=='label'&&reference!=='focus')cases.push('ambiguousAnchor')
    for(const [i,scenario] of [...actions.map(()=>'unique'),...cases].entries()){
      const family=[scenario,side,reference,filter]
      const parent='relative41-'+digest(family).slice(0,16)
      const id=parent+'-'+(scenario==='unique'?i:0),r=rng(id)
      const action=actions[i]??choose(r,actions)
      const b=board(r,side,reference,filter,scenario)
      const intents=compose(r,b,action,reference)
      const hints=intents.flatMap(t=>t.hints),calls=intents.flatMap(t=>t.calls)
      yield {id,parent,split:'train',scenario:'relative/'+family.join('/'),scene:b.scene,
        focus:b.focus,history:[],intents,hints,calls,keys:calls.map(c=>pattern(c.type))}
    }
  }
}

// Mechanical executor validation is distinct from SOP pointer availability.
// Only the declared query and value literals are visible to this offline check.
function verify(row){
  const literals=new Set(row.hints.map(h=>h.phrase))
  for(const {intent} of row.intents)if(intent.value)literals.add(intent.value)
  const state={...start(row.scene),focus:row.focus}
  const tx=begin(host,null,state,[],Array.from(literals,withValue))
  const board=row.scene.objects
  assert.equal(new Set(board.map(o=>o.label.toLowerCase())).size,board.length)
  const boxes=board.map(o=>dimensions(host,o))
  for(let i=0;i<board.length;i++)for(let j=i+1;j<board.length;j++){
    assert(2*Math.abs(board[i].x-board[j].x)>boxes[i][0]+boxes[j][0]||
      2*Math.abs(board[i].y-board[j].y)>boxes[i][1]+boxes[j][1])
  }
  for(const [i,t] of row.intents.entries()){
    for(const [j,h] of t.hints.entries()){
      if(h.features.anchor?.focus)assert.equal(i,0)
      const result=tx.step(t.calls[j]).find(w=>w.type==='draw.outcome')
      assert.equal(get(result,'status'),h.status,h.phrase)
      assert.deepEqual(all(result,'object'),h.objects,h.phrase)
      if(h.status!=='found')assert(i===row.intents.length-1&&j===t.hints.length-1)
    }
    tx.step(t.calls.at(-1))
  }
  const {session,requested}=tx.finish()
  assert.equal(requested.length,row.calls.length)
  assert.equal(!!session.pending,row.hints.at(-1).status!=='found')
}

function run(){
  const totals={},ids=new Set(),boards=new Set(),labels=new Set(),anchors=new Set(),targets=new Set(),lines=[]
  const tick=(key,n=1)=>totals[key]=(totals[key]??0)+n
  for(const row of relativePlans()){
    try{verify(row)}catch(e){console.error(row.id,row.scenario,row.hints);throw e}
    const fingerprint=digest(row.scene)
    assert(!ids.has(row.id)&&!boards.has(fingerprint))
    ids.add(row.id)
    boards.add(fingerprint)
    for(const o of row.scene.objects)labels.add(o.label)
    for(const hint of row.hints){
      if(hint.features.relative){
        tick('relativeHints')
        if(hint.features.anchor.label)anchors.add(hint.features.anchor.label)
        if(hint.features.anchor.focus)tick('selectionHints')
        for(const id of hint.objects)targets.add(row.scene.objects.find(o=>o.id===id).label)
      }
    }
    const main=row.hints.find(h=>h.features.relative)
    tick('status/'+main.status)
    tick('intents/'+row.intents.length)
    tick('scenario/'+row.scenario.split('/')[1])
    tick('calls',row.calls.length)
    tick('lookups',row.hints.length)
    for(const {intent} of row.intents)tick('actions/'+intent.action)
    lines.push(JSON.stringify(row)+'\n')
  }
  const raw=lines.join('')
  const bytes=gzipSync(raw,{level:6,mtime:0})
  const path=new URL('relative.jsonl.gz',out)
  if(process.argv.includes('--write')&&!existsSync(path)){
    mkdirSync(out,{recursive:true})
    writeFileSync(path,bytes,{flag:'wx'})
  }
  if(existsSync(path))assert.equal(gunzipSync(readFileSync(path)).toString(),raw)
  console.log({rows:ids.size,boards:boards.size,labels:labels.size,anchorLabels:anchors.size,
    targetLabels:targets.size,totals,bytes:bytes.length,hash:digest(raw),
    gzip:createHash('sha256').update(bytes).digest('hex')})
}
if(process.argv[1]===fileURLToPath(import.meta.url))run()
