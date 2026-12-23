// Same reader and audit as replay.mjs for an author who returned fewer than
// the reserved 100 answers. No prompt is repeated. Missing keys stay missing.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {file,digest} from '../backward31/core.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from '../contrasts74/reader.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {audit,measures} from './transaction.mjs'
import {registry} from './intake.mjs'
import {top} from './design.mjs'

const root=resolve(import.meta.dirname,'../../..')
const path=name=>file(top+'replay/part-'+name)
const {plans,order,receipt}=registry()
const requested=process.argv.slice(2).map(Number)
assert(requested.length&&requested.every(i=>Number.isInteger(i)&&i>=0&&i<order.length))
const template=JSON.parse(readFileSync(path(0)+'.json'))
const {tools,control,menuFile,menu,manifest,writers}=template
assert(!template.probe&&template.forced&&!template.policyInference)
assert.equal(checksum(readFileSync(file(top+'manifest.json'))),manifest)
assert.equal(checksum(readFileSync(file(top+'writers.json'))),writers)
assert.equal(checksum(readFileSync(join(root,'tests/lineage/simulation/paths100/schedule.json'))),control)
assert.deepEqual(template.reader,readerId)
const supplement=Object.fromEntries(['sketch127/intake','sketch127/incomplete','author38/partial'].map(k=>{
  const name='tools/simulation/'+k+'.mjs'
  return [name,checksum(readFileSync(join(root,name)))]
}))
function validate(){
  for(const [k,token] of Object.entries({...tools,...supplement}))
    assert.equal(checksum(readFileSync(join(root,k))),token,k)
}
validate()
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply})
  const active=await policy(runtime,'frozen')
  assert.equal(active.lib.config.dataset,menu)
  for(const i of requested){
    const {items,...source}=receipt(i)
    assert(source.partial&&source.partial.complete<100&&items.length===100)
    assert.equal(source.decoder,supplement['tools/simulation/author38/partial.mjs'])
    assert(!existsSync(path(i)+'.json'))
    const rows=[],counts={},errors={},phases={}
    for(const [j,{say}] of items.entries()){
      const r=await audit(active,aligned,plans[i*100+j],say)
      if(say===undefined)assert(r.phase==='message'&&!r.reading&&!r.verified.whole)
      for(const [k,n] of Object.entries(measures(r)))counts[k]=(counts[k]??0)+n
      if(r.error){
        errors[r.error]=(errors[r.error]??0)+1
        phases[r.phase]=(phases[r.phase]??0)+1
      }
      rows.push(JSON.stringify(r))
    }
    assert.equal(counts.whole+Object.values(errors).reduce((a,b)=>a+b,0),100)
    const text=rows.join('\n')+'\n',bytes=gzipSync(text)
    const header={...source,reader:readerId,tools,supplement,menu,menuFile,control,manifest,writers,
      forced:true,policyInference:false,records:100,probe:false,raw:digest(text),compressed:checksum(bytes),
      counts,errors,phases}
    validate()
    writeFileSync(path(i)+'.jsonl.gz',bytes,{flag:'wx'})
    writeFileSync(path(i)+'.json',JSON.stringify(header,null,2)+'\n',{flag:'wx'})
    console.log(i,counts,phases,errors)
  }
}finally{await runtime.lib.close();await close()}
