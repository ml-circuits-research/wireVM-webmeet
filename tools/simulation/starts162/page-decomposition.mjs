// page-decomposition.mjs STAGE controls|independent|dependent OUT.json
// The messages with several changes of decomposition90, through the staged copy of the site: its own session,
// reader, splitter, loader and tools. Cases and grader are those of the suite in nlu-demo; the reading is made by
// the site, not taken from the suite's recorded readings. STAGE is the folder written by
// nlu-demo/scripts/candidate/stage.mjs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {dump,restore} from '../../../wireVMTools/common/state.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {board,reference,grade} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/decomposition90/grade.mjs'
const [stage,suite,out]=process.argv.slice(2)
assert(['independent','dependent','controls'].includes(suite))
const cases=readFileSync(new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/decomposition90/'+suite+'.jsonl',import.meta.url),'utf8')
  .trim().split('\n').map(JSON.parse)
const base=pathToFileURL(resolve(stage)+'/docs/')
globalThis.fetch=async url=>{
  const path=new URL(url);path.search=''
  assert(path.protocol==='file:'&&path.href.startsWith(base.href),String(url))
  return new Response(await readFile(path))
}
// The site asks before it deletes. The visitor confirms: a case that asks for a deletion expects it, and one
// that does not is graded on what was lost.
let asked=0
globalThis.postMessage=message=>{
  if(message?.type!=='confirmDiagramReset')return
  asked++
  message.port.postMessage(true)
}
const {runtime}=await openModel('wireVSS',{weights:false})
const {createSession}=await import(new URL('session.mjs',base))
const session=await createSession('rvss','browser',()=>{},'wireVSS')
const rows=[]
try{
  for(const q of cases){
    const scene=board(q.board)
    const expected=reference(runtime.host,structuredClone(scene),q.effects)
    session.loadWorld(dump(runtime.host,start(structuredClone(scene))))
    const r=await session.respond(q.parts.join(''))
    const after=restore(runtime.host,session.saveWorld()).scene
    const report=grade(scene,after,expected)
    rows.push({id:q.id,status:r.status,exact:report.exact,hits:report.hits,unexpected:report.unexpected,program:r.program??''})
  }
}finally{await session.close();await runtime.lib.close()}
const n=test=>rows.filter(test).length
const summary={stage,suite,mode:'page',confirmations:asked,n:rows.length,exact:n(r=>r.exact),
  requested:rows.flatMap(r=>r.hits).length,achieved:rows.flatMap(r=>r.hits).filter(Boolean).length,unexpected:n(r=>r.unexpected.length)}
writeFileSync(out,JSON.stringify({summary,rows}),{flag:'wx'})
console.log(JSON.stringify(summary))
