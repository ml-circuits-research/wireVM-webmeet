// Offline, typed training intentions only. Construct the requested witnesses
// directly. There is no visitor language, inference or lookup implementation here.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,literal,rng,shuffled} from '../backward31/core.mjs'
import {labelPool,tool} from '../drawPlans38/world.mjs'

const root=new URL('../../../',import.meta.url)
const out=new URL('../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',root)
const book=new URL('../sop-llm-dataset/worlds/diagram/editor/',root)
const read=(dir,name)=>readFileSync(new URL(name,dir),'utf8')
const patterns=read(root,'tests/lineage/simulation/product38/patterns.tsv')
const contracts=patterns.trimEnd().split('\n').slice(1).map(line=>{
  const [key,module,op,,status]=line.split('\t')
  return {key,module,op,status}
})
const pattern=op=>{
  const choices=contracts.filter(e=>e.op===op&&!['draw.object','draw.edge','draw.group'].some(x=>e.key.includes(x)))
  assert.equal(choices.length,1)
  return choices[0].key
}
const catalog=read(book,'catalog.sop')
const field=name=>catalog.split('\n').filter(l=>l.includes('category="'+name+'"')).map(l=>l.split('name="')[1].split('"')[0])
const shapes=field('primitives'),sizes=field('scale')
const colours=read(book,'palette.csv').trimEnd().split('\n').slice(1).map(l=>l.split(',')[0].split('.').at(-1)).filter(x=>x!=='white')
const hints=JSON.parse(read(book,'lookup.json'))
const ordinals=Object.entries(hints.ordinal).filter(([k])=>!Number.isInteger(Number(k[0])))
const vocabulary={
  colour:colours,shape:shapes,size:sizes
}
const words='Account Budget Design Intake Upload Archive Audit Review Client Delivery Service Supply Billing Report Parcel Guest Route Invoice Booking Route Ticket Release Draft Warehouse Freight Vendor Refund Sample Form Project Access Support Order Output Request Backup Sensor Task Customer Signal Request Sales Event Approval Inventory Team Status Data Office Payment Gateway Account Device Trial Travel Visitor Study Queue Router Relay Pilot Model Camera Checkout Station Storage Stream Linkage Monitor Account Server Sensor Ticket Setup Intake Product Facility Import Checkout Landing Search Channel Priority'.split(' ')
const suffix='Queue Desk Office Review Station Archive Room Setup Board Brief Request Team Service Counter History Status Ticket Hub Plan Centre'.split(' ')
const choose=(r,xs)=>{assert(xs.length);return xs[r(xs.length)]}
const other=(r,xs,excluded)=>choose(r,xs.filter(x=>!excluded.includes(x)))
const width=[4,5,6,8,10,12,16,20]
const opNames=['colour','shape','size','background','grow','shrink','rename','delete','copy','select','inspect']
const axes=['left','right','top','bottom']
const shortKinds=['label','phrase','colour','shape','size','colourShape','sizeShape','sizeColour','triple']
const families=[]
const add=(tag,data={})=>families.push({tag,...data})
for(const tag of shortKinds)add(tag)
for(const tag of ['colour','size','shape','colourShape','triple'])add(tag,{kind:true})
add('kind',{kind:true,only:true})
for(const side of axes){
  add('side',{side})
  add('ordinalSide',{side})
  for(const tag of ['colour','shape','size','colourShape']){
    add(tag,{side})
    add(tag,{side,ordinal:true})
  }
}
for(const rank of ['first','middle','last'])add('rank',{rank})
add('ordinal',{ordinal:true})
for(const extremum of ['smallest','largest']){
  for(const tag of ['extremum','colour','shape','colourShape'])add(tag,{extremum})
}
const negatives=[]
for(const tag of ['colour','shape','size','colourShape','sizeShape','sizeColour','triple']){
  negatives.push({tag,case:'multiple'},{tag,case:'missing'})
}
for(const tag of ['colourShape','sizeShape','sizeColour','triple'])negatives.push({tag,case:'conflict'})
for(const tag of ['label','phrase'])negatives.push({tag,case:'missing'})
for(const side of axes)negatives.push({tag:'side',side,case:'tie'},{tag:'ordinalSide',side,case:'tie'},{tag:'ordinalSide',side,case:'outOfRange'})
for(const extremum of ['smallest','largest'])negatives.push({tag:'extremum',extremum,case:'tie'})
negatives.push({tag:'rank',rank:'middle',case:'even'},{tag:'kind',kind:true,case:'multiple'},
  {tag:'colour',case:'labelColour'},{tag:'colour',case:'sameObject'})
// Named targets, other nodes and rename values use the same distribution.
// An explicit label length in the plan restricts word count only.
const people='Alba Malik Hugo Lina Niko Eva Esther Mina Oscar Tariq Sergio Aiko Carlos Noor Priya Victor Alice Tomas Zara Felix Iris Nadia Kai Elise Roman Salma Sara Lucian Anna Nala Ezra Dario Ilya Amir Fatima'.split(' ')
const surnames='Chen Tanaka Martins Khan Takeda Smith Singh Mueller Costa Stein Wilson Rossi Bernard Nakamura Moreau Ionescu Vega Karimov Torres Ivanov Park Diaz Nelson Novak'.split(' ')
const places='Bergen Lviv Yokohama Porto Riga Lisbon Zagreb Verona Cairo Madrid Quito Ankara Geneva Durham Vienna Turin Kobe Nairobi Toronto Palermo Oslo Zurich Tunis Kampala Antwerp Osaka Bremen Seville Dublin Vienna Bern Jakarta Accra London'.split(' ')
const cities=['New York','San Jose','Hong Kong','Cape Town','San Diego','Mexico City','New Delhi','Los Angeles','Buenos Aires','Kuala Lumpur','Port Louis','Salt Lake','San Pedro','Monte Carlo']
const syllables='la vi ri en sa te ku no ti lo lu va da ka ko san dor mor zan ve ki li ra ven ul ta vin bo min na va zi fe cor su'.split(' ')
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ'
const code=r=>choose(r,letters)+(r(2)?choose(r,letters):'')+String(10+r(990))+(r(2)?choose(r,letters):'')
const nonce=r=>{
  const parts=Array.from({length:2+r(3)},()=>choose(r,syllables))
  return parts.map((s,i)=>(i===0||r(3)===0)?s[0].toUpperCase()+s.slice(1):s).join('')
}
function sampleName(r,long){
  const one=()=>choose(r,[()=>choose(r,people),()=>choose(r,places),()=>choose(r,words),()=>choose(r,labelPool),
    ()=>code(r),()=>nonce(r),()=>nonce(r),()=>nonce(r).toLowerCase()+code(r)])()
  if(!long)return one()
  return choose(r,[()=>one()+' '+one(),()=>one()+' '+choose(r,suffix),()=>choose(r,cities),
    ()=>choose(r,people)+' '+choose(r,surnames),()=>choose(r,places)+' '+choose(r,suffix),
    ()=>choose(r,words)+' '+choose(r,suffix),()=>nonce(r)+' '+code(r)])()
}
function pickName(r,used,long=!!r(2),share){
  for(;;){
    let name=sampleName(r,long)
    if(share){
      const parts=share.split(' ')
      name=r(2)?parts[0]+' '+sampleName(r,false):sampleName(r,false)+' '+parts.at(-1)
    }
    const key=name.toLowerCase()
    if(!used.has(key)&&new Set(key.split(' ')).size===key.split(' ').length){
      used.add(key)
      return name
    }
  }
}
const attrs={
  colour:['colour'],shape:['shape'],size:['size'],colourShape:['colour','shape'],
  sizeShape:['size','shape'],sizeColour:['size','colour'],triple:['size','colour','shape']
}
const sign=x=>['right','bottom'].includes(x)?-1:1
function board(r,n,vertical){
  const used=new Set()
  const scene=initial(Array.from({length:n},()=>[pickName(r,used),choose(r,colours)]))
  if(n>=4){
    const [a,b]=shuffled(scene.objects,r)
    b.label=pickName(r,used,true,a.label)
  }
  const order=shuffled(scene.objects,r)
  const x0=r(400)-400,y0=r(290)-290
  for(const [i,o] of order.entries()){
    o.x=x0+(vertical?0:i*1250)
    o.y=y0+(vertical?420*i:0)
    o.shape=choose(r,shapes)
    o.size=choose(r,sizes)
  }
  scene.layout={axis:vertical?'column':'row',order:order.map(o=>o.id),manual:true}
  return {scene,order,used,vertical}
}
function ordinalWord(i,variant){
  const name=ordinals.find(([,v])=>i===v)
  return variant%2===0&&name?name[0]:Object.keys(hints.ordinal).find(k=>hints.ordinal[k]===i)??String(i)
}
const sideWord=(side,variant)=>variant%2===0?side+'most':(['top','bottom'].includes(side)?side:'far '+side)
function descriptor(f,v){
  if(f.label)return f.label
  const tokens=[]
  if(f.extremum)tokens.push(f.extremum)
  if(f.ordinal)tokens.push(ordinalWord(f.ordinal,v))
  if(f.side&&!f.ordinal)tokens.push(sideWord(f.side,v))
  if(f.rank)tokens.push(f.rank)
  for(const key of ['size','colour','shape','kind'])if(f[key])tokens.push(f[key])
  if(f.side&&f.ordinal)tokens.push('from the '+f.side)
  assert(tokens.length)
  return tokens.join(' ')
}
const describe=(slot,features,nodes,v,status=nodes.length>1?'ambiguous':nodes.length?'found':'missing')=>
  ({slot,kind:'node',features,phrase:descriptor(features,v),status,objects:nodes.map(o=>o.id).sort((a,b)=>Number(a.slice(3))-Number(b.slice(3)))})
function intentFor(action,r,used,exclude){
  const intent={action}
  if(vocabulary[action])intent.value=other(r,vocabulary[action],exclude.slice(0,vocabulary[action].length-1).map(o=>o[action]))
  if(action==='background')intent.value=choose(r,colours)
  if(action==='rename')intent.value=pickName(r,used,!!r(2))
  return intent
}
function callsFor(hs,intent){
  const calls=hs.map(h=>tool('find',{query:literal(h.phrase)}))
  const h=hs.at(-1),{action,value}=intent
  let op
  if(h.status!=='found')op=tool('ask',{problem:h.objects.length>1?'issue.which':'issue.target'})
  else if(action==='arrow')op=tool('arrow',{from:hs[0].objects[0],to:hs[1].objects[0]})
  else{
    const target=h.objects[0]
    if(['colour','shape','size','background'].includes(action))
      op=tool('set',{target,property:'p.'+action,value:literal(value)})
    else if(['grow','shrink'].includes(action))op=tool('scale',{target,direction:'p.'+action})
    else if(action==='rename')op=tool('rename',{target,name:literal(value)})
    else op=tool(action,{target})
  }
  return [...calls,op]
}
function single(s,action,r,v){
  const {tag,side,rank,extremum}=s
  let n=s.only?1:choose(r,width)
  if(rank==='middle')n=s.case==='even'?choose(r,[4,6,8,10,12,16,20]):choose(r,[5,7,9,11,15,19])
  const vertical=side?['top','bottom'].includes(side):!!r(2)
  const {scene,order,used}=board(r,n,vertical)
  const f={}
  const fields=attrs[tag]??[]
  const constrained=side||rank||s.ordinal||extremum||tag==='ordinalSide'
  const pool=side&&sign(side)<0?[...order].reverse():[...order]
  const matching=constrained&&fields.length?shuffled(pool,r).slice(0,3+r(Math.min(n,7)-2)):pool
  matching.sort((a,b)=>pool.indexOf(a)-pool.indexOf(b))
  for(const field of fields){
    f[field]=choose(r,vocabulary[field])
    for(const o of order)o[field]=other(r,vocabulary[field],[f[field]])
  }
  const ordinal=s.ordinal||tag==='ordinalSide'
  const k=ordinal?1+r(matching.length-1):0
  let selected
  if(ordinal)selected=matching[k]
  else if(rank==='middle')selected=matching[Math.floor((matching.length-1)/2)]
  else if(rank==='last')selected=matching.at(-1)
  else if(side||rank)selected=matching[0]
  else selected=choose(r,matching)
  const peers=shuffled(order.filter(o=>o!==selected),r)
  const assign=o=>{for(const key of fields)o[key]=f[key]}
  if(constrained){
    for(const o of matching)assign(o)
    if(fields.length>1){
      const excluded=peers.filter(o=>!matching.includes(o))
      for(const [i,o] of excluded.entries())o[fields[i%fields.length]]=f[fields[i%fields.length]]
    }
  }else{
    if(s.case!=='conflict'&&s.case!=='missing')assign(selected)
    if(s.case!=='missing'&&fields.length>1){
      for(const [i,k] of fields.entries())for(const key of fields)if(k!==key)peers[i][key]=f[key]
    }
  }
  if(tag==='label'||tag==='phrase'){
    f.label=pickName(r,used,tag==='phrase')
    if(s.case!=='missing')selected.label=f.label
    if(tag==='phrase'){
      peers[0].label=pickName(r,used,true,f.label)
      peers[1].label=pickName(r,used,true,f.label)
    }
  }
  if(s.kind||(!f.label&&!f.shape&&v%2===1))f.kind='node'
  if(side)f.side=side
  if(rank)f.rank=rank
  if(ordinal)f.ordinal=s.case==='outOfRange'?n+1:k+1
  if(extremum){
    f.extremum=extremum
    const idx=extremum==='largest'?sizes.length-1:0
    for(const o of matching)o.size=other(r,sizes,[sizes[idx]])
    selected.size=sizes[idx]
  }
  let targets=[selected]
  if(['conflict','missing','outOfRange'].includes(s.case))targets=[]
  if(s.case==='multiple'){
    assign(peers[0])
    targets=s.kind?order:[selected,peers[0]]
  }
  if(s.case==='even')targets=[selected,matching[Math.floor(n/2)]]
  if(s.case==='labelColour'||s.case==='sameObject'){
    const alias=s.case==='labelColour'?peers[0]:selected
    alias.label=f.colour
    if(alias!==selected)targets.push(alias)
    delete f.kind
  }
  if(s.case==='tie'){
    const peer=extremum?peers[0]:matching[k===matching.length-1?k-1:k+1]
    if(extremum)peer.size=selected.size
    else if(vertical){peer.y=selected.y;peer.x+=1450}
    else {peer.x=selected.x;peer.y+=510}
    targets.push(peer)
  }
  const h=describe('target',f,targets,v,s.case==='sameObject'?'ambiguous':undefined)
  return {scene,hints:[h],intent:intentFor(action,r,used,targets.length?targets:[selected])}
}

// Assign mutually discriminating node descriptions. Non-target nodes are
// sampled outside each reserved attribute, then near misses share one facet.
function independent(tags,r,v){
  const n=choose(r,[6,8,10,12,16,20].filter(n=>n>=tags.length+2)),vertical=!!r(2)
  const {scene,order,used}=board(r,n,vertical)
  const targets=shuffled(order,r).slice(0,tags.length)
  const reserved={colour:[],size:[],shape:[]}
  const features=tags.map((tag,i)=>{
    const f={}
    if(tag==='label'||tag==='phrase')f.label=pickName(r,used,tag==='phrase')
    if(tag==='ordinal')f.ordinal=order.indexOf(targets[i])+1
    if(tag==='ordinalSide'){
      f.side=vertical?'bottom':'right'
      f.ordinal=n-order.indexOf(targets[i])
    }
    for(const key of attrs[tag]??[]){
      f[key]=other(r,vocabulary[key],reserved[key])
      reserved[key].push(f[key])
    }
    if(!f.label&&!f.shape&&v%2===1)f.kind='node'
    return f
  })
  for(const o of order)for(const k of Object.keys(reserved))o[k]=other(r,vocabulary[k],reserved[k])
  const unused=order.filter(o=>!targets.includes(o))
  for(const [i,f] of features.entries()){
    const o=targets[i]
    for(const k of ['colour','size','shape','label'])if(f[k])o[k]=f[k]
    const fields=attrs[tags[i]]??[]
    if(fields.length>=2){
      unused[0][fields[0]]=o[fields[0]]
      unused[1][fields[1]]=o[fields[1]]
    }
  }
  return {scene,targets,used,features}
}
function directed(tags,r,v){
  const {scene,targets,features}=independent(tags,r,v)
  return {scene,hints:features.map((f,i)=>describe(i?'to':'from',f,[targets[i]],v)),intent:{action:'arrow'}}
}
const roots=['label','phrase','colour','shape','size','colourShape','sizeShape','sizeColour','triple','ordinal','ordinalSide']
const base=[]
for(const spec of [...families,...negatives])for(const action of opNames)base.push({spec,action})
for(const from of roots)for(const to of roots)base.push({action:'arrow',from,to})
const keyOf=c=>pattern(c.type)
const idOf=spec=>'lookup41-names-'+digest(spec).slice(0,16)
function *singles(){
  for(const item of base){
    const parent=idOf(item)
    for(let v=0;v<4;v++){
      const id=parent+'-'+v,r=rng(id),s=item.spec
      const goal=s?single(s,item.action,r,v):directed([item.from,item.to],r,v)
      const scenario=s?[s.case??'unique',s.tag,s.side,s.rank,s.extremum,s.ordinal?'ordinal':null,s.kind?'kind':null].filter(Boolean).join('/'):
        ['arrow',item.from,item.to].join('/')
      const calls=callsFor(goal.hints,goal.intent)
      yield {id,parent,split:'train',scenario,focus:'',history:[],...goal,calls,keys:calls.map(keyOf)}
    }
  }
}
// Compose independently addressed goals. Earlier actions cannot change
// an attribute used by a later reference or delete a later endpoint.
function compose(actions,r,v){
  const tags=[]
  let changedScale=false,changedCount=false,sizeSlots=0
  const groups=actions.map(action=>{
    const count=action==='arrow'?2:1
    const indexes=[]
    for(let i=0;i<count;i++){
      const pool=roots.filter(t=>
        (!(changedScale||sizeSlots>=3)||!(attrs[t]??[]).includes('size'))&&
        (!changedCount||!['ordinal','ordinalSide'].includes(t)))
      const tag=choose(r,pool)
      if((attrs[tag]??[]).includes('size'))sizeSlots++
      indexes.push(tags.length)
      tags.push(tag)
    }
    if(['copy','delete','arrow'].includes(action))changedCount=true
    if(['grow','shrink'].includes(action))changedScale=true
    return {action,indexes}
  })
  const {scene,targets,used,features}=independent(tags,r,v)
  // Make one property name insufficient. One otherwise matching distractor
  // remains on the opposite side of the selected node.
  if(v%2===1){
    const slot=tags.findIndex(t=>['colour','shape','colourShape'].includes(t))
    if(slot>=0){
      const peer=scene.objects.find(o=>!targets.includes(o))
      const target=targets[slot],f=features[slot]
      for(const k of attrs[tags[slot]])peer[k]=target[k]
      f.side=target.x===peer.x?(target.y<peer.y?'top':'bottom'):(target.x<peer.x?'left':'right')
    }
  }
  const intents=groups.map(({action,indexes})=>{
    const hints=indexes.map((k,j)=>describe(action==='arrow'?(j?'to':'from'):'target',features[k],[targets[k]],v))
    const intent=intentFor(action,r,used,indexes.map(k=>targets[k]))
    if(vocabulary[action]){
      const locked=[targets[indexes[0]][action],...features.map(f=>f[action])]
      intent.value=other(r,vocabulary[action],locked)
    }
    return {hints,intent,calls:callsFor(hints,intent)}
  })
  return {scene,intents,hints:intents.flatMap(i=>i.hints),calls:intents.flatMap(i=>i.calls)}
}
function *compound(){
  const actions=['colour','shape','size','background','rename','grow','shrink','delete','copy','arrow']
  for(const a of actions)for(const b of actions)for(const c of [null,...actions]){
    const order=[a,b,c].filter(Boolean),parent=idOf({order})
    for(let v=0;v<(c?2:4);v++){
      const id=parent+'-'+v,parts=compose(order,rng(id),v)
      yield {id,parent,split:'train',scenario:'compound/'+order.join('/'),focus:'',history:[],...parts,
        keys:parts.calls.map(keyOf)}
    }
  }
}
function publish(name,bytes){
  const path=new URL(name,out)
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
  if(name.endsWith('.gz'))assert.deepEqual(gunzipSync(readFileSync(path)),gunzipSync(bytes))
  else assert.equal(readFileSync(path,'utf8'),bytes)
}
function write(name,source){
  const ids=new Set(),families=new Set(),boards=new Set(),lines=[]
  const unique=new Set(),counts={},ops={},pairs={}
  const tick=(table,key)=>table[key]=(table[key]??0)+1
  for(const row of source){
    assert(!ids.has(row.id))
    ids.add(row.id)
    families.add(row.parent)
    const hash=digest(row.scene)
    assert(!boards.has(hash))
    boards.add(hash)
    for(const key of row.keys)tick(ops,key)
    for(let i=1;i<row.keys.length;i++)tick(pairs,row.keys[i-1]+' -> '+row.keys[i])
    for(const key of ['nodes/'+row.scene.objects.length,'scenario/'+row.scenario,'calls/'+row.calls.length])tick(counts,key)
    for(const {hints,intent} of row.intents??[row]){
      tick(counts,'action/'+intent.action)
      for(const h of hints){
        assert(h.phrase&&h.phrase.trim()===h.phrase)
        assert(h.objects.every(id=>row.scene.objects.some(o=>o.id===id)))
        assert(h.status==='found'?h.objects.length===1:h.status==='missing'?!h.objects.length:h.objects.length)
        tick(counts,'status/'+h.status)
        tick(counts,'features/'+Object.keys(h.features).sort().join('+'))
        unique.add(h.phrase)
      }
    }
    lines.push(JSON.stringify(row)+'\n')
  }
  const raw=lines.join('')
  const stats={file:name,hash:digest(raw),rows:ids.size,parents:families.size,boards:boards.size,
    phrases:unique.size,counts,pairs,contracts:contracts.map(c=>({...c,calls:ops[c.key]??0,
      ...(ops[c.key]?{}:{uncovered:c.module==='diagram'?'outside selected node lookup and edit plans':'outside diagram'})}))}
  publish(name,gzipSync(raw,{level:6,mtime:0}))
  console.log(name,stats.rows,stats.parents,stats.hash)
  return stats
}
export {callsFor,pattern}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  mkdirSync(out,{recursive:true})
  const main=write('plans.jsonl.gz',singles())
  const extra=write('compound.jsonl.gz',compound())
  publish('coverage.json',JSON.stringify({product:digest(patterns),main,compound:extra},null,2)+'\n')
}
