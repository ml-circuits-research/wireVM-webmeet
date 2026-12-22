import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {load,file} from './core.mjs'
const [batch,a,b]=process.argv.slice(2)
const lane=Number(a),lanes=Number(b)
assert(['memory','multiple','timeline','control','balanced','concepts','stories','audit1','audit2','audit3','gaps','confirm','linked','proof'].includes(batch))
assert(Number.isInteger(lane)&&Number.isInteger(lanes)&&lane>=0&&lane<lanes)
const dir='subscription/'+batch
const runner=fileURLToPath(new URL('./claude.mjs',import.meta.url))
const pending=['confirm','proof'].includes(batch)?(await import('../stories35/packet.mjs')).stream(batch):null
const total=pending?.total??load(dir+'/inputs.jsonl').length
let errors=0
for(let i=lane;i<total;i+=lanes){
  const part=dir+'/part-'+i+'.jsonl'
  if(existsSync(file(part)))continue
  if(pending)await pending.next(i)
  const {status}=spawnSync(process.execPath,[runner,batch,String(i)],{stdio:'inherit'})
  if(status!==0){
    errors++
    if(!existsSync(file(part))||!load(part)[0].model)throw Error('Author unavailable. Check the pworker job.')
  }
}
console.log({batch,lane,total,errors})
if(errors)process.exitCode=1
