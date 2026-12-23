// page-edits.mjs STAGE OUT.json [lane lanes]
// The 300 changes to a prepared drawing of regress.mjs, through the staged copy of the site: its own session,
// reader, loader and tools. STAGE is the folder written by nlu-demo/scripts/candidate/stage.mjs.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {dump,restore} from '../../../wireVMTools/common/state.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {board,grade} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/clutter.mjs'
import {pickCases,pickConditions} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/clutter-meta.mjs'
import {editSteps} from './grade.mjs'
const [stage,out,lane='0',lanes='1']=process.argv.slice(2)
const base=pathToFileURL(resolve(stage)+'/docs/')
globalThis.fetch=async url=>{
  const path=new URL(url);path.search=''
  assert(path.protocol==='file:'&&path.href.startsWith(base.href),String(url))
  return new Response(await readFile(path))
}
// The site asks before it deletes. None of these cases asks for a deletion: the visitor refuses.
let asked=0
globalThis.postMessage=message=>{
  if(message?.type!=='confirmDiagramReset')return
  asked++
  message.port.postMessage(false)
}
const {runtime}=await openModel('wireVSS',{weights:false})
const {createSession}=await import(new URL('session.mjs',base))
const session=await createSession('rvss','browser',()=>{},'wireVSS')
const [size]=pickConditions('short'),totals={},rows=[]
try{
  for(const c of pickCases(lane+'/'+lanes)){
    const scene=board({id:c.id,labels:c.labels},size)
    session.loadWorld(dump(runtime.host,start(scene)))
    // The drawing after the message is read back from the world the site saves.
    const r=await session.respond(c.say),after=restore(runtime.host,session.saveWorld()).scene
    const pass=r.status!=='refused'&&r.status!=='question'&&grade(runtime.host,scene,after,c.expected).matches
    const {done,ignored,wrong}=editSteps(runtime.host,scene,after,c.expected)
    const added=after.objects.length-scene.objects.length
    const m={requests:1,exact:+pass,extraObject:+(added>(c.group==='connect'?1:0)),lostObject:+(added<0),done,ignored,wrong}
    for(const g of [c.group,'ALL'])for(const k in m)(totals[g]??={})[k]=(totals[g][k]??0)+m[k]
    rows.push({id:c.id,...m,status:r.status,program:r.program??''})
  }
}finally{await session.close();await runtime.lib.close()}
writeFileSync(out,JSON.stringify({stem:stage,mode:'page',confirmations:asked,totals,rows}),{flag:'wx'})
