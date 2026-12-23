// drift.mjs FILE... : taught calls, executed again with the tools set up as in the chat.
// Do the model input, the lookups, the drawing and the reply still match what training recorded?
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {digest} from '../backward31/core.mjs'
import {close} from '../contrasts74/reader.mjs'
const [weights,every,...files]=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',weights,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime);runtime.host.statesMisses=true
console.log('chat rules',JSON.stringify(runtime.host.parameterRules))
const look=s=>JSON.stringify(s.objects.map(o=>[o.id,o.kind,o.label,o.colour,o.shape,o.size,o.start,o.end]))
const T={},ex=[]
for(const file of files){
  const text=file.endsWith('.gz')?gunzipSync(readFileSync(file)).toString():readFileSync(file,'utf8')
  for(const [i,line] of text.trim().split('\n').entries()){
    if(i%+every)continue
    const row=JSON.parse(line),r=row.original??row
    if(r.history?.length||!r.scene?.objects||!r.after?.objects||!r.calls?.length)continue
    const t=T[file.split('/').slice(-3).join('/')]??={rows:0,inputSame:0,runsClean:0,drawingSame:0,replySame:0,drawingOther:0}
    t.rows++
    try{
      const state={...start(r.scene),focus:r.focus??''}
      const tx=request(runtime,state,sentences(r.syntax,r.sourceOrder))
      t.inputSame+=digest([tx.enc.features,tx.enc.handles])===r.expectedStart
      let k=0;const done=await tx.predict({begin:()=>()=>r.calls[k++]??null})
      const clean=!done.error&&!done.partial;t.runsClean+=clean
      const same=look(done.session.scene)===look(r.after);t.drawingSame+=same
      t.replySame+=(done.response??'')===(r.reply??'')
      if(!same){t.drawingOther++;if(ex.length<4000)ex.push([file.split('/').at(-1),r.say.slice(0,130),r.calls.map(c=>c.type.slice(10)+'('+Object.values(c.args).map(x=>x.replace('literal.','').replaceAll('_20',' '))+')').join(' '),(done.receipts??[]).map(x=>x.issue??(x.resolution?x.resolution.rule+':'+x.resolution.decision+' '+JSON.stringify(x.resolution.resolved):'')).filter(Boolean).join(' ; ').slice(0,200)||done.error?.slice(0,150)])}
    }catch(e){t.drawingOther++;ex.push([file.split('/').at(-1),r.say?.slice(0,130),'ERROR',e.message.slice(0,150)])}
  }
}
console.table(T);for(const e of ex.filter((_,i)=>i%Math.ceil(ex.length/28)===0))console.log(e.join(' | '))
await model.close?.();await runtime.lib.close();await close()
