// Training-only lookup audit. No syntax reader or policy is run.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {audit} from './lookup.mjs'

const root=resolve(import.meta.dirname,'../../..')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=file=>sha(readFileSync(file))
const read=file=>JSON.parse(readFileSync(file))
const verify=(file,token)=>{
  assert.equal(digest(file),token,file)
  return read(file)
}
const save=(file,bytes)=>{
  if(existsSync(file))assert.deepEqual(readFileSync(file),bytes)
  else writeFileSync(file,bytes,{flag:'wx'})
}
function records(path,token){
  const bytes=readFileSync(path)
  assert.equal(sha(bytes),token,path)
  const data=gunzipSync(bytes).toString('utf8').trimEnd()
  return data?data.split('\n').map(JSON.parse):[]
}
function tally(rows){
  const counts={}
  const add=k=>counts[k]=(counts[k]??0)+1
  for(const row of rows){
    add(row.kind)
    for(const view of ['full','bare'])for(const q of row[view]){
      const key=view+'/'+(q.step===0?'first':'second')
      add(key)
      add(key+'/'+q.canonical)
      if(q.strict.length>1)add(key+'/multiple')
      if(q.aliases.length)add(key+'/conservative')
      if(q.basisChanged)add(key+'/different-basis')
    }
  }
  return counts
}

const [tag,first='0',stride='1',stop='120']=process.argv.slice(2)
assert(/^[a-zA-Z0-9]+$/.test(tag??'')&&[+first,+stride,+stop].every(Number.isInteger))
assert(+first>=0&&+first<+stop&&+stop<=120&&+stride>0)
const home=join(root,'runs/consistency114',tag)
const paired='13cf53927dd26145662fdac4bd39f8f815fa82b11afc5ecacab56561e5e45cc4'
const spec=verify(join(home,'packs.json'),paired)
assert(spec.trainingOnly&&!spec.policyInference)
const info=verify(join(home,'input.json'),spec.input)
const control=verify(join(root,'tests/lineage/simulation/repair112/schedule.json'),spec.control)
const [key,entry]=Object.entries(spec.sources)[0]
const pack=verify(join(home,'packs',key.slice('mass38/'.length),'proof.json'),entry.proof)
assert.equal(pack.input,spec.input)
assert.equal(pack.receipts.length,120)
const files=[...Object.keys(pack.methods),'wireVMTools/diagram/lookup.mjs','wireVMTools/diagram/lookup-book.mjs',
  'wireVMTools/diagram/reference-book.mjs','wireVMTools/diagram/parameters/target.mjs',
  'tools/simulation/denotation117/lookup.mjs','tools/simulation/denotation117/audit.mjs']
const pins=()=>Object.fromEntries(files.map(k=>[k,digest(join(root,k))]))
const methods=pins()
const dest=join(root,'runs/denotation117',tag,'audit')
mkdirSync(dest,{recursive:true})
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply:async()=>{throw Error('No reader permitted')}})
  const active=await policy(runtime,'frozen')
  const menu=active.lib.config.dataset
  assert.equal(menu,verify(join(root,'runs',key,'input4.json'),control.sources[key].metadata).menu.dataset)
  for(let i=+first;i<+stop;i+=+stride){
    const part=info.packets[i]
    const prefix=join(home,'replay','part-'+i)
    const witness=verify(prefix+'.json',pack.receipts[i])
    assert(witness.trainingOnly&&witness.forced&&!witness.policyInference)
    assert.equal(witness.input,spec.input)
    assert.equal(witness.menu,menu)
    assert.equal(witness.source,part.sha256)
    assert.equal(witness.part,i)
    const path=join(dest,'part-'+i)
    const header={version:1,tag,part:i,control:spec.control,paired,receipt:pack.receipts[i],
      methods,menu,trainingOnly:true,policyInference:false,freshReadings:false,parameterRules:false}
    if(existsSync(path+'.json')){
      const saved=read(path+'.json')
      for(const [k,v] of Object.entries(header))assert.deepEqual(saved[k],v,k)
      assert.equal(digest(path+'.jsonl.gz'),saved.compressed)
      continue
    }
    const inputs=records(join(home,part.file),part.sha256)
    const aligned=records(prefix+'.jsonl.gz',witness.compressed)
    assert.equal(inputs.length,part.pairs)
    assert.equal(aligned.length,inputs.length)
    const rows=[]
    for(const [j,item] of inputs.entries()){
      assert.equal(item.meta.packet,i)
      rows.push(await audit(active,item,aligned[j]))
    }
    assert.deepEqual(pins(),methods)
    const raw=Buffer.from(rows.map(row=>JSON.stringify(row)+'\n').join(''))
    const bytes=gzipSync(raw)
    const counts=tally(rows)
    const report={...header,rows:rows.length,counts,raw:sha(raw),compressed:sha(bytes)}
    save(path+'.jsonl.gz',bytes)
    save(path+'.json',Buffer.from(JSON.stringify(report,null,2)+'\n'))
    console.log(i,JSON.stringify(counts))
  }
}finally{
  await runtime.lib.close()
}
