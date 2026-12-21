// Build a compact topic index from the published worlds. No question text
// or evaluation labels participate in the search or answer projection.
import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {parse} from '../wireVMTools/common/parser.mjs'
import {fact} from '../wireVMTools/common/knowledge-context.mjs'
import {get,all} from '../wireVMTools/common/wires.mjs'

export async function referenceData(dataset){
  const data=JSON.parse(await readFile(join(dataset,'worlds/knowledge/portraits.json')))
  const ids=new Set()
  for(const item of data.topics){
    if(!item.text||!item.aliases.length||!item.sources.length||ids.has(item.id))throw Error('Invalid reference topic '+item.id)
    ids.add(item.id)
    for(const key of item.sources){
      const source=data.sources[key]
      if(!source?.title||!/^https:\/\//.test(source.url))throw Error('Missing source '+key)
    }
  }
  data.records=[]
  for(const [dir,type,keys] of [['k.animals','k.animals.animal',['legs','class','habitat','eats','baby','sound','covering','can','group']],
      ['k.geo','k.geo.country',['continent','capital','population','region','formal']]]){
    const folder=join(dataset,'worlds/common',dir,'shards')
    for(const file of (await readdir(folder)).sort()){
      if(!file.endsWith('.sop'))continue
      const text=await readFile(join(folder,file),'utf8')
      if(!text.includes(' '+type+' '))continue
      for(const raw of parse(text,{ordered:true})){
        if(raw.type!==type||!raw.attrs.name||!raw.attrs['core.source'])continue
        const row=fact(raw),name=get(row,'name')
        const facts=Object.fromEntries(keys.filter(key=>get(row,key)).map(key=>[key,all(row,key)]))
        if(name&&Object.keys(facts).length)data.records.push({id:row.id,type,name,facts,sources:all(row,'core.source')})
      }
    }
  }
  return JSON.stringify(data)+'\n'
}
