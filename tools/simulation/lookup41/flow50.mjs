// First training utterance per story35 parent. No held-out request is replayed.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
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
const rows=b=>b.toString().trim().split('\n').map(JSON.parse)
const file=read('../../../../../runs/stories35/scene.jsonl')
const meta=JSON.parse(read('../../../../../runs/stories35/scene/input4.json'))
assert.equal(sha(file),meta.accepted)
assert.equal(meta.trace,JSON.parse(read('schedule.json')).sources['stories35/scene'].trace)
const seen=new Set(),result=[]
const {model,runtime}=await loadCandidate(mode,zip.pathname,undefined,undefined,{reusePrefix:false})
const types=calls=>calls.map(c=>c.type)
function graph(board){
  return board.objects.map(({id,kind,label,start,end})=>({id,kind,label,start,end}))
}
try{
  for(const d of rows(file)){
    if(d.history.length||d.scene.objects.length||seen.has(d.parent))continue
    assert(d.split==='train'&&!d.scene.layout&&!d.focus)
    seen.add(d.parent)
    async function one(board){
      const tx=request(runtime,start(board),sentences(d.syntax))
      const p=await tx.predict(model)
      return {world:tx.enc.context.world,calls:p.calls,error:p.error,
        first:eq(p.calls[0],d.calls[0]),sequence:eq(types(p.calls),types(d.calls)),
        exact:eq(p.calls,d.calls)&&!p.error,
        graph:!p.error&&!p.session.pending&&eq(graph(p.session.scene),graph(d.after))}
    }
    const old=await one(d.scene),live=await one(initial([]))
    assert.equal(old.world+1,live.world)
    result.push({parent:d.parent,id:d.id,reference:d.calls,old,live})
  }
}finally{await runtime.lib.close()}
const raw=result.map(r=>JSON.stringify(r)+'\n').join('')
const report={mode,n:result.length,weights:sha(readFileSync(zip)),training:sha(file),raw:sha(raw)}
for(const key of ['first','sequence','exact','graph']){
  const n=f=>result.filter(f).length
  report[key]={old:n(r=>r.old[key]),live:n(r=>r.live[key]),lost:n(r=>r.old[key]&&!r.live[key]),gained:n(r=>r.live[key]&&!r.old[key])}
}
writeFileSync(new URL('flow-'+mode+'.jsonl.gz',home),gzipSync(raw),{flag:'wx'})
writeFileSync(new URL('flow-'+mode+'.json',home),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(report)
