// Training diagnostic. Replay legacy empty worlds and interactive layouts on identical syntax.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as eq} from 'node:util'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {loadCandidate} from '../load.mjs'

const mode=process.argv[2]
assert(['toolVSS','wireVSS'].includes(mode))
const home=new URL('../../../tests/lineage/simulation/lookup41/balanced45/',import.meta.url)
const zip=new URL('../../../models/'+mode+'/weights/candidates/mass38/'+mode+'-mass38-balanced45-731.zip',import.meta.url)
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=path=>readFileSync(new URL(path,home))
const parse=b=>b.toString().trim().split('\n').map(JSON.parse)
const reuse=gunzipSync(read('reuse-'+mode+'.jsonl.gz'))
const legacy=new Map(parse(reuse).filter(r=>r.source==='mass38/name39-balanced').map(r=>[r.id,r]))
const scene=read('../../../../../runs/name39-balanced/scene.jsonl')
assert.equal(sha(scene),JSON.parse(read('similar.json')).ledger['mass38/name39-balanced'].materialized)
const entry=read('../../../../../../sop-llm-dataset/datasets/common/simulation/batches/response48/entry/records.jsonl.gz')
assert.equal(sha(entry),JSON.parse(read('../../response48/entry.json')).accepted)
const {model,runtime}=await loadCandidate(mode,zip.pathname,undefined,undefined,{reusePrefix:false})
const rows=[]
async function one(type,id,syntax,board,focus,goal){
  async function run(layout){
    const old=structuredClone(board)
    assert(!old.layout)
    if(layout)old.layout=old.objects.length?{axis:'row',manual:true,order:old.objects.filter(o=>o.kind==='node').map(o=>o.id)}:initial([]).layout
    const tx=request(runtime,{...start(old),focus},sentences(syntax))
    const world=tx.enc.context.world
    const x=await tx.predict(model)
    const ok=!x.error&&goal(x)
    return {world,ok,calls:x.calls,error:x.error}
  }
  const old=await run(false),live=await run(true)
  assert.equal(live.world,old.world+1)
  rows.push({type,id,syntax:sha(syntax),old,live,same: eq(old.calls,live.calls)&&old.error===live.error})
}
try{
  for(const r of parse(scene))if(legacy.has(r.id)){
    assert(!r.history.length&&r.split==='train')
    await one('edits',r.id,r.syntax,r.scene,r.focus??'',rout=>{
      const {layout,...after}=rout.session.scene
      return !rout.session.pending&&eq(after,r.after)
    })
  }
  // First voice per assigned parent, without substituting another for rejected readings.
  for(const d of parse(gunzipSync(entry)))if(d.id.endsWith('.0')&&d.accepted){
    const t=d.turns[0]
    await one(d.parent.split('.').at(-1),d.id,t.syntax,d.initial.scene,'',r=>r.calls.length===1&&
      r.calls[0].type==='tool.profile-ask'&&Boolean(r.interviewQuestion))
  }
}finally{await runtime.lib.close()}
const panel={}
for(const type of ['edits','greet','interview']){
  const group=rows.filter(r=>r.type===type)
  const count=f=>group.filter(f).length
  panel[type]={n:group.length,old:count(r=>r.old.ok),live:count(r=>r.live.ok),same:count(r=>r.same),
    lost:count(r=>r.old.ok&&!r.live.ok),gained:count(r=>!r.old.ok&&r.live.ok),
    liveDrawFirst:count(r=>r.live.calls[0]?.type.startsWith('tool.draw-'))}
}
const body=rows.map(r=>JSON.stringify(r)+'\n').join('')
const meta={mode,weights:sha(readFileSync(zip)),book:sha(read('../../../../../wireVMTools/diagram/lookup-book.mjs')),
  entry:sha(entry),scene:sha(scene),selection:sha(reuse),panel,raw:sha(body)}
writeFileSync(new URL('layout-'+mode+'.jsonl.gz',home),gzipSync(body),{flag:'wx'})
writeFileSync(new URL('layout-'+mode+'.json',home),JSON.stringify(meta,null,2)+'\n',{flag:'wx'})
console.log(panel)
