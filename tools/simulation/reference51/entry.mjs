// Check for false interview starts as well as correct ones on training-side requests.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {loadCandidate} from '../load.mjs'
const [stage,mode]=process.argv.slice(2)
const path='tests/lineage/simulation/reference51/'
const hash=b=>createHash('sha256').update(b).digest('hex')
const parse=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const docs=kind=>parse(gunzipSync(readFileSync('../sop-llm-dataset/datasets/common/simulation/batches/'+kind+'/records.jsonl.gz')))
const pack='runs/mass38/'+mode+'-mass38-'+stage+'-731.zip'
const {model,runtime}=await loadCandidate(mode,pack,undefined,undefined,{reusePrefix:false})
const seen=new Set(),rows=[]
async function sample(kind,id,parent,syntax,op){
  if(seen.has(parent))return
  seen.add(parent)
  const tx=request(runtime,start(initial([])),sentences(syntax))
  const result=await tx.predict(model)
  const first=result.calls[0]?.type
  const ask=!result.error&&!!result.interviewQuestion
  rows.push({kind,id,parent,reading:hash(syntax),op,first,ask,calls:result.calls,error:result.error,context:tx.enc.context})
}
try{
  for(const d of docs('response48/entry'))if(d.accepted&&d.id.endsWith('.0'))
    await sample(d.parent.split('.').at(-1),d.id,d.parent,d.turns[0].syntax,'tool.profile-ask')
  for(const d of docs('conversationPlans38/knowledge'))if(d.accepted)
    await sample('knowledge',d.id,d.parent,d.turns[0].syntax,d.turns[0].calls[0].type)
  for(const d of parse(readFileSync('runs/stories35/scene.jsonl')))if(!d.history.length&&!d.scene.objects.length)
    await sample('story',d.id,d.parent,d.syntax,d.calls[0].type)
}finally{await runtime.lib.close()}
const data=rows.map(r=>JSON.stringify(r)+'\n').join('')
const result={weights:hash(readFileSync(pack)),raw:hash(data),panel:{}}
for(const kind of new Set(rows.map(r=>r.kind))){
  const g=rows.filter(r=>r.kind===kind)
  result.panel[kind]={n:g.length,question:g.filter(r=>r.ask).length,rightFirst:g.filter(r=>r.first===r.op).length,errors:g.filter(r=>r.error).length}
}
assert(rows.every(r=>r.context.world===3&&!r.context.history))
writeFileSync(path+mode+'-'+stage+'-entry.jsonl.gz',gzipSync(data),{flag:'wx'})
writeFileSync(path+mode+'-'+stage+'-entry.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(stage,mode,result.panel)
