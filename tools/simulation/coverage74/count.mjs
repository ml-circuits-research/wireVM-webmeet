// Offline attribution only. Inspect typed labels and existing SOP readings. No inferred action.
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {perception,get,all,handle} from '../../../wireVMTools/common/wires.mjs'
import defaults from '../../../wireVMTools/diagram/lookup-book.mjs'

const [folder,base]=process.argv.slice(2)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const cfg=runtime.host
const focus=new Set((cfg.lookupBook??defaults).focus)
const normal=x=>(x??'').normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
const digest=x=>createHash('sha256').update(x).digest('hex')
const out=[],catalog=[]
const profiles=new Map()
const history=readFileSync(join(folder,'../fit70/exchange-replay.jsonl'),'utf8')
let index=0
for(const t of history.trimEnd().split('\n').map(JSON.parse)){
  if(t.relabel.reason)continue
  if(t.fit70){
    const world=t.fit70.profile
    const closed=new Set(world.filter(w=>w.type==='profile.answer').map(w=>get(w,'question')))
    profiles.set(index,world.some(w=>w.type==='profile.question'&&!closed.has(w.id)))
  }
  index++
}
const op=c=>c.type.slice('tool.draw-'.length)
const edits=new Set(['node','arrow','rename','set','scale','resize','stretch','group','clear','remove','delete','at','move','layout','route'])
function opening(prior){
  let open=false
  for(const q of prior.flat()){
    if(q.type==='tool.profile-ask')open=true
    if(q.type==='tool.profile-close')open=false
  }
  return open
}
function compare(r){
  const syntax=sentences(r.syntax)
  const fields=syntax.flat()
  const nominal=fields.find(w=>w.type===cfg.copyGroup.type)
  const config={...cfg,nominalSpans:r.spans,valueProjection:r.old?'nominal-v1':undefined}
  const input=perception(config,syntax,0)
  const offers=new Map(input.filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
  const first=nominal?normal([...all(nominal,cfg.copyGroup.parts),get(nominal,cfg.copyGroup.head)].join(' ')):''
  const labels=new Map(r.scene??[])
  const draw=r.calls.filter(c=>c.type.startsWith('tool.draw-'))
  const targets=draw.filter(c=>c.type==='tool.draw-find').map(c=>offers.get(c.args.query))
  const operations=draw.filter(c=>edits.has(op(c)))
  const query=targets[0]??labels.get(operations[0]?.args.target??operations[0]?.args.from)
  const target=normal(query)
  const firstMatch=!target?'noTarget':!first?'noNominal':(' '+first+' ').includes(' '+target+' ')||
    (' '+target+' ').includes(' '+first+' ')?'same':'different'
  const previous=r.prior.at(-1)??[]
  const last=previous.map(c=>c.type)
  const lastKind=previous.some(t=>edits.has(op(t)))?'edit':
    last.includes('tool.draw-inspect')?'inspect':last.includes('tool.dialog-reply')?'remark':
    last.includes('tool.draw-find')?'lookup':previous.length?'other':r.history?'unknown':'none'
  const pointsBack=targets.some(v=>focus.has(normal(v)))
  const changes=[]
  let references=[]
  for(const c of draw){
    if(op(c)==='find'){references.push(offers.get(c.args.query));continue}
    if(!edits.has(op(c)))continue
    const a=c.args
    const q=normal(references.at(-1)??labels.get(a.target??a.from))
    const value=offers.get(a.name??a.value)
    const action=op(c)==='set'?a.property.replace(/^p\./,''):op(c)
    const say=normal(r.say)
    const locate=v=>v&&say?say.indexOf(v):-1
    const val=normal(value),i=locate(q),j=locate(val)
    let order='unavailable'
    if(i>=0&&j>=0){
      order=((i+q.length>j&&j+val.length>i)||say.lastIndexOf(q)!==i||say.lastIndexOf(val)!==j)
        ?'overlapOrRepeated':j<i?'valueFirst':'targetFirst'
    }
    const change={action,order,lookups:references.length}
    if(a.name){
      const decoded=a.name.startsWith('literal.')?decodeURIComponent(a.name.slice(8).replaceAll('_','%')):undefined
      if(decoded)assert.equal('literal.'+handle(decoded),a.name)
      change.name=decoded?{offered:value===decoded,words:normal(decoded).split(' ').length}:{other:true}
    }
    changes.push(change)
    references=[]
  }
  const pending=r.key.endsWith('exchanges-v1')?profiles.get(r.i):opening(r.prior)
  return {source:r.key,row:r.i,id:r.id,split:r.split,firstMatch,
    pending,score:r.calls.some(c=>['tool.profile-infer','tool.profile-observe'].includes(c.type)),
    close:r.calls.some(c=>c.type==='tool.profile-close'),pointsBack,lastKind,
    offeredQueries:targets.every(x=>x!==undefined),lookups:targets.length,
    emptyOpening:r.empty===true&&!r.history&&r.prior.length===0,changes}
}
try{
  for(const name of readdirSync(folder).filter(k=>k.endsWith('.jsonl.gz')).sort()){
    const bytes=gunzipSync(readFileSync(join(folder,name)))
    if(!bytes.length)continue
    const rows=bytes.toString().trimEnd().split('\n').map(JSON.parse)
    catalog.push({name,raw:digest(bytes),rows:rows.length})
    for(const r of rows)out.push(compare(r))
    console.log(name,out.length)
  }
}finally{await runtime.lib.close()}
assert.equal(out.length,100674+8808)
const data=out.map(r=>JSON.stringify(r)+'\n').join('')
mkdirSync(base,{recursive:true})
writeFileSync(join(base,'exposure.jsonl.gz'),gzipSync(data,{level:9}),{flag:'wx'})
writeFileSync(join(base,'sources.json'),JSON.stringify({catalog,raw:digest(data),rows:out.length},null,2)+'\n',{flag:'wx'})
