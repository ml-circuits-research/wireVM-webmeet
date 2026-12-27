// The register of the conversation: what the virtual machine records after a message and what it resolves from it.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mentioned,bound} from '../../wireVMTools/common/register.mjs'
const nodes=[{id:'obj1',label:'Billing'},{id:'obj2',label:'Audit'},{id:'obj3',label:'Day shift'},{id:'obj4',label:'Archive'}]
const book={group:{both:2,them:0,'all three':3},rest:['the other one','the rest','the others','the other two'],order:{'the first':1,'the second':2,'the last one':-1}}
test('a message leaves the nodes it named, in the order of the text, then the nodes its calls touched',()=>{
  assert.deepEqual(mentioned(nodes,'Check audit, then the Day shift.'.split(' '),['obj4','obj2']),['obj2','obj3','obj4'])
  assert.deepEqual(mentioned(nodes,['hello'],[]),[])
})
test('group, rest and order are resolved from the register, and nothing is guessed',()=>{
  const two={mentions:['obj1','obj2'],focus:'obj2'},three={mentions:['obj1','obj2','obj3'],focus:''}
  assert.deepEqual(bound(book,two,'Both').objects,['obj1','obj2'])
  assert.deepEqual(bound(book,three,'all three').objects,['obj1','obj2','obj3'])
  assert.equal(bound(book,three,'both'),undefined)
  assert.equal(bound(book,{mentions:['obj1'],focus:'obj1'},'them'),undefined)
  assert.deepEqual(bound(book,two,'the other one',['obj1']).objects,['obj2'])
  assert.deepEqual(bound(book,two,'the other one').objects,['obj1'])
  assert.equal(bound(book,three,'the other one'),undefined)
  assert.deepEqual(bound(book,three,'the first').objects,['obj1'])
  assert.deepEqual(bound(book,three,'the last one').objects,['obj3'])
  assert.deepEqual(bound(book,three,'the second').objects,['obj2'])
  assert.equal(bound(book,{mentions:[],focus:''},'the first'),undefined)
  assert.equal(bound(book,three,'Billing'),undefined)
})
// "Add Oven, Fridge and Sink, then link them together." joined the nodes that stood there before as well (27 December).
test('them and both are the nodes that the request in hand has made, where it made two or more',()=>{
  const before={mentions:['obj1','obj2'],focus:'obj2'}
  assert.deepEqual(bound(book,{...before,made:['obj3','obj4']},'them').objects,['obj3','obj4'])
  assert.deepEqual(bound(book,{...before,made:['obj3','obj4']},'both').objects,['obj3','obj4'])
  assert.deepEqual(bound(book,{...before,made:['obj3']},'them').objects,['obj1','obj2'])
  assert.deepEqual(bound(book,{...before,made:['obj2','obj3','obj4']},'both').objects,['obj1','obj2'])
  assert.deepEqual(bound(book,{mentions:[],made:['obj3','obj4']},'them').objects,['obj3','obj4'])
})
test('in a later part of a message, the other one is the rest of the latest nodes named together',()=>{
  const other=(groups,named=[],mentions=groups.at(-1))=>bound(book,{mentions,focus:mentions.at(-1),groups},'the other one',named)?.objects
  assert.deepEqual(other([['obj2','obj3'],['obj3']]),['obj2'])                 // "Colour Day shift pink, and the other one teal."
  assert.deepEqual(other([['obj1','obj4'],['obj1','obj2']]),['obj4'])          // "Arrow from Billing to Audit. Same for the other one."
  assert.deepEqual(other([[],['obj1','obj2'],['obj1']]),['obj2'])              // "Take Billing and Audit. Make Billing red and the other one blue."
  assert.deepEqual(other([['obj1','obj2','obj3'],['obj1'],['obj2']]),['obj3']) // "Billing red, Audit green, the other one blue."
  assert.equal(other([[],['obj1','obj2']]),undefined)                          // not one of the two that were just coloured
  // "Billing and Audit are the ends. The other two lead to Billing.": not Audit alone; the drawing says which two.
  const said=(words,groups,named)=>bound(book,{mentions:groups.at(-1),focus:'',groups},words,named)?.objects
  assert.equal(said('the other two',[[],['obj1','obj2']],['obj1']),undefined)
  assert.equal(said('the others',[[],['obj1','obj2']],['obj1']),undefined)
  assert.deepEqual(said('the other two',[['obj1','obj2','obj3'],['obj1']],[]),['obj2','obj3'])
  assert.equal(bound(book,{mentions:['obj1','obj2','obj3'],focus:'obj1'},'the other one'),undefined)
  assert.deepEqual(other([['obj1','obj2']],[],['obj1','obj2']),['obj1'])       // nothing named yet in this message: against the focus
})

// Through the virtual machine: what a message leaves for the next one.
import {after} from 'node:test'
import {openModel} from '../../models/common/release.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,executions[20].host)
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
function read(...words){
  const rows=words.map((value,i)=>wire('a'+i,'syntax.nominal',str('head',value)))
  rows.sourceOrder=words.map((value,i)=>({first:i,last:i,value,wires:['a'+i],boundary:false}))
  return [rows]
}
const ack={type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}
async function say(state,words,calls=[ack]){
  let next=0
  const r=await request(active,state,read(...words)).predict({begin:()=>()=>calls[next++]??null})
  assert(!r.error,r.error)
  return r.session
}
test('a remark that names one node makes it the node talked about; a remark about two leaves that alone',async()=>{
  let s=start(initial([['Billing','grey'],['Audit','grey'],['Archive','grey']]))
  assert.equal(s.focus??'','')
  s=await say(s,['I','keep','thinking','about','Billing'])
  assert.equal(s.focus,'obj1')
  assert.deepEqual(s.mentions,['obj1'])
  s=await say(s,['Audit','and','Archive','need','a','look'])
  assert.equal(s.focus,'obj1')
  assert.deepEqual(s.mentions,['obj2','obj3'])
  s=await say(s,['Thanks'])
  assert.deepEqual(s.mentions,['obj2','obj3'])
  // The words that point back by order are the bare ordinals. "The first node" is left to the drawing.
  const {default:registerBook}=await import('../../wireVMTools/diagram/register-book.mjs')
  assert.deepEqual(bound(registerBook,s,'the first one').objects,['obj2'])
  assert.equal(bound(registerBook,s,'the first node'),undefined)
})
