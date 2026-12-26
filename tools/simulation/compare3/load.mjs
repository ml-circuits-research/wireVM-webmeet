// loadCandidate for the three models, with the signature of tools/simulation/load.mjs. An archive says itself whether
// it is wireVSS or toolVSS. A .json file describes a language model behind a local server of llama.cpp:
//   {"server":"http://127.0.0.1:18271","menu":"ARCHIVE.zip","declarations":"declarations-18.txt"}
// The archive gives the version of execution, the tools and their rules, so that all three run the same ones; its
// weights are not used.
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import * as original from '../load.mjs?original'
import {unpack} from '../../../models/common/archive.mjs'
import {language} from './policy.mjs'
import {keep} from './texts.mjs'

// The rows of messages.mjs come with their reading: note the text of each here.
if(process.argv[2]?.endsWith('.jsonl'))for(const line of readFileSync(process.argv[2],'utf8').trim().split('\n')){
  const r=JSON.parse(line)
  if(r.sourceOrder&&r.say)keep(r.sourceOrder,r.say)
}
export async function loadCandidate(_,path,available,trace,options){
  if(path.endsWith('.zip')){
    const {mode}=(await unpack(Uint8Array.from(await readFile(path)).buffer)).get('manifest.json')
    return original.loadCandidate(mode,path,available,trace,options)
  }
  const about=JSON.parse(readFileSync(path,'utf8'))
  const {runtime}=await original.loadCandidate('wireVSS',about.menu,available,trace,{...options,menuOnly:true})
  return {runtime,model:language(runtime,about)}
}
