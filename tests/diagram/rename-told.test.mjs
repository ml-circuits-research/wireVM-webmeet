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
test('what a relation leads to from the clause is acted on too',()=>{
  // "Leo walked to Biscuit."
  const walked=requestScope(reading([w('x0','nominal',['head','Leo']),w('x1','clause',['form','declarative'],['verb','walked'],['subject','→x0']),
    w('x2','relation',['marker','to'],['from','→x1'],['to','→x3']),w('x3','nominal',['head','Biscuit'])]))
  assert.throws(()=>parameters(c,scene,'rename',{target:id('Biscuit'),name:'Leo'},walked),/tells what “Leo” did to “Biscuit”/)
})
test('the name of another node is not given to a second one',()=>{
  // "Rename Biscuit to Dina."
  const dina=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Rename'],['complement','→x1']),w('x1','nominal',['head','Biscuit']),
    w('x2','relation',['marker','to'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Dina'])]))
  assert.throws(()=>parameters(c,scene,'rename',{target:id('Biscuit'),name:'Dina'},dina),/“Dina” is already the name of another node, so “Biscuit” keeps its name/)
})

test('a node that a told sentence only mentions is not deleted by it',()=>{
  const rules={...c,parameterRules:{delete:true,negation:true}}
  // "I called the number on the lamp. Dina answered the phone."
  const told=()=>requestScope(reading([w('x0','nominal',['head','I']),w('x1','clause',['form','declarative'],['verb','called'],['subject','→x0'],['complement','→x2']),
    w('x2','nominal',['dependent','the'],['head','number']),w('x3','relation',['marker','on'],['from','→x2'],['to','→x4']),w('x4','nominal',['dependent','the'],['head','Lamp'])]))
  assert.throws(()=>parameters(rules,scene,'delete',{target:id('Lamp')},told()),/Nothing in the message asks to delete “Lamp”, so it stays/)
  assert.throws(()=>parameters(rules,scene,'remove',{target:id('Lamp')},told()),/Nothing in the message asks to delete “Lamp”, so it stays/)
  // "Lamp goes.", "Out with Lamp.", "We do not need Lamp." and "Remove Lamp." delete. "Sorry, I meant Lamp." leans on
  // the message before, which the policy is not shown: what was meant can be a colour, so Lamp stays.
  const goes=requestScope(reading([w('x0','nominal',['head','Lamp']),w('x1','clause',['form','declarative'],['verb','goes'],['subject','→x0'])]))
  const out=requestScope(reading([w('x0','clause',['form','fragment'],['modifier','Out']),w('x1','relation',['marker','with'],['from','→x0'],['to','→x2']),w('x2','nominal',['head','Lamp'])]))
  const meant=requestScope(reading([w('x0','nominal',['head','I']),w('x1','clause',['form','declarative'],['discourse','Sorry'],['verb','meant'],['subject','→x0'],['complement','→x2']),w('x2','nominal',['head','Lamp'])]))
  const need=requestScope(reading([w('x0','nominal',['head','We']),w('x1','clause',['form','declarative'],['auxiliary','do'],['negation','not'],['verb','need'],['subject','→x0'],['complement','→x2']),
    w('x2','nominal',['dependent','the'],['head','light']),w('x3','relation',['marker','of'],['from','→x2'],['to','→x4']),w('x4','nominal',['head','Lamp'])]))
  const remove=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x1']),w('x1','nominal',['head','Lamp'])]))
  assert.throws(()=>parameters(rules,scene,'delete',{target:id('Lamp')},meant),/Nothing in the message asks to delete “Lamp”/)
  for(const scope of [goes,out,need,remove])assert.equal(parameters(rules,scene,'delete',{target:id('Lamp')},scope).target,id('Lamp'))
})
test('the name of the box Auto-draw is no name for a node',()=>{
  const box={...c,extensions:true,parameterRules:{}}
  const scope=()=>requestScope(reading([w('x0','nominal',['dependent','Untick'],['head','auto-draw']),w('x1','clause',['form','fragment'])]))
  for(const name of ['auto-draw','Untick auto-draw','auto-draw off','Auto draw: off'])
    assert.throws(()=>parameters(box,scene,'node',{name},scope()),/is the Auto-draw box, not a node/)
  // A name with another word in it is a name: "Auto parts", "Draw bridge".
  for(const name of ['Auto parts','Draw bridge','Autopilot'])assert.equal(parameters(box,scene,'node',{name},scope()).name,name)
})
test('"Leo should replace Biscuit" and "Leo should be the new name for Biscuit" give the name',()=>{
  const replace=requestScope(reading([w('x0','nominal',['head','Leo']),w('x1','clause',['form','declarative'],['auxiliary','should'],['verb','replace'],['subject','→x0'],['complement','→x2']),w('x2','nominal',['head','Biscuit'])]))
  const naming=requestScope(reading([w('x0','nominal',['head','Leo']),w('x1','clause',['form','declarative'],['auxiliary','should'],['verb','be'],['subject','→x0'],['complement','→x2']),
    w('x2','nominal',['dependent','the'],['dependent','new'],['head','name']),w('x3','relation',['marker','for'],['from','→x2'],['to','→x4']),w('x4','nominal',['head','Biscuit'])]))
  for(const scope of [replace,naming])assert.equal(parameters(c,scene,'rename',{target:id('Biscuit'),name:'Leo'},scope).name,'Leo')
})
