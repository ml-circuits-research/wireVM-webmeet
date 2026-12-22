import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {digest} from '../../interview/sol.mjs'
export {assert,digest,readFile,join}
export const hash=x=>digest(JSON.stringify(x))
export const workspace=fileURLToPath(new URL('../../../../',import.meta.url))
export const root=split=>{
  assert(['train','development'].includes(split))
  return join(workspace,split==='train'?'sop-llm-dataset/datasets/common/simulation/batches/profile31':
    'nlu-demo/benchmarks/webmeet/cases/context/profile31')
}
export const audit=join(workspace,'wireVM-webmeet/tests/lineage/simulation/profile31')
export const put=async(path,data)=>{
  await mkdir(join(path,'..'),{recursive:true})
  await writeFile(path,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
}
export const read=async path=>JSON.parse(await readFile(path))
export const lines=async path=>(await readFile(path,'utf8')).trimEnd().split('\n').filter(Boolean).map(JSON.parse)
export const append=(path,row)=>writeFile(path,JSON.stringify(row)+'\n',{flag:'a'})
export const families={qwen:['qwen','qwen4-35b-a3b'],opus:['anthropic-opus','claude-opus-5-5'],sol:['openai-sol','gpt-6.2-sol']}
export const writers=split=>split==='train'?['opus','qwen']:['sol']
export const categories=['greeting','interview','story','drawing']
export const branches=['high','low','unknown']
export function mix(a,salt){
  return [...a].sort((a,b)=>hash([salt,a]).localeCompare(hash([salt,b])))
}
