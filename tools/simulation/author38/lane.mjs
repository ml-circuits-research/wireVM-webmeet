import {jobs} from './campaigns.mjs'
// Run as an explicitly registered pworker task. A failed packet stays in the archive.
import {answer} from './result.mjs'
import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {file,load,digest} from '../backward31/core.mjs'
const [campaign,a,b]=process.argv.slice(2)
assert(Object.values(jobs).some(([k])=>k===campaign))
const lane=Number(a),lanes=Number(b)
assert(Number.isInteger(lane)&&Number.isInteger(lanes)&&lane>=0&&lane<lanes)
const root='subscription/'+campaign+'/'
const inputs=load(root+'inputs.jsonl')
assert.equal(load(root+'allocation.json')[0].inputs,digest(inputs))
const runner=fileURLToPath(new URL('../backward31/claude.mjs',import.meta.url))
let errors=0
for(let i=lane;i<inputs.length;i+=lanes){
  const path=root+'part-'+i+'.jsonl'
  if(!existsSync(file(path))){
    const result=spawnSync(process.execPath,[runner,campaign,String(i)],{stdio:'inherit'})
    if(result.status!==0&&!existsSync(file(path)))throw Error("Missing command receipt")
  }
  const record=load(path)[0]
  assert.equal(record.request,digest(inputs[i].body))
  if(record.error){
    const decoded=answer(record,inputs[i].ids)
    console.log('Preserved receipt',i,record.error,decoded.format)
    if(decoded.format==='invalid')errors++
    if(record.subtype!=='success'||!record.model)break
  }
}
console.log('author lane',campaign,lane,'failures',errors)
if(errors)process.exitCode=1
