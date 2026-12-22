// Execute the assigned typed programs. This does not verify their eventual
// wording, SOP pointer availability or model predictions.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {isDeepStrictEqual as eq} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {digest} from '../backward31/core.mjs'
import {withValue} from '../drawPlans38/world.mjs'

const src=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',import.meta.url)
const directory=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const read=file=>readFileSync(file,'utf8')
const coverage=JSON.parse(read(new URL('coverage.json',src)))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const report={files:{},groups:{}}
for(const name of ['lookup','lookup-book','draw'])
  report.files[name]=digest(read(new URL('../../../wireVMTools/diagram/'+name+'.mjs',import.meta.url)))
try{
  for(const key of ['main','compound']){
    const {file,hash}=coverage[key]
    const raw=gunzipSync(readFileSync(new URL(file,src))).toString()
    assert.equal(hash,digest(raw))
    const g=report.groups[key]={file,hash,rows:0,hints:0,matched:0,committed:0,accepted:0,failures:[]}
    for(const line of raw.trimEnd().split('\n')){
      const row=JSON.parse(line)
      assert.equal(row.split,'train')
      const fields=new Set(row.hints.map(h=>h.phrase))
      for(const part of row.intents??[row])if(part.intent.value)fields.add(part.intent.value)
      const mismatch=[]
      let at=0,step=0,error
      g.rows++
      g.hints+=row.hints.length
      try{
        const tx=begin(runtime.host,runtime.parse,start(row.scene),[],[...fields].map(withValue))
        for(const call of row.calls){
          step++
          const events=tx.step(call)
          if(call.type!=='tool.draw-find')continue
          const result=events.find(w=>w.type==='draw.outcome')
          const actual={objects:all(result,'object'),status:get(result,'status')}
          const {objects,status}=row.hints[at]
          if(eq(actual,{objects,status}))g.matched++
          else mismatch.push({at,actual,objects,status})
          at++
        }
        assert.equal(at,row.hints.length)
        const {session}=tx.finish()
        assert.equal(Boolean(session.pending),row.calls.at(-1).type==='tool.draw-ask')
        g.committed++
      }catch(e){error=e.message}
      if(error||mismatch.length)g.failures.push({id:row.id,step,error,mismatch})
      else g.accepted++
    }
    console.log(key,g.rows,g.hints,g.matched,g.committed,g.accepted,g.failures.slice(0,3))
  }
}finally{await runtime.lib.close()}
mkdirSync(directory,{recursive:true})
const body=JSON.stringify(report,null,2)+'\n',path=new URL('typed.json',directory)
if(!existsSync(path))writeFileSync(path,body,{flag:'wx'})
assert.equal(read(path),body)
