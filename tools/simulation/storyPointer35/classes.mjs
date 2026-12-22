// The packed menu omits type names. Recover the type table from the same policy.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {openModel} from '../../../models/common/release.mjs'
import {object} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const base=new URL('../../../runs/storyPointer35/',import.meta.url)
const phase=process.env.POINTER35_PHASE
assert(['original','scene'].includes(phase))
const destination=phase==='original'?new URL('original/',base):base
const {menu}=JSON.parse(await readFile(new URL('../stories35/'+phase+'/input4.json',base)))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
try{
  const active=await policy(runtime,'frozen')
  const cfg=active.lib.config
  for(const k of ['dataset','ops','slots','domain'])assert.deepEqual(cfg[k],menu[k])
  const {classes}=cfg
  const objects=classes.flatMap((type,i)=>object({type})?[i]:[])
  assert(objects.length)
  const catalog=cfg.public.map(({id,type})=>({id,type}))
  assert.equal(catalog.length,menu.constants)
  const data={dataset:cfg.dataset,classes,objects,catalog}
  await writeFile(new URL('classes.json',destination),JSON.stringify(data,null,2)+'\n',{flag:'wx'})
}finally{
  await closeReader()
  await runtime.lib.close()
}
