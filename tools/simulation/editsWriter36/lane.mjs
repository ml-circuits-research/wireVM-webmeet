import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {file,load} from '../backward31/core.mjs'
const [batch,a,b]=process.argv.slice(2)
const lane=Number(a),lanes=Number(b)
assert(['editswriter36','editsreader36','editswriter37','editsreader37'].includes(batch))
assert(Number.isInteger(lane)&&Number.isInteger(lanes)&&lane>=0&&lane<lanes&&lanes<=4)
const root='subscription/'+batch+'/'
const runner=fileURLToPath(new URL('../backward31/claude.mjs',import.meta.url))
const total=load(root+'inputs.jsonl').length
let errors=0
for(let i=lane;i<total;i+=lanes){
  const path=root+'part-'+i+'.jsonl'
  if(existsSync(file(path)))continue
  const {status}=spawnSync(process.execPath,[runner,batch,String(i)],{stdio:'inherit'})
  if(status!==0){
    errors++
    if(!existsSync(file(path))||!load(path)[0].model)throw Error('Check subscription availability in the pworker job')
  }
}
console.log({batch,lane,total,errors})
if(errors)process.exitCode=1
