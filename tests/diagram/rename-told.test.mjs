// A new name that the message does not give: the name of another node, or the subject of a clause that acts on the node.
import test from 'node:test'
import assert from 'node:assert/strict'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

const w=(id,type,...slots)=>wire(id,'syntax.'+type,...slots.map(([k,v])=>String(v).startsWith('→')?ref(k,String(v).slice(1)):k==='form'?atom(k,v):str(k,v)))
function reading(...sentences){
  return sentences.map(rows=>{
    const order=rows.flatMap(row=>row.slots.filter(s=>s[1]==='str').flatMap(s=>String(s[2]).split(' ').map(v=>[v,row.id])))
    rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return rows
  })
}
const scene=initial([['Biscuit','grey'],['Dina','grey'],['Lamp','grey']])
const id=label=>scene.objects.find(o=>o.label===label).id
const c={ink:{grey:1},cat:{style:{}},book:{shape:{},scale:{}},parameterRules:{name:'whole'}}
// "Leo hugged Biscuit."
const hugged=()=>requestScope(reading([w('x0','nominal',['head','Leo']),w('x1','clause',['form','declarative'],['verb','hugged'],['subject','→x0'],['complement','→x2']),w('x2','nominal',['head','Biscuit'])]))
// "Rename Biscuit to Leo."
const asked=()=>requestScope(reading([w('x0','clause',['form','imperative'],['verb','Rename'],['complement','→x1']),w('x1','nominal',['head','Biscuit']),
  w('x2','relation',['marker','to'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Leo'])]))
// "Biscuit is now Leo."
const now=()=>requestScope(reading([w('x0','nominal',['head','Biscuit']),w('x1','clause',['form','declarative'],['verb','is'],['modifier','now'],['subject','→x0'],['complement','→x2']),w('x2','nominal',['head','Leo'])]))

test('the subject of a clause that acts on a node is not its new name',()=>{
  assert.throws(()=>parameters(c,scene,'rename',{target:id('Biscuit'),name:'Leo'},hugged()),/tells what “Leo” did to “Biscuit”, so I renamed nothing/)
  assert.equal(parameters(c,scene,'rename',{target:id('Biscuit'),name:'Leo'},asked()).name,'Leo')
  assert.equal(parameters(c,scene,'rename',{target:id('Biscuit'),name:'Leo'},now()).name,'Leo')
})
test('the name of another node is not given to a second one',()=>{
  // "Rename Biscuit to Dina."
  const dina=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Rename'],['complement','→x1']),w('x1','nominal',['head','Biscuit']),
    w('x2','relation',['marker','to'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Dina'])]))
  assert.throws(()=>parameters(c,scene,'rename',{target:id('Biscuit'),name:'Dina'},dina),/“Dina” is already the name of another node, so “Biscuit” keeps its name/)
})
