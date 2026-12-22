// Paired input diagnostic. The fixture, reader, weights, scoring and editor stay fixed.
// Compare the current archive against itself with the nominal span option disabled.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {board,cases,conditions,grade} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/clutter.mjs'

const mode=process.argv[2]
assert(['toolVSS','wireVSS'].includes(mode))
const sha=x=>createHash('sha256').update(x).digest('hex')
const digest=x=>sha(JSON.stringify(x))
const id=mode+'-mass38-trunk59-731'
const root=new URL('../../../../',import.meta.url)
const results=new URL('nlu-demo/benchmarks/webmeet/results/context/',root)
const archive=new URL('wireVM-webmeet/models/'+mode+'/weights/candidates/mass38/'+id+'.zip',root)
const weights=sha(readFileSync(archive))
const cache=readFileSync(new URL('clutter/reader.jsonl',results))
const control=readFileSync(new URL('stories35/controls/'+id+'/diagram.jsonl',results))
const index=b=>new Map(b.toString().trimEnd().split('\n').map(JSON.parse).map(r=>[r.id,r]))
const inputs=index(cache),ref=index(control)
const replyReader=sha(readFileSync(new URL('nlu-demo/docs/build/nlu/soplang-nlu.mjs',root)))
assert.equal(replyReader,'fc79a9eda629c34bbd497400a213bc8040f6e8be6b82ff4a6b9e87a91fe06399')
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false})
assert.equal(runtime.host.nominalSpans,true)
runtime.host.nominalSpans=false
const rows=[]
try{
  for(const c of cases){
    const a=ref.get(c.id), s=inputs.get(c.id)
    assert.equal(a.cache,sha(cache))
    assert.equal(a.weights,weights)
    assert.equal(a.syntax,sha(s.syntax))
    const scene=board({id:c.id,labels:c.labels},conditions.find(x=>x.level==='short'))
    assert.equal(digest(scene),a.before)
    const r=await model.run(runtime,start(scene),sentences(s.syntax))
    const {matches,delta}=grade(runtime.host,scene,r.session.scene,c.expected)
    const profileChanged=digest(r.session.interviewView??runtime.interview.snapshot())!==digest(runtime.interview.snapshot())
    assert(r.decisions>0&&a.invoked)
    const pending=!!r.session.pending
    const pass=!!(!r.error&&matches&&!pending&&!profileChanged&&r.decisions<=20)
    rows.push({id:c.id,withSpans:a.pass,withoutSpans:pass,calls:r.calls,delta,error:r.error??null,
      decisions:r.decisions,profileChanged,pending,after:digest(r.session.scene)})
  }
}finally{await runtime.lib.close();await closeReader()}
const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
const report={mode,weights,cache:sha(cache),control:sha(control),replyReader,raw:sha(raw),n:rows.length,
  withSpans:rows.filter(r=>r.withSpans).length,withoutSpans:rows.filter(r=>r.withoutSpans).length,
  gained:rows.filter(r=>r.withSpans&&!r.withoutSpans).map(r=>r.id),
  lost:rows.filter(r=>!r.withSpans&&r.withoutSpans).map(r=>r.id)}
const output=new URL('wireVM-webmeet/tests/lineage/simulation/trunk59/',root)
writeFileSync(new URL(mode+'-nominals.jsonl.gz',output),gzipSync(raw),{flag:'wx'})
writeFileSync(new URL(mode+'-nominals.json',output),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(report)
