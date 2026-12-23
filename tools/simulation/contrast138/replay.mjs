// One independent episode per preassigned plan. A fresh projection, real tool
// execution and a committed answer are required before a row can train.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {digest,file} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {audit} from './transaction.mjs'
import {registry} from './submitted.mjs'
import {top,packets as total} from './design.mjs'

function pins(){
  const names=[
    ...['replay','submitted','design','verify','transaction','assign'].map(k=>'tools/simulation/contrast138/'+k),
    ...['author38/verified-packets','author38/partial','rectangle108/transaction','rounds131/transaction',
      'count104/design','contrasts74/world','clauses99/design','pairs96/verify','count104/transaction','clauses99/transaction','pairs96/mentions',
      'contrasts74/equivalent','contrasts74/dispatch'].map(k=>'tools/simulation/'+k),
    ...['live55/world','contrasts74/reader','author38/recover','author38/result','arms',
      'paths100/repair','paths100/repair2','backward31/core'].map(k=>'tools/simulation/'+k),
    ...['release','space','exchanges','encoder','training/translate','committed-replies'].map(k=>'models/common/'+k),
    ...['inference','vm','state','wires','policy-contract','receipts','source-order','tool-contract',
      'sop-world-instance'].map(k=>'wireVMTools/common/'+k),
    ...['diagram/scene','diagram/draw','diagram/svg','profiling/frames','profiling/sequence',
      'misc/acknowledgement','misc/reply'].map(k=>'wireVMTools/'+k)]
  return Object.fromEntries(names.map(name=>[name+'.mjs',checksum(readFileSync(new URL('../../../'+name+'.mjs',import.meta.url)))]))
}

const [first=0,stride=1,stop=total,folder='replay']=process.argv.slice(2)
assert([+first,+stride,+stop].every(Number.isInteger)&&+first>=0&&+first<+stop&&+stride>=1&&+stop<=total)
const probe=folder!=='replay'
assert(!probe||/^probe-[a-z0-9-]+$/.test(folder))
const out=probe?resolve(import.meta.dirname,'../../../runs/contrast138',folder):file(top+folder)
const {manifest,receipt,plans}=registry()
assert.equal(manifest.stage,'contrast138')
const tools=pins()
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply})
  const active=await policy(runtime,'frozen')
  const dataset=active.lib.config.dataset
  mkdirSync(out,{recursive:true})
  for(let i=+first;i<+stop;i+=+stride){
    const packet=receipt(i)
    if(!packet)continue
    const {items,...metadata}=packet
    const header={...metadata,reader:readerId,tools,menu:dataset,forced:true,
      policyInference:false,probe,records:100}
    const stem=join(out,'part-'+i),path=stem+'.jsonl.gz'
    if(existsSync(stem+'.json')){
      const saved=JSON.parse(readFileSync(stem+'.json')),bytes=readFileSync(path)
      for(const [key,value] of Object.entries(header))assert.deepEqual(saved[key],value,key)
      assert.equal(saved.compressed,checksum(bytes))
      assert.equal(saved.raw,checksum(gunzipSync(bytes)))
      continue
    }
    const rows=[],errors={},phases={},byKind={}
    const counter=()=>({attempts:0,read:0,whole:0,mentions:0,both:0,delivered:0,adherent:0})
    const counts=counter()
    for(let j=0;j<100;j++){
      const p=plans[i*100+j]
      const row=await audit(active,aligned,p,items[j]?.say)
      for(const tally of [counts,byKind[row.kind]??=counter()]){
        tally.attempts++
        tally.read+=Number(!!row.reading)
        tally.whole+=Number(row.verified.whole)
        tally.mentions+=Number(row.verified.mentions)
        tally.both+=Number(row.verified.whole&&row.verified.mentions)
        tally.delivered+=Number(row.verified.delivered)
        tally.adherent+=Number(row.verified.whole&&row.verified.delivered)
      }
      if(row.error){
        errors[row.error]=(errors[row.error]??0)+1
        phases[row.phase]=(phases[row.phase]??0)+1
      }
      rows.push(JSON.stringify(row))
    }
    assert.equal(counts.whole+Object.values(phases).reduce((a,b)=>a+b,0),100)
    assert.deepEqual(pins(),tools)
    const text=rows.join('\n')+'\n',bytes=gzipSync(text)
    const report={...header,raw:digest(text),compressed:checksum(bytes),counts,byKind,phases,errors}
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),report.compressed)
    else writeFileSync(path,bytes,{flag:'wx'})
    writeFileSync(stem+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
    console.log(i,counts,phases,errors)
  }
}finally{await runtime.lib.close();await close()}
