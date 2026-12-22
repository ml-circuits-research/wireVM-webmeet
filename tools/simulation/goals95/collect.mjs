// Supervise only the cuts validated by whole-program and separate re-execution.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,createWriteStream} from 'node:fs'
import {createGzip,gunzipSync} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {pair,bins} from './features.mjs'

const root=resolve(import.meta.dirname,'../../..')
const dataset=resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/circuit91')
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=f=>readFileSync(f)
const manifest=read(dataset+'/manifest.json')
assert.equal(sha(manifest),'09f83db2d958d5ad4c34bf872ae7bdbb13544b8f0300af5c41cd4e2efd9effe8')
const source=JSON.parse(manifest)
const screen=read(root+'/tests/lineage/simulation/circuit91/screen.json')
assert.deepEqual(JSON.parse(screen).development,{})
const files=Object.fromEntries(['models/common/encoder.mjs','tools/simulation/boundary92/features.mjs','models/common/circuits.mjs','tools/simulation/goals95/features.mjs',
  'tools/simulation/goals95/collect.mjs'].map(p=>[p,sha(read(root+'/'+p))]))
const families=new Set(),seen=new Set(),counts={}
const dest=root+'/runs/goals95/rows.jsonl.gz'
const output=createGzip()
const done=pipeline(output,createWriteStream(dest,{flags:'wx'}))
for(const suffix of '0123456789abcdef'){
  const name='episodes/'+suffix+'.jsonl.gz'
  const zip=read(dataset+'/'+name)
  assert.equal(sha(zip),source.archives[name].sha256)
  for(const line of gunzipSync(zip).toString().trimEnd().split('\n')){
    const {episode,parent,writer,split,original,replay}=JSON.parse(line)
    assert(!seen.has(episode)&&split==='train'&&replay.accepted)
    families.add(parent)
    seen.add(episode)
    const {units,joins}=syntaxCircuits(sentences(original.syntax,original.sourceOrder)).original[0]
    const label=replay.label
    assert(['split','keep'].includes(label)&&units.length>1)
    if(label==='split')assert.equal(units.length,replay.units.length)
    const fold=parseInt(sha(parent).slice(0,8),16)%5
    const key=label+'-'+(fold?'train':'development')
    counts[key]??={examples:0,boundaries:0}
    counts[key].examples++
    counts[key].boundaries+=units.length-1
    const pairs=Array.from({length:units.length-1},(_,i)=>pair(units,joins,i))
    output.write(JSON.stringify({episode,parent,writer,fold,label,pairs})+'\n')
  }
}
output.end()
await done
assert.equal(seen.size,source.counts.acceptedKeep+source.counts.acceptedSplit)
const report={bins,manifest:sha(manifest),screen:sha(screen),files,examples:seen.size,families:families.size,
  raw:sha(read(dest)),counts}
const control=JSON.parse(read(root+'/tests/lineage/simulation/boundary92/inputs.json'))
for(const key of ['manifest','screen','counts','families','examples'])assert.deepEqual(report[key],control[key])
writeFileSync(root+'/tests/lineage/simulation/goals95/inputs.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(report)
