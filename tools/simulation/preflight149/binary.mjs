// Match the little-endian dtypes of the signed training caches. No weights,
// target labels or future events are needed at the first decision.
import assert from 'node:assert/strict'
import {mentions} from '../edges143/features.mjs'
import {observed as direction} from '../edges143/runtime.mjs'
import {observed as position} from '../position133/runtime.mjs'
import {sha} from './evidence.mjs'

const spec={
  u16:['writeUInt16LE',2],u32:['writeUInt32LE',4],f32:['writeFloatLE',4]
}

function pack(fields,bytes){
  const b=Buffer.alloc(bytes)
  let offset=0
  for(const [kind,values] of fields){
    const [put,width]=spec[kind]
    for(const x of values){
      assert(Number.isFinite(x)&&(kind==='f32'||Number.isInteger(x)))
      b[put](x,offset)
      offset+=width
    }
  }
  assert.equal(offset,bytes)
  return [b.length,sha(b)]
}

export function binary(rows,labels,{aliases,links,history},p){
  const vector=(type,a)=>pack([[type,a]],spec[type][1]*a.length)
  const matrix=(type,a,n)=>pack([[type,a.flatMap(row=>{
    assert.equal(row.length,n)
    return Array.from(row)
  })]],spec[type][1]*n*a.length)
  const addresses=[...labels.keys()]
  assert.deepEqual(p.map(r=>r.id),addresses)
  assert.equal(history.length,addresses.length)
  return {
    edgeAddress:vector('u32',addresses),
    occurrences:pack(rows.flatMap(({index,a,b,words,x})=>{
      assert.equal(words.length,8)
      assert.equal(x.length,40)
      return [['u32',[index,a,b]],['u16',words],['f32',x]]
    }),188*rows.length),
    dynamic:matrix('u16',history,16),edge:matrix('u32',links,2),alias:matrix('u32',aliases,2),
    addr:vector('u16',addresses),tokens:matrix('u16',p.map(r=>r.tokens),8),
    static:matrix('f32',p.map(r=>r.x.slice(0,48)),48),
    prefix:matrix('f32',p.map(r=>r.x.slice(48)),16)
  }
}

export function snapshot(linked,rep,constants){
  const {rows,labels}=mentions(rep.order133)
  const d=direction(linked,rep,constants,labels)
  const p=position(linked,rep,constants)
  return binary(rows,labels,d,p)
}
