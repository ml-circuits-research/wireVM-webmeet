// Run only the source splice with synthetic arrays. No archive, reader, board
// or model weights are loaded. The original block is the control.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {allowedPointer} from '../../../wireVMTools/common/policy-contract.mjs'
import {overlay,install} from './install.mjs'
import {decode,subscribe} from './runtime.mjs'

const root=new URL('../../../',import.meta.url)
const original=readFileSync(new URL('models/common/network.mjs',root),'utf8')
const versions={control:original,audit:overlay(original,'audit'),joint:overlay(original,'joint')}

function exercise(version,{linked=false,missing=false,stop=false,independent=false}={}){
  const code=versions[version]
  const begin=code.indexOf('      const args={},scores=[]')
  const end=code.indexOf('\n    }\n  }}',begin)
  assert(begin>0&&end>begin)
  const control=code.slice(begin,end)
  const events=[],traces=[],records=[],published=[]
  const config={ops:[null,'typed'],slots:[[],['a','b']],public:[{}],
    currentSlots:[[],[true,false]],domain:[[],[[false,true,false,true],[false,false,!missing,false]]]}
  const rep={handles:['constant','a1','a2','b3','b4','other','marker'],types:[1,1,1,2,2,3,2]}
  function roleScore(i,chosen,address){
    if(i===0)return address===1?Math.log(0.59):Math.log(0.41)
    if(independent||chosen[0]===1)return -0.5
    return Math.log(address===3?0.01:0.99)
  }
  const projection=Object.assign((op,i,v,j,chosen)=>{
    assert.equal(op,1)
    return linked?roleScore(i,chosen,j):0
  },{record:addr=>records.push([...addr])})
  const fields={
    op:stop?0:1,config,rep,allowedPointer,decode123:decode,
    argumentContext:linked||independent?undefined:'prefix',metadata:{argumentOrder:linked?'linked':undefined},
    row:(_,n)=>n-2,stride:2,width:4,decision:0,keys:rep.types.map((_,i)=>i),
    intent:stop?null:{permitted:t=>t===1,specialize:r=>r,record:7,diagnostics:()=>8},
    argumentRole:(i,selected)=>({i,selected:selected?.slice()??[]}),
    join:(a,b)=>b,ff:(name,r)=>r,extra:null,outcome:null,
    dot:({i,selected},j)=>linked?0:2*roleScore(i,selected,j),
    inputProjection:undefined,project:{ordered:true},projection,
    values:rep.types,sourceScores:{score:()=>0,record:addr=>published.push([...addr])},
    literalPrior:[0,0,-0.01,0,0,0,0],
    logits:[-2,1],trace:x=>traces.push(x),times:null
  }
  const run=Function(...Object.keys(fields),'"use strict"; let prior=[];\n'+control)
  let call=null,issue=null
  const off=subscribe(e=>events.push(e))
  try{
    call=run(...Object.values(fields))
  }catch(error){
    if(!error.attempt)throw error
    issue={message:error.message,attempt:error.attempt}
  }finally{off()}
  return {call,issue,records,published,traces,events}
}

test('only the signed slot block may be installed in an isolated checkout',()=>{
  assert.throws(()=>overlay(original+'\n','audit'),/Unsupported network/)
  assert.throws(()=>overlay(original,'none'),/Choose audit or joint/)
  assert.throws(()=>install(fileURLToPath(root),'joint'),/working checkout/)
  for(const mode of ['audit','joint']){
    const code=versions[mode]
    assert(code.endsWith(original.slice(original.indexOf('      projection?.record?.(chosen)'))))
    assert(code.includes(original.slice(0,original.indexOf('      const chosen=project?.ordered'))))
  }
})

for(const linked of [false,true]){
  test('control parity and one emitted trace with '+(linked?'linked projection':'prefix roles'),()=>{
    const expected=exercise('control',{linked})
    const observed=exercise('audit',{linked})
    const joint=exercise('joint',{linked})
    assert.deepEqual({...observed,events:[]},expected)
    assert.deepEqual(observed.call,{type:'typed',args:{a:'a1',b:'b3'},intent:7})
    assert.deepEqual(joint.call,{type:'typed',args:{a:'a2',b:'b4'},intent:7})
    assert.equal(joint.events.length,1)
    assert.deepEqual(observed.events[0].joint,joint.events[0].joint)
    assert.equal(joint.traces.length,1)
    const [x]=joint.traces,[y]=expected.traces
    assert.deepEqual(x.logits,y.logits)
    assert.deepEqual(x.scores[0],y.scores[0])
    assert.equal(x.scores[0].a2,x.beforePrior[0].a2-0.01)
    assert.deepEqual(Object.keys(x.scores[0]),['a1','a2'])
    assert.deepEqual(Object.keys(x.scores[1]),['b3','b4'])
    assert.equal(x.scores[1].b4,Math.log(0.99))
    assert.deepEqual(joint.records,[[2,4]])
    assert.deepEqual(joint.published,[[2,4]])
  })
}

test('the empty domain, partial attempt, independent scores and STOP retain the exact control',()=>{
  for(const options of [{missing:true},{independent:true},{stop:true}]){
    const expected=exercise('control',options)
    for(const mode of ['audit','joint']){
      const actual=exercise(mode,options)
      assert.deepEqual({...actual,events:[]},expected)
      assert.equal(actual.events[0].status,options.missing?'missing':options.stop?'stop':'complete')
      assert.equal(actual.events[0].changed,false)
    }
  }
})
