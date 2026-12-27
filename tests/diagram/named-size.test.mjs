import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {initial,edit,dimensions} from '../../wireVMTools/diagram/scene.mjs'
import {parameters,requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'

test('the typed size setting uses the same case normalization as other categorical properties',()=>{
  const scene=initial([['Arc','navy']])
  const [large]=edit(runtime.host,scene,'set',{target:'obj1',property:'size',value:'Large'})
  assert.equal(large.objects[0].size,'large')
  const [step]=edit(runtime.host,large,'scale',{target:'obj1',direction:'grow'})
  assert.equal(step.objects[0].size,'larger')
  assert.throws(()=>edit(runtime.host,scene,'set',{target:'obj1',property:'size',value:'make larger'}))
})

test('a side stretched without a number changes by a quarter, and by a number written before its unit',()=>{
  const c={...runtime.host,parameterRules:{size:true}},scene=initial([['Office','navy']]),node=scene.objects[0]
  const said=text=>{
    const words=text.split(' '),rows=words.map((v,i)=>wire('x'+i,'syntax.nominal',str('head',v)))
    rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:['x'+i]}))
    return requestScope([rows])
  }
  const distance=(text,hint,change='wider.centre')=>parameters(c,scene,'stretch',{target:node.id,change,distance:hint},said(text)).distance
  const [w,h]=dimensions(c,node)
  assert.equal(distance('make Office wider','wider'),String(Math.round(w/4)))
  assert.equal(distance('make Office taller','taller','taller.centre'),String(Math.round(h/4)))
  assert.equal(distance('make Office forty pixels wider','forty'),'40')
  // "one" points at a node here; a request with digits keeps the hint of the policy.
  assert.equal(distance('make the first one wider','one'),String(Math.round(w/4)))
  assert.equal(distance('make Office 40 wider','40'),'40')
  assert.equal(distance('make Office 40 wider','wider'),'wider')
  const args=parameters(c,scene,'stretch',{target:node.id,change:'wider.centre',distance:'wider'},said('make Office wider'))
  assert.equal(dimensions(c,edit(c,scene,'stretch',args)[0].objects[0])[0],w+Math.round(w/4))
})

test('"twice as large" is one measure, the factor, and "as large as you can" names a size',()=>{
  const c={...runtime.host,parameterRules:{size:true}},scene=initial([['Office','navy']])
  const said=text=>{
    const words=text.split(' '),rows=words.map((v,i)=>v==='twice'?wire('x'+i,'syntax.clause',str('modifier',v)):wire('x'+i,'syntax.nominal',str('head',v)))
    rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:['x'+i]}))
    return requestScope([rows])
  }
  const width=text=>dimensions(c,edit(c,scene,'scale',parameters(c,scene,'scale',{target:'obj1',direction:'grow'},said(text)))[0].objects[0])[0]
  assert.equal(width('make Office twice as large'),2*dimensions(c,scene.objects[0])[0])
  assert.equal(width('make Office as large'),dimensions(c,{...scene.objects[0],size:'large'})[0])
})
