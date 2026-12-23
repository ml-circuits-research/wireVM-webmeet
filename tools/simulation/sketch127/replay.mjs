// Training only. One contiguous SOP graph and one real committed turn per
// original 100-key assignment. No graph or wording is completed on failure.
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
import {audit,measures} from './transaction.mjs'
import {registry} from './submitted.mjs'
import {top,stage,packets as total} from './design.mjs'

const root=resolve(import.meta.dirname,'../../..')
const read=key=>readFileSync(join(root,key))
const json=key=>JSON.parse(read(key))
function pins(){
  const names=[
    ...['replay','submitted','design','transaction','assign'].map(k=>'tools/simulation/sketch127/'+k),
    ...['author38/verified-packets','clauses99/transaction','clauses99/design','pairs96/mentions',
      'contrasts74/equivalent','contrasts74/dispatch','contrasts74/world','pairs96/verify',
      'live55/world','contrasts74/reader','author38/recover','author38/result','arms',
      'paths100/design','paths100/verify','paths100/repair','paths100/repair2','backward31/core']
      .map(k=>'tools/simulation/'+k),
    ...['release','exchanges','encoder','training/translate','committed-replies'].map(k=>'models/common/'+k),
    ...['inference','vm','state','wires','policy-contract','receipts','source-order','tool-contract',
      'sop-world-instance','parser'].map(k=>'wireVMTools/common/'+k),
    ...['diagram/scene','diagram/draw','diagram/svg','profiling/frames','profiling/sequence',
      'misc/acknowledgement','misc/reply'].map(k=>'wireVMTools/'+k)]
  const paths=[...names.map(name=>name+'.mjs'),'models/common/assets/runtime.zip',
    'models/common/assets/manifest.json','tests/lineage/simulation/product38/menu.json',
    'tests/lineage/simulation/coverage/classes.json']
  return Object.fromEntries(paths.map(k=>[k,checksum(read(k))]))
}

const [first=0,stride=1,stop=total,folder='replay']=process.argv.slice(2)
assert(stage==='sketch127'&&total===96)
assert([+first,+stride,+stop].every(Number.isInteger)&&+first>=0&&+first<+stop&&+stride>=1&&+stop<=total)
const probe=folder!=='replay'
assert(!probe||/^probe-[a-z0-9-]+$/.test(folder))
const out=probe?join(root,'runs',stage,folder):file(top+folder)
const {manifest,receipt,plans}=registry()
assert.equal(manifest.stage,stage)
const tools=pins()
const registered='tests/lineage/simulation/paths100/schedule.json'
const control=json(registered)
const menuFile='runs/mass38/contrasts96-0/input4.json'
assert.equal(checksum(read(menuFile)),control.sources['mass38/contrasts96-0'].metadata)
assert.equal(control.menu,tools['tests/lineage/simulation/product38/menu.json'])
assert.deepEqual(control.reader,readerId)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply})
  const active=await policy(runtime,'frozen')
  const menu=active.lib.config.dataset
  assert.equal(menu,json(menuFile).menu.dataset)
  const shared={reader:readerId,tools,menu,menuFile:control.menu,control:checksum(read(registered)),
    manifest:checksum(readFileSync(file(top+'manifest.json'))),writers:checksum(readFileSync(file(top+'writers.json'))),
    forced:true,policyInference:false,records:100,probe}
  mkdirSync(out,{recursive:true})
  for(let i=+first;i<+stop;i+=+stride){
    const packet=receipt(i)
    if(!packet){
      console.log(i,'Pending receipt')
      continue
    }
    const {items,...metadata}=packet
    const header={...metadata,...shared}
    const stem=join(out,'part-'+i)
    const path=stem+'.jsonl.gz'
    if(existsSync(stem+'.json')){
      const saved=JSON.parse(readFileSync(stem+'.json')),bytes=readFileSync(path)
      for(const [key,value] of Object.entries(header))assert.deepEqual(saved[key],value,key)
      assert.equal(saved.compressed,checksum(bytes))
      assert.equal(saved.raw,checksum(gunzipSync(bytes)))
      continue
    }
    const rows=[],counts={},errors={},phases={}
    for(let j=0;j<100;j++){
      const p=plans[100*i+j]
      assert.equal(p.id,stage+'-'+String(100*i+j).padStart(5,'0'))
      assert(p.zone===stage&&p.split==='train')
      const r=await audit(active,aligned,p,items[j]?.say)
      for(const [k,n] of Object.entries(measures(r)))counts[k]=(counts[k]??0)+n
      if(r.error){
        errors[r.error]=(errors[r.error]??0)+1
        phases[r.phase]=(phases[r.phase]??0)+1
      }
      rows.push(JSON.stringify(r))
    }
    assert.equal(counts.whole+Object.values(errors).reduce((a,b)=>a+b,0),100)
    assert.deepEqual(pins(),tools)
    const text=rows.join('\n')+'\n',bytes=gzipSync(text)
    const report={...header,raw:digest(text),compressed:checksum(bytes),counts,phases,errors}
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),report.compressed)
    else writeFileSync(path,bytes,{flag:'wx'})
    writeFileSync(stem+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
    console.log(i,counts,phases,errors)
  }
}finally{await runtime.lib.close();await close()}
