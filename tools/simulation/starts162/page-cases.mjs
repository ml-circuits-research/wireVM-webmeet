// page-cases.mjs STAGE CASES.jsonl OUT.json [lane lanes]
// The same cases as evaluate.mjs, through the staged copy of the site: its own session, reader, loader and tools,
// with files read from the staged folder and no server. STAGE is the folder written by nlu-demo/scripts/candidate/stage.mjs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {initial,start,add,nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {grade} from './grade.mjs'
const [stage,file,out,lane='0',lanes='1']=process.argv.slice(2)
const base=pathToFileURL(resolve(stage)+'/docs/')
globalThis.fetch=async url=>{
  const path=new URL(url);path.search=''
  assert(path.protocol==='file:'&&path.href.startsWith(base.href),String(url))
  return new Response(await readFile(path))
}
// The site asks before it deletes. The visitor of these cases confirms, as the cases expect the deletion.
let asked=0
globalThis.postMessage=message=>{
  if(message?.type!=='confirmDiagramReset')return
  asked++
  message.port.postMessage(true)
}
// A drawing with arrows is handed to the site as a saved world, written by the same code.
const {runtime}=await openModel('wireVSS',{weights:false})
const {createSession}=await import(new URL('session.mjs',base))
const session=await createSession('rvss','browser',()=>{},'wireVSS')
const totals={},rows=[]
try{
  for(const [i,q] of readFileSync(file,'utf8').trim().split('\n').map(JSON.parse).entries()){
    if(i%+lanes!==+lane)continue
    let scene=initial(q.board.nodes.map(n=>[n,'grey']))
    const id=label=>nodes(scene).find(o=>o.label===label).id
    for(const [a,b] of q.board.edges)[scene]=add(scene,'edge','',{start:id(a),end:id(b)})
    let board=q.board.edges.length?session.loadWorld(dump(runtime.host,start(scene))):session.reset(q.board.nodes.map(n=>[n,'grey']))
    const program=[],status=[]
    for(const text of q.turns??[q.text]){
      const r=await session.respond(text)
      board=r.board;program.push(r.program??'');status.push(r.status)
    }
    const {m,got,links,look,wanted}=grade(q,board.objects,runtime.host.book.shape)
    for(const g of [q.group,'ALL'])for(const k in m)(totals[g]??={})[k]=(totals[g][k]??0)+m[k]
    rows.push({id:q.id,...m,got,links,...q.colours||q.shapes?{look,wanted}:{},status,program})
  }
}finally{await session.close();await runtime.lib.close()}
writeFileSync(out,JSON.stringify({stem:stage,mode:'page',confirmations:asked,totals,rows}),{flag:'wx'})
