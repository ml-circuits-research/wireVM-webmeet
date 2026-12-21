// Node adapter for the build, local tests and training replay. The browser supplies fetch instead.
import initSQL from './assets/sql/sql.mjs'
import {resolve,basename} from 'node:path'
import {readFile} from 'node:fs/promises'
import {verified} from '../../wireVMTools/common/knowledge-context.mjs'
import {parse} from '../../wireVMTools/common/parser.mjs'
import {lemmatiseWord} from './assets/nlu/morph.mjs'
import {openRuntime} from './runtime.mjs'
import {openStrategy} from '../index.mjs'

export const dataset=resolve(process.env.SOP_LLM_DATASET??resolve(import.meta.dirname,'../../../sop-llm-dataset'))
const base=new URL('./assets/',import.meta.url)
export const manifest=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'))
const weights=new Map(Object.entries(manifest.active).map(([mode,item])=>
  [item.name+'.zip',new URL('../'+mode+'/weights/'+item.name+'.zip',import.meta.url)]))

export async function asset(name){
  if(!Object.hasOwn(manifest.files,name))throw Error('Unknown release asset '+name)
  const source=name.endsWith('.sqlite.gz')?resolve(dataset,'worlds/common/catalog',basename(name)):
    weights.get(name)??new URL(name,base)
  const bytes=Uint8Array.from(await readFile(source)).buffer
  return verified(bytes,manifest.files[name])
}

export async function openModel(mode,{tools,weights=true,api,stage,client,observer}={}){
  let item=mode==='apiLLM'?{arm:'typed'}:manifest.active[mode]
  if(mode!=='apiLLM'&&!Object.hasOwn(manifest.active,mode))throw Error('Unknown strategy '+mode)
  if(observer!==undefined){
    if(weights||!item.variant)throw Error('Observation experiments require an unweighted runtime')
    const evidence=Object.values(manifest.active).find(m=>m.roleOptions)
    if(observer==='roles')item={...item,roleOptions:evidence.roleOptions,dataset:evidence.dataset}
    else if(observer==='typed')item={...item,roleOptions:undefined,dataset:evidence.roleOptions.sourceMenu}
    else throw Error('Unknown observation contract')
  }
  const runtime=await openRuntime({item,tools,files:manifest.files,load:asset,parse:s=>parse(s,{ordered:true}),
    lemmatiseWord,openSQL:async()=>initSQL({wasmBinary:await asset('sql/sql.wasm')})})
  if(!weights)return {runtime}
  return openStrategy(mode,{item,runtime,load:asset,api,stage,client})
}
