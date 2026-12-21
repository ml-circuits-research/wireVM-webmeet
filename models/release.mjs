// Node adapter for training and local parity checks. All decisions run in the same portable VM.
import initSQL from './release/sql/sql.mjs'
import {resolve,basename} from 'node:path'
import {readFile} from 'node:fs/promises'
import {verified} from '../wireVMTools/common/knowledge-context.mjs'
import {restoreMenu} from '../wireVMTools/common/restore-menu.mjs'
import {parse} from '../wireVMTools/common/parser.mjs'
import {unpack} from './vss/base-network.mjs'
import {referencePolicy} from './vss/reference-policy.mjs'
import {referenceNetwork} from './vss/network.mjs'
import {lemmatiseWord} from './release/nlu/morph.mjs'
import {support} from '../wireVMTools/index.mjs'

export const dataset=resolve(process.env.SOP_LLM_DATASET??resolve(import.meta.dirname,'../../sop-llm-dataset'))
const base=new URL('./release/',import.meta.url)
export const manifest=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'))
export async function asset(name){
  if(!Object.hasOwn(manifest.files,name))throw Error('Unknown release asset '+name)
  const source=name.endsWith('.sqlite.gz')?resolve(dataset,'worlds/common/catalog',basename(name)):new URL(name,base)
  const bytes=Uint8Array.from(await readFile(source)).buffer
  return verified(bytes,manifest.files[name])
}

export async function openModel(mode,{tools=support,weights=true}={}){
  const item=manifest.active[mode]
  if(!item)throw Error('Unknown VSS strategy')
  const menu=new TextDecoder().decode((await unpack(await asset('runtime.zip'))).get('menu'))
  const sql=tools.queries?await initSQL({wasmBinary:await asset('sql/sql.wasm')}):null
  let runtime=await restoreMenu(menu,item.arm,s=>parse(s,{ordered:true}),lemmatiseWord,sql,
    name=>asset('knowledge/'+name),tools)
  if(item.roleOptions){
    const active=await referencePolicy(runtime,{...item.roleOptions,pack:await asset('role-observations.json')})
    if(active.version.dataset!==item.dataset)throw Error('Mismatched observations')
    runtime=active.runtime
  }
  runtime.lib.config.dataset=item.dataset
  if(!weights)return {runtime}
  const model=await referenceNetwork(await asset(item.name+'.zip'),await asset('kernels.wasm'),runtime.lib.config)
  return {runtime,model}
}
