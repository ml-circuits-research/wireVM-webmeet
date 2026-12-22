// Research-only context experiment. These are fixed public examples of a
// dimension, available before receiving user input. No textual search.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {space} from '../../../models/common/space.mjs'
import {dataset} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {interviewPolicy} from '../../../wireVMTools/profiling/sequence.mjs'
import {wire,get,ref,turn,reading,represent} from '../../../wireVMTools/common/wires.mjs'
import {compileState,validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {definitions,digest} from '../../interview/sol.mjs'

const schema=await readFile(join(dataset,'schemas/profiling/worlds/editor/interview-definitions/profile.sop'),'utf8')
const settings={...policyConfig,context:policyConfig.context+'\n'+schema}
const cache=new WeakMap()
export function compile(runtime,record){
  const {readings}=record
  const references=definitions.flatMap(d=>['low','high'].flatMap(side=>d[side+'Examples'].map(prompt=>({id:d.id,side,prompt}))))
  assert.equal(record.reader,settings.questions.reader)
  assert.equal(record.source,digest(JSON.stringify(definitions)))
  assert.deepEqual(readings.map(({id,side,prompt})=>({id,side,prompt})),references)
  const table=new Map(),skipped=[]
  for(const {id} of definitions){
    const group=[]
    for(const side of ['low','high']){
      const list=readings.filter(r=>r.id===id&&r.side===side)
      const prefix='definition.'+id+'.'+side
      const examples=[]
      for(const [index,example] of list.entries()){
        if(!example.syntax){skipped.push({id,side,index});continue}
        for(const [sentence,source] of example.syntax.split(' || ').entries()){
          const rename=x=>prefix+'.'+index+'.'+sentence+'.'+x
          const words=turn(reading(runtime.parse,source),0,'assistant')
          examples.push(ref('example',rename(words[0].id)))
          for(const w of words)group.push(wire(rename(w.id),w.type,...w.slots.map(
            ([key,kind,value])=>kind==='ref'?ref(key,rename(value)):[key,kind,value])))
        }
      }
      if(examples.length)group.push(wire(prefix,'profile.pole-reading',
        ref('axis','axis.'+id),ref('score',side==='low'?'score.1':'score.5'),...examples))
    }
    table.set('axis.'+id,group)
  }
  const all=[...table.values()].flat()
  return {table,all,skipped,sha256:digest(JSON.stringify(record))}
}
async function load(runtime){
  if(!cache.has(runtime)){
    const input=await readFile(join(dataset,'worlds/profiling/editor/interview/definitions-rvss.json'))
    cache.set(runtime,compile(runtime,JSON.parse(input)))
  }
  return cache.get(runtime)
}
function validate(runtime,active,all){
  const profile=runtime.lib.profile
  const schema2=compileState([settings.state,settings.context],{definitions:['profile.pole-reading']})
  const fields={...profile.fields,...active.interview.schema.fields,...schema2.fields}
  const bases={...profile.bases,...active.interview.schema.bases,...schema2.bases}
  const rows=[...active.lib.config.public,...all]
  const byID=new Map(rows.map(w=>[w.id,w]))
  assert.equal(byID.size,rows.length)
  for(const w of all)validateWire({fields,bases},w,byID)
}
export async function withDefinitions(runtime,condition,available){
  assert(['none','asked','all'].includes(condition))
  const source=await load(runtime)
  const positions=4096+source.all.length
  const active=await interviewPolicy(runtime,settings,{available,positions:4096,conversation:true})
  const config=active.lib.config
  if(!source.checked){
    validate(runtime,active,source.all)
    source.checked=true
  }
  // Give every arm the same budget for ordinary inputs. Keep history, call
  // limits and trimming unchanged, then reserve the extra space for definitions.
  config.positions=positions
  config.dataset=digest(JSON.stringify([config.dataset,condition,source.sha256,positions]))
  // All arms reserve identical channels for structural edges. Reserving an
  // embedding never adds any of the reference examples to the control arm.
  active.definitionRoles=()=>{
    const transform=space(config)
    return [...new Set(represent(config,[],source.all).features
      .flatMap(f=>transform(f).edges.map(([,role])=>role)))].sort((a,b)=>a-b)
  }
  active.projection={encode(tx){
    const past=tx.markers.filter(w=>w.type!=='profile.live-source')
    const live=tx.markers.filter(w=>w.type==='profile.live-source')
    const pending=tx.openReadingCount?past.slice(-tx.openReadingCount):[]
    const ids=new Set(pending.filter(w=>w.type==='profile.open-reading').map(w=>get(w,'question')))
    const axes=past.filter(w=>w.type==='profile.question'&&ids.has(w.id)).map(w=>get(w,'axis'))
    assert.equal(axes.length,ids.size)
    const extra=condition==='all'?source.all:condition==='asked'?axes.flatMap(axis=>source.table.get(axis)):[]
    const enc=represent(config,tx.state,[...extra,...past,...tx.inputs,...live])
    enc.worldCount+=extra.length+past.length-tx.openReadingCount
    enc.definitionCount=extra.length
    return enc
  }}
  return active
}
