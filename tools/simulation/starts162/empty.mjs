// empty.mjs ARCHIVE.zip MESSAGES.txt OUT.json: requests about things that are not there, each on an empty drawing.
// Nothing should be drawn: every object that stands afterwards was invented, or taken for new.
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
for(const say of readFileSync(messages,'utf8').trim().split('\n')){
  const board=start(initial([]))
  let r;try{const x=await aligned(say);r=await model.run(runtime,board,sentences(x.syntax,x.sourceOrder))}catch(e){r={error:e.message.slice(0,120)}}
  const objects=(r.error?board:r.session??board).scene.objects
  rows.push({say,calls:(r.calls??[]).map(c=>c.type.replace('tool.draw-','').replace('tool.','')),drew:objects.map(o=>o.label??'').filter(Boolean),count:objects.length,reply:String(r.presentation?.text??r.response??r.error??'').slice(0,160)})
}
writeFileSync(out,JSON.stringify(rows)+'\n')
console.log(archive.split('/').slice(-2).join('/'),'| messages',rows.length,'| drew something',rows.filter(r=>r.count).length)
await model.close?.();await runtime.lib.close();await close()
