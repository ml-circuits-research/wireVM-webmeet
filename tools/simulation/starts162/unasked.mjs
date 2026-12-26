// unasked.mjs ARCHIVE.zip MESSAGES OUT.json: messages after which the drawing must be as it was.
//   MESSAGES.txt    a request a line about things that are not there, each on an empty drawing: every object that
//                   stands afterwards was invented, or taken for new
//   MESSAGES.jsonl  {id, say, scene} a line: remarks that name a node and ask for nothing, each on its drawing
// The message is read here by the reader of the page, whatever reading a row holds.
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
const [archive,messages,out]=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime);installCircuits(model,projector(runtime.execution))
const rows=[]
const seen=scene=>JSON.stringify(scene.objects.map(o=>[o.id,o.kind,o.label,o.colour,o.shape,o.size,o.x,o.y,o.width,o.height,o.start,o.end,o.members]))
const given=readFileSync(messages,'utf8').trim().split('\n').map(l=>messages.endsWith('.jsonl')?JSON.parse(l):{say:l})
for(const {id,say,scene} of given){
  const board=start(scene??initial([])),before=seen(board.scene)
  let r;try{const x=await aligned(say);r=await model.run(runtime,board,sentences(x.syntax,x.sourceOrder))}catch(e){r={error:e.message.slice(0,120)}}
  const after=(r.error?board:r.session??board).scene,old=new Set(board.scene.objects.map(o=>o.id))
  rows.push({...id?{id}:{},say,calls:(r.calls??[]).map(c=>c.type.replace('tool.draw-','').replace('tool.','')),changed:seen(after)!==before,
    drew:after.objects.filter(o=>!old.has(o.id)).map(o=>o.label??'').filter(Boolean),lost:[...old].filter(k=>!after.objects.some(o=>o.id===k)).length,reply:String(r.presentation?.text??r.response??r.error??'').slice(0,160)})
}
writeFileSync(out,JSON.stringify(rows)+'\n')
console.log(archive.split('/').slice(-2).join('/'),'| messages',rows.length,'| changed the drawing',rows.filter(r=>r.changed).length,'| lost something',rows.filter(r=>r.lost).length)
await model.close?.();await runtime.lib.close();await close()
