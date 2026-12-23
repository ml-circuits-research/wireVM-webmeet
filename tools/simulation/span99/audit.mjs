// Read-only training audit. Check every possible single interior gap, including
// awkward ones. These counts describe representation, never segmentation quality.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {sentences} from '../../../models/common/training/translate.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {compileState,validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {cutMask,projectCuts} from './project.mjs'

const read=path=>readFileSync(new URL(path,import.meta.url))
const sha=data=>createHash('sha256').update(data).digest('hex')
const schema=read('../../../../soplang-nlu/schemas/syntax/schema.sop')
const profile=compileState([schema.toString()],{syntax:[
  'syntax.clause','syntax.coordination','syntax.nominal','syntax.relation']})
const lexical=w=>w.slots.filter(([,kind])=>kind!=='ref')
const wordRange=t=>t.last-t.first+1
const mapWire=rows=>new Map(rows.map(w=>[w.id,w]))
const redact=rows=>Object.assign(rows.map(w=>({...w,slots:w.slots.map(([k,t,v])=>[k,t,t==='str'?'_':v])})),
  {sourceOrder:rows.sourceOrder.map(t=>({...t,value:'_'}))})

export function validate(input,result){
  const {parts,original,spans}=result
  if(!result.accepted){
    assert.equal(parts.length,1)
    assert.equal(parts[0],input)
    assert(result.reason)
    return
  }
  assert.equal(parts.length,result.cuts.length+1)
  const n=input.reduce((total,rows)=>total+rows.sourceOrder.length,0)
  const ownership=new Map()
  for(const [index,s] of spans.entries()){
    assert.equal(s.start,index?result.cuts[index-1]:0)
    assert.equal(s.end,result.cuts[index]??n)
    assert(s.primary.length)
    for(const j of [...s.primary,...s.joins]){
      assert(j>=s.start&&j<s.end&&!ownership.has(j))
      ownership.set(j,index)
    }
  }
  assert.equal(ownership.size,n)
  for(const [index,s] of spans.entries()){
    for(const j of s.support)assert.equal(Math.abs(index-ownership.get(j)),1)
  }
  let offset=0
  for(const [i,{origin,units,joins,positions,details}] of original.entries()){
    assert.equal(origin,input[i])
    const graph=mapWire(origin)
    const kept=new Set()
    for(const link of joins){
      assert.equal(graph.get(link.wire.id),link.wire)
      assert(link.units.every(k=>units[k]))
      kept.add(link.wire.id)
      for(const [j,t] of link.parts.entries()){
        const p=link.offsets[j]
        assert.equal(t,origin.sourceOrder[p-offset])
        assert(spans[ownership.get(p)].joins.includes(p))
        assert.equal(t.literal,undefined)
      }
    }
    for(const [index,unit] of units.entries()){
      const part=positions[index]
      assert(parts[part].includes(unit))
      assert(unit.some(w=>w.type==='syntax.clause'))
      const table=mapWire(unit)
      assert.equal(table.size,unit.length)
      for(const w of unit){
        validateWire(profile,w,table)
        kept.add(w.id)
        const base=graph.get(w.id)
        assert.equal(w.type,base.type)
        assert.deepEqual(lexical(w),lexical(base))
        for(const [key,kind,id] of w.slots){
          if(kind!=='ref')continue
          if(key==='ellipsis')assert(table.get(id).slots.some(t=>t[0]==='verb'))
          if(base.slots.some(t=>t[0]===key&&t[1]===kind&&t[2]===id))continue
          const link=joins.find(j=>j.changes.some(c=>c.unit===index&&c.owner===w.id&&c.role===key&&c.to===id))
          assert(link&&link.wire.type==='syntax.coordination')
          assert(base.slots.some(s=>s[0]===key&&s[2]===link.wire.id))
          assert(link.wire.slots.some(s=>s[0]==='conjunct'&&s[2]===id))
        }
      }
      let cursor=0,j=0,previous
      for(const [source,t] of origin.sourceOrder.entries()){
        if(!t.wires.some(k=>table.has(k)))continue
        assert(t.wires.every(k=>table.has(k)))
        const p=unit.sourceOrder[j++]
        assert.equal(p.first,cursor)
        cursor+=wordRange(t)
        assert.equal(p.last,cursor-1)
        assert.deepEqual(p.wires,t.wires)
        assert(p.value===t.value&&p.literal===t.literal&&p.symbol===t.symbol)
        assert.equal(!!p.boundary,!!t.boundary||previous!==undefined&&source!==previous+1)
        previous=source
        const position=offset+source
        const role=ownership.get(position)===part?'primary':'support'
        assert(spans[part][role].includes(position))
        if(details)assert.equal(details[index].entries[j-1],position)
      }
      assert(j&&j===unit.sourceOrder.length)
    }
    assert.equal(kept.size,origin.length)
    offset+=origin.sourceOrder.length
  }
}

export function inspect(input,cuts,mode){
  const options={mode}
  const result=projectCuts(input,cuts,options)
  validate(input,result)
  const blind=projectCuts(input.map(redact),cuts,options)
  assert.equal(blind.reason,result.reason)
  assert.deepEqual(blind.spans,result.spans)
  for(const [i,group] of result.original.entries()){
    const peer=blind.original[i]
    assert.deepEqual(peer.details,group.details)
    assert.deepEqual(peer.units.map(r=>r.map(w=>w.id)),group.units.map(r=>r.map(w=>w.id)))
  }
  return result
}

function training(){
  const collection=read('../../../tests/lineage/simulation/pairs96/collection.json')
  assert.equal(sha(collection),'2f8f965af9e7196c35ec725355f9849a63f5cfdd068cc2d3ad9fe628f930ce5b')
  const tallies={tight:{},shared:{}}
  let messages=0,gaps=0,prior=0
  const add=(table,key)=>table[key]=(table[key]??0)+1
  for(const [slug,info] of Object.entries(JSON.parse(collection).shards)){
    const raw=read('../../../runs/'+slug+'/scene.jsonl')
    assert.equal(sha(raw),info.accepted)
    for(const line of raw.toString().trimEnd().split('\n')){
      const {syntax,sourceOrder,split}=JSON.parse(line)
      assert.equal(split,'train')
      const input=sentences(syntax,sourceOrder)
      const old=syntaxCircuits(input).parts.length>1
      if(old)prior++
      messages++
      gaps+=sourceOrder.length-1
      for(const [mode,table] of Object.entries(tallies)){
        const mask=cutMask(input,{mode})
        assert.deepEqual(mask,cutMask(input.map(redact),{mode}))
        let any=false
        for(let i=1;i<sourceOrder.length;i++){
          if(!mask[i]){add(table,'masked');continue}
          const result=inspect(input,[i],mode)
          add(table,result.reason??'represented')
          if(!result.accepted)continue
          any=true
          if(result.spans.some(s=>s.support.length))add(table,'withSupport')
        }
        if(any)add(table,'messages')
        if(any&&!old)add(table,'additionalMessages')
        if(!any&&old)add(table,'lostMessages')
      }
    }
  }
  return {schema:sha(schema),source:sha(collection),project:sha(read('./project.mjs')),
    messages,gaps,syntaxCircuitsMessages:prior,tallies}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(training(),null,2))
