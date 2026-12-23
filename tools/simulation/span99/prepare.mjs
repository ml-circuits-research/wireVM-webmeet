// Offline packer. Only the supplied intact SOP readings enter features().
import assert from 'node:assert/strict'
import {createReadStream,createWriteStream,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,relative,resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {createGunzip,createGzip} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {sentences} from '../../../models/common/training/translate.mjs'
import {featureNames,features,version} from './features.mjs'
import {projectCuts} from './project.mjs'

export const root=resolve(import.meta.dirname,'../../..')
export const sha=data=>createHash('sha256').update(data).digest('hex')
export const hashFile=path=>sha(readFileSync(path))
export const load=path=>JSON.parse(readFileSync(path,'utf8'))
export const json=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx'})
export async function* records(path){
  const stream=createReadStream(path).pipe(createGunzip())
  for await(const line of createInterface({input:stream,crlfDelay:Infinity})){
    if(line.trim())yield JSON.parse(line)
  }
}
export const writeRecords=(path,iter)=>pipeline(Readable.from(iter),createGzip(),createWriteStream(path,{flags:'wx'}))
export function decode(reading){
  assert(typeof reading.syntax==='string'&&reading.syntax.length&&reading.sourceOrder?.length)
  return sentences(reading.syntax,reading.sourceOrder)
}
export function sources(files){
  return Object.fromEntries(files.map(file=>{
    const path=resolve(import.meta.dirname,file)
    return [relative(root,path),hashFile(path)]
  }))
}
// The file order is immaterial. Match every development occurrence against
// the entire training fold. The compact pair list has one row per affected
// development ID. The groups retain all training IDs, including repetitions.
export function crossFoldLedger(){
  const seen=new Map()
  const order=(a,b)=>a<b?-1:a>b?1:0
  const byId=(a,b)=>order(JSON.stringify(a),JSON.stringify(b))
  function add({id,fold,reading}){
    const key=sha(JSON.stringify(reading.sourceOrder.map(t=>t.value.normalize('NFKC').toLowerCase())))
    if(!seen.has(key))seen.set(key,{train:[],development:[]})
    seen.get(key)[fold].push(id)
  }
  function report(){
    const groups=[]
    for(const [key,{train,development}] of seen){
      if(!train.length||!development.length)continue
      groups.push({key,train:train.slice().sort(byId),development:development.slice().sort(byId)})
    }
    groups.sort((a,b)=>order(a.key,b.key))
    const occurrences=groups.flatMap(g=>g.development.map(other=>({first:g.train[0],other})))
    return {groups,occurrences,trainingRows:groups.reduce((n,g)=>n+g.train.length,0),
      developmentRows:occurrences.length}
  }
  return {add,report}
}
function packed(rows){
  const dim=featureNames.length
  const bytes=Buffer.alloc(4*rows.length*dim)
  let at=0
  for(const row of rows){
    assert(row.length===dim&&row.every(Number.isFinite))
    for(const value of row){bytes.writeFloatLE(value,at);at+=4}
  }
  return bytes.toString('base64')
}

export async function prepare(path,dir){
  assert(path&&dir,'prepare.mjs SAMPLES.jsonl.gz RUN_DIR')
  mkdirSync(dir,{recursive:true})
  const rows=join(dir,'features.jsonl.gz'),meta=join(dir,'inputs.json')
  assert(!existsSync(rows)&&!existsSync(meta),'Use a new directory to preserve the original records')
  const methods=['prepare.mjs','features.mjs','project.mjs','../../../models/common/training/translate.mjs',
    '../../../wireVMTools/common/parser.mjs','../../../wireVMTools/common/wires.mjs']
  const files=sources(methods)
  const count=()=>({messages:0,parents:0,entries:0,gaps:0,cuts:0,byGoals:{},tight:{},shared:{}})
  const byFold={train:count(),development:count()}
  const source=hashFile(path)
  const families=new Map(),ids=new Set(),ledger=crossFoldLedger()
  const bump=(table,key)=>table[key]=(table[key]??0)+1
  async function* generate(){
    for await(const sample of records(path)){
      const {id,parent,reading,cuts,fold}=sample
      assert(Object.hasOwn(byFold,fold)&&id&&parent&&Array.isArray(cuts),'Missing row identity, family, fold or cuts')
      assert(!ids.has(id),'Repeated row ID '+id)
      ids.add(id)
      if(!families.has(parent)){families.set(parent,fold);byFold[fold].parents++}
      assert.equal(families.get(parent),fold,'Mixed training and development family '+parent)
      const input=decode(reading)
      const {x,word,grams}=features(input)
      assert(cuts.every((i,j)=>Number.isSafeInteger(i)&&i>(cuts[j-1]??0)&&i<x.length),'Invalid cut vector '+id)
      ledger.add(sample)
      const stats=byFold[fold]
      stats.messages++
      stats.entries+=x.length
      stats.gaps+=x.length-1
      stats.cuts+=cuts.length
      bump(stats.byGoals,cuts.length+1)
      for(const mode of ['tight','shared']){
        const result=projectCuts(input,cuts,{mode})
        bump(stats[mode],result.reason??'represented')
      }
      yield JSON.stringify({id,parent,fold,cuts,n:x.length,matrix:packed(x),word,grams})+'\n'
    }
    assert(byFold.train.gaps&&byFold.train.cuts&&byFold.development.messages,'Missing required folds or training cuts')
  }
  await writeRecords(rows,generate())
  assert.deepEqual(sources(methods),files)
  assert.equal(hashFile(path),source)
  const {occurrences,...crossFold}=ledger.report()
  const inputs={version,files,source,path:relative(root,resolve(path)),features:featureNames,rows:hashFile(rows),
    byFold,crossFold,crossFoldOccurrences:occurrences,format:'little-endian float32, row-major, base64'}
  json(meta,inputs)
  console.log(JSON.stringify({source,inputs:hashFile(meta),byFold,crossFoldOccurrences:occurrences.length,
    repeatedSurfaces:crossFold.groups.length,trainingRowsWithDevelopmentMatch:crossFold.trainingRows}))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  await prepare(...process.argv.slice(2))
