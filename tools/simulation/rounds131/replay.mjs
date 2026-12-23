// Offline two-turn supervision. An opening always remains context.
// A rejected follow-up cannot authorize a later transaction.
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
import {openings} from './openings.mjs'
import {validatePlan} from './verify.mjs'
import {registry} from './submitted.mjs'
import {top,stage,packets as total} from './design.mjs'

const root=resolve(import.meta.dirname,'../../..')
const read=key=>readFileSync(join(root,key))
const json=key=>JSON.parse(read(key))
function pins(){
  const names=[
    ...['replay','verify','openings','submitted','design','transaction','assign'].map(k=>'tools/simulation/rounds131/'+k),
    ...['author38/partial','sketch127/intake','sketch127/submitted','sketch127/design','sketch127/assign','sketch127/transaction',
      'drawPlans38/world','count104/design','paths100/recorded','author38/verified-packets','clauses99/transaction','clauses99/design','pairs96/mentions',
      'contrasts74/equivalent','contrasts74/dispatch','contrasts74/world','pairs96/verify',
      'live55/world','contrasts74/reader','author38/recover','author38/result','arms',
      'paths100/design','paths100/verify','paths100/repair','paths100/repair2','backward31/core']
      .map(k=>'tools/simulation/'+k),
    ...['release','exchanges','encoder','space','training/translate','committed-replies'].map(k=>'models/common/'+k),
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
assert(stage==='rounds131'&&total===60)
assert([+first,+stride,+stop].every(Number.isInteger)&&+first>=0&&+first<+stop&&+stride>=1&&+stop<=total)
const probe=folder!=='replay'
assert(!probe||/^probe-[a-z0-9-]+$/.test(folder))
const out=probe?join(root,'runs',stage,folder):file(top+folder)
const {manifest,receipt,plans}=registry()
const origin=openings()
assert.equal(manifest.stage,stage)
const tools=pins()
const sketch=Object.fromEntries(['manifest','writers'].map(k=>[k,checksum(readFileSync(file('../sketch127/'+k+'.json')))]))
assert.equal(sketch.manifest,'b0d7e61bcd4ecf5885b53eeb606c91c3c05861771f5620a604896b7553359809')
assert.equal(sketch.writers,'b391f5daa84d70bf8a8b8822cd70d5b68ea0e3457e24965a3ff1c18d9b82a15b')
const registered='tests/lineage/simulation/paths100/schedule.json'
const control=json(registered)
const menuControl=checksum(read(registered))
assert.equal(menuControl,'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536')
const previous=checksum(read('tests/lineage/simulation/sketch127/schedule.json'))
assert.equal(previous,'c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57')
assert.equal(checksum(readFileSync(file(top+'manifest.json'))),'a5df98a9b3305df8dbd96e92de2df9bfda360ca6f91597b0e415a8ad981aee89')
assert.equal(checksum(readFileSync(file(top+'writers.json'))),'44c755a7c1daa5062bc9852f0704ff49cb3d983713c84eb34861c67f32714b78')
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
  const shared={reader:readerId,tools,menu,menuFile:control.menu,menuControl,control:previous,sketch,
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
    const current=plans.slice(100*i,100*i+100)
    assert.equal(current.length,100)
    const origins={},openingRows=current.map(({opening:o})=>{
      const raw=origin(o)
      if(origins[o.packet])assert.equal(origins[o.packet],o.source)
      origins[o.packet]=o.source
      return raw
    })
    const header={...metadata,...shared,origins}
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
      const p=current[j]
      assert.equal(p.id,stage+'-'+String(100*i+j).padStart(5,'0'))
      assert(p.zone===stage&&p.split==='train')
      validatePlan(p)
      const r=await audit(active,aligned,p,items[j]?.say,openingRows[j])
      for(const [k,n] of Object.entries(measures(r)))counts[k]=(counts[k]??0)+n
      if(r.error){
        errors[r.error]=(errors[r.error]??0)+1
        phases[r.phase]=(phases[r.phase]??0)+1
      }
      rows.push(JSON.stringify(r))
    }
    assert.equal(counts.second+Object.values(errors).reduce((a,b)=>a+b,0),100)
    assert.equal(counts.followups,counts.first+counts.second)
    assert.equal(counts.firstOnly+counts.secondBlocked,100-counts.second)
    assert.deepEqual(pins(),tools)
    const text=rows.join('\n')+'\n',bytes=gzipSync(text)
    const report={...header,raw:digest(text),compressed:checksum(bytes),counts,phases,errors}
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),report.compressed)
    else writeFileSync(path,bytes,{flag:'wx'})
    writeFileSync(stem+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
    console.log(i,counts,phases,errors)
  }
}finally{await runtime.lib.close();await close()}
