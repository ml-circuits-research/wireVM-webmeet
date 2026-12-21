// Offline vocabulary counts. Literal equality before hashing excludes collisions.
import {createInterface} from 'node:readline'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {sentences} from '../../models/common/training/translate.mjs'
import {dataset} from '../../models/common/release.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const spec=JSON.parse(await readFile(new URL('../../models/splits.json',import.meta.url))).interview
function* slots(sop){
  for(const {type,slots} of sentences(sop).flat()){
    const ord=new Map()
    for(const [key,kind,v] of slots){
      const j=ord.get(key)??0
      ord.set(key,j+1)
      if(kind==='str')yield [key,v,JSON.stringify([type,key,kind,j,v])]
    }
  }
}
const vocabulary=new Set(),roles=new Set()
let targets=0
for await(const line of createInterface({input:process.stdin})){
  for(const [,v,r] of slots(JSON.parse(line))){vocabulary.add(v);roles.add(r)}
  targets++
}
assert.equal(targets,672557)
const counts={}
const sets={}
const log=[]
function record(k,v,r){
  const a=counts[k]??={total:0,known:0,sameRole:0}
  ;(sets[k]??=new Set()).add(v)
  a.total++;a.known+=Number(vocabulary.has(v));a.sameRole+=Number(roles.has(r))
}
const sha=s=>createHash('sha256').update(s).digest('hex')
for(const dir of [spec.source,spec.additionalSource]){
  const folder=join(dataset,'..',dir)
  const syntax=new Map()
  const rows=async file=>(await readFile(join(folder,file),'utf8')).trim().split('\n').map(JSON.parse)
  for(const f of (await readdir(join(folder,'syntax'))).sort())if(f.endsWith('.jsonl')){
    for(const t of await rows('syntax/'+f))syntax.set(t.input,t.syntax)
  }
  for(const f of (await readdir(folder)).sort())if(f.startsWith('agent-')&&f.endsWith('.jsonl')){
    for(const v of await rows(f)){
      if(Object.hasOwn(spec.excludedTrain,v.id))continue
      const split=spec.development.includes(v.id)?'dev':'train'
      if(split==='train')assert([...spec.train,...spec.additionalTrain].includes(v.id))
      for(const {say} of v.turns){
        const input=sha(say),sop=syntax.get(input)
        assert(sop)
        const stats={input,visitor:v.id,split,total:0,known:0,sameRole:0}
        for(const [key,val,r] of slots(sop)){
          record(split+'/all',val,r)
          record(split+'/'+key,val,r)
          if(['head','verb','dependent','modifier','predicate'].includes(key)){
            record(split+'/contentSlots',val,r)
            stats.total++;stats.known+=Number(vocabulary.has(val));stats.sameRole+=Number(roles.has(r))
          }
        }
        log.push(stats)
      }
    }
  }
}
for(const [k,vals] of Object.entries(sets)){
  counts[k].distinct=vals.size
  counts[k].distinctKnown=[...vals].filter(v=>vocabulary.has(v)).length
}
assert.equal(log.length,260)
await writeFile(process.argv[2],JSON.stringify({targets,unique:vocabulary.size,roles:roles.size,counts,log},null,2)+'\n',{flag:'wx'})
