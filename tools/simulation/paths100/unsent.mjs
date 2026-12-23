// One-time migration of the committed dry assignment. Never reassign a claim.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync,writeFileSync,renameSync} from 'node:fs'
import {dirname} from 'node:path'
import {file,mk} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'

export const top='../paths100/'
export const initial=top+'initial-unsent/'
export const campaignNames=['opuspaths100','sonnetpaths100','haikupaths100']
export const where=campaign=>'subscription/'+campaign+'/'
const old={
  'allocation.json':'82f03c7060d441cbd2f658d634241f30676340ff59a0a9581a3fcf064398eac0',
  'order.jsonl':'d8ccfedef0069184be82cc1a0c85be8dcf92eff7af456d424efef05f40a270ea',
  'assignments.jsonl':'8afca1bbd5b5c9b12c9f5d7ca5e8571c9b8e85d736142f7bebf1b858e918bb09',
  'opuspaths100/inputs.jsonl':'8f3402c703a22b1a89f6a37cbbbfd7573a22620181b0e276e483d86023c99680',
  'opuspaths100/allocation.json':'c740ef74a12c8eb940c94b45a87028308ab8673ff583c1455884447bf5a60777'
}
export const active=name=>name.includes('/')?'subscription/'+name:top+name
const note={plansCommit:'fe1ea25d8043ec425779ccd365ba953fc8418b93',generatorCommit:'080a8dce4e9b7d79e1440ac58bf1785c826c47f0',
  script:'3c3f733d799151e31bd50dfda92ab5f21236d2c53ca6a69efedefb3f778f5ed3',
  dispatchClaims:0,writerReceipts:0,files:old}
const bytes=v=>JSON.stringify(v,null,2)+'\n'
const read=path=>readFileSync(file(path))
const pin=path=>checksum(read(path))
function unclaimed(){
  for(const campaign of campaignNames){
    const path=file(where(campaign))
    if(existsSync(path))for(const name of readdirSync(path))
      assert(['allocation.json','inputs.jsonl'].includes(name),'Writer activity blocks assignment change: '+name)
  }
  assert(!existsSync(file(top+'replay')),'Existing replays block assignment change')
}
function preserve(name,value){
  if(!existsSync(file(name))){
    mk(dirname(name))
    writeFileSync(file(name),value,{flag:'wx'})
  }
  assert.equal(pin(name),checksum(value),name)
}
export function checkArchive(){
  assert.deepEqual(JSON.parse(read(initial+'manifest.json')),note)
  for(const [name,hash] of Object.entries(old))assert.equal(pin(initial+name),hash)
  assert.equal(pin(top+'allocation.json'),old['allocation.json'])
  return pin(initial+'manifest.json')
}
export function archive(){
  if(!existsSync(file(initial+'manifest.json'))){
    unclaimed()
    for(const [name,hash] of Object.entries(old))assert.equal(pin(active(name)),hash,name)
    for(const name of Object.keys(old))preserve(initial+name,read(active(name)))
    unclaimed()
    preserve(initial+'manifest.json',bytes(note))
  }
  return checkArchive()
}
export function install(output,proof){
  const original=checkArchive()
  const files=Object.fromEntries(Object.entries(output).map(([name,content])=>[name,checksum(content)]))
  const body=bytes({...proof,initial:original,files,installer:checksum(readFileSync(import.meta.filename))})
  const guard=top+'writers.json'
  if(existsSync(file(guard)))assert.equal(pin(guard),checksum(body))
  for(const [name,content] of Object.entries(output)){
    const path=active(name)
    if(existsSync(file(path))&&pin(path)===files[name])continue
    unclaimed()
    assert(!existsSync(file(guard)))
    if(existsSync(file(path)))assert.equal(pin(path),old[name],name)
    mk(dirname(path))
    const temp=file(path)+'.allocating'
    writeFileSync(temp,content,{flag:'wx'})
    assert.equal(checksum(readFileSync(temp)),files[name])
    renameSync(temp,file(path))
  }
  for(const [name,hash] of Object.entries(files))assert.equal(pin(active(name)),hash)
  preserve(guard,body)
  return pin(guard)
}
