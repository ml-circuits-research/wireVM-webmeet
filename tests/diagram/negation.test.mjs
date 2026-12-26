// What a message puts out of reach, read from its clauses: negated, excepted, kept.
import test from 'node:test'
import assert from 'node:assert/strict'
import {outOfReach,nameOutOfReach,pointsBack} from '../../wireVMTools/diagram/parameters/negation.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {untouchedNodes} from '../../wireVMTools/diagram/untouched.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

// A reading as the reader gives it: wires in the order of the text, each word of a string slot a part.
const w=(id,type,...slots)=>wire(id,'syntax.'+type,...slots.map(([k,v])=>String(v).startsWith('→')?ref(k,String(v).slice(1)):k==='form'?atom(k,v):str(k,v)))
function reading(...sentences){
  return sentences.map(rows=>{
    const order=rows.flatMap(row=>row.slots.filter(s=>s[1]==='str').flatMap(s=>String(s[2]).split(' ').map(v=>[v,row.id])))
    rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return rows
  })
}
const scene=initial([['Parser','red'],['Cache','red'],['Queue','red'],['Store','red']])
const id=label=>scene.objects.find(o=>o.label===label).id
const reach=text=>{const m=outOfReach(requestScope(text),scene);return Object.fromEntries([...m].map(([k,v])=>[scene.objects.find(o=>o.id===k).label,v.how]))}
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{negation:true}}

const forbid=reading([w('x0','clause',['form','imperative'],['auxiliary','Do'],['negation','not'],['verb','remove'],['complement','→x1']),w('x1','nominal',['head','Parser'])])
const butNot=reading([w('x0','clause',['form','imperative'],['verb','Delete'],['complement','→x1']),w('x1','nominal',['head','Cache']),
  w('x2','coordination',['conjunction','but'],['conjunct','→x0'],['conjunct','→x3']),w('x3','clause',['form','fragment'],['negation','not'],['complement','→x4'],['ellipsis','→x0']),w('x4','nominal',['head','Parser'])])
const except=reading([w('x0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','all'],['head','nodes']),
  w('x2','relation',['marker','except'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Parser'])])
const apart=reading([w('x0','clause',['form','imperative'],['verb','Colour'],['modifier','green'],['complement','→x1']),w('x1','nominal',['head','everything']),
  w('x2','relation',['marker','apart from'],['from','→x0'],['to','→x4']),w('x3','nominal',['head','Cache']),w('x4','coordination',['conjunction','and'],['conjunct','→x3'],['conjunct','→x5']),w('x5','nominal',['head','Queue'])])
const instead=reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x2']),w('x1','nominal',['head','Cache']),
  w('x2','coordination',['conjunction','instead of'],['conjunct','→x1'],['conjunct','→x3']),w('x3','nominal',['head','Parser'])])
const other=reading([w('x0','clause',['form','imperative'],['verb','Delete'],['modifier','other'],['complement','→x1']),w('x1','nominal',['dependent','every'],['head','node']),
  w('x2','relation',['marker','than'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Parser'])])
const leave=reading([w('x0','clause',['form','imperative'],['verb','Leave'],['complement','→x1']),w('x1','nominal',['head','Parser']),
  w('x5','coordination',['conjunction','and'],['conjunct','→x0'],['conjunct','→x6']),w('x6','clause',['form','imperative'],['verb','delete'],['complement','→x7']),w('x7','nominal',['head','Cache'])])
const rename=reading([w('x0','clause',['form','imperative'],['auxiliary','Do'],['negation',"n't"],['verb','delete'],['complement','→x1']),w('x1','nominal',['head','Parser']),
  w('x2','clause',['form','imperative'],['verb','rename'],['complement','→x3']),w('x3','nominal',['head','it'])])
const again=reading([w('x0','clause',['form','imperative'],['auxiliary','Do'],['negation','not'],['verb','remove'],['complement','→x1']),w('x1','nominal',['head','Store'])],
  [w('y0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→y1']),w('y1','nominal',['head','Store'])])

test('a negated clause, a fragment with "not", an exception, "instead of", "other than" and a verb of leaving put their nodes out of reach',()=>{
  assert.deepEqual(reach(forbid),{Parser:'negated'})
  assert.deepEqual(reach(butNot),{Parser:'excepted'})
  assert.deepEqual(reach(except),{Parser:'excepted'})
  assert.deepEqual(reach(apart),{Cache:'excepted',Queue:'excepted'})
  assert.deepEqual(reach(instead),{Parser:'excepted'})
  assert.deepEqual(reach(other),{Parser:'excepted'})
  assert.deepEqual(reach(leave),{Parser:'kept'})
})
test('a verb of wanting, a form of "be", "why not" and "keep it tiny" put nothing out of reach',()=>{
  // "I do not need Parser, remove it"
  const need=reading([w('x0','clause',['form','declarative'],['auxiliary','do'],['negation','not'],['verb','need'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['head','I']),w('x2','nominal',['head','Parser']),
    w('x3','clause',['form','imperative'],['verb','remove'],['complement','→x4']),w('x4','nominal',['head','it'])])
  // "It's not Parser, it's Lexer"
  const wrong=reading([w('w1','nominal',['head','It']),w('w2','clause',['form','declarative'],['verb',"'s"],['negation','not'],['subject','→w1'],['complement','→w3']),w('w3','nominal',['head','Parser'])])
  // "Well, why not, Cache too"
  const why=reading([w('w3','clause',['form','fragment'],['modifier','why'],['negation','not'],['modifier','too'],['complement','→w4']),w('w4','nominal',['head','Cache'])])
  // "Keep Queue tiny" and "That leaves Store without a purpose"
  const tiny=reading([w('a','clause',['form','imperative'],['verb','Keep'],['modifier','tiny'],['complement','→b']),w('b','nominal',['head','Queue'])],
    [w('c','nominal',['head','That']),w('d','clause',['form','declarative'],['verb','leaves'],['subject','→c'],['complement','→e']),w('e','nominal',['head','Store'])])
  for(const text of [need,wrong,why,tiny])assert.deepEqual(reach(text),{})
})
test('a name of several words with a number is out of reach as a whole',()=>{
  const board=initial([['Silo 3 92','red'],['Bakery','red'],['Leave requests','red']])
  // "Make all nodes blue except Silo 3 92."
  const silo=reading([w('x0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','all'],['head','nodes']),
    w('x2','relation',['marker','except'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Silo']),w('x5','nominal',['head','3']),w('x7','nominal',['head','92']),
    w('x4','relation',['from','→x3'],['to','→x5']),w('x6','relation',['from','→x3'],['to','→x7'])])
  assert.deepEqual([...outOfReach(requestScope(silo),board).keys()],[board.objects[0].id])
  // "Leave requests to absences.": the node is named "Leave requests"; nothing is put out of reach.
  const leaveRequests=reading([w('x0','clause',['form','imperative'],['verb','Leave'],['complement','→x1']),w('x1','nominal',['head','requests']),
    w('x2','relation',['marker','to'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','absences'])])
  assert.equal(outOfReach(requestScope(leaveRequests),board).size,0)
})
test('a node named again outside the negation is in reach',()=>{
  assert.deepEqual(reach(again),{})
})
test('a call that changes a node out of reach is refused in words; the others pass',()=>{
  const call=(text,op,a)=>parameters(c,scene,op,a,requestScope(text))
  assert.throws(()=>call(forbid,'delete',{target:id('Parser')}),/says not to do that to “Parser”/)
  assert.throws(()=>call(except,'set',{target:id('Parser'),property:'colour',value:'blue'}),/leaves “Parser” out/)
  assert.throws(()=>call(leave,'scale',{target:id('Parser'),direction:'grow'}),/leave “Parser” as it is/)
  assert.throws(()=>call(butNot,'delete',{target:id('Parser')}),/leaves “Parser” out/)
  assert.deepEqual(call(butNot,'delete',{target:id('Cache')}).target,id('Cache'))
  assert.deepEqual(call(except,'set',{target:id('Cache'),property:'colour',value:'blue'}).target,id('Cache'))
})
test('a negated verb with a clause that points back rules out the deletion and not the other change',()=>{
  const scope=()=>requestScope(rename)
  assert.equal(pointsBack(scope(),['it','that','this']),true)
  assert.throws(()=>parameters({...c,lookupBook:{focus:['it'],kind:{}}},scene,'delete',{target:id('Parser')},scope()),/says not to do that/)
  assert.equal(parameters({...c,lookupBook:{focus:['it'],kind:{}}},scene,'scale',{target:id('Parser'),direction:'grow'},scope()).target,id('Parser'))
})
test('a name that the message leaves out is not made a node',()=>{
  const add=reading([w('x0','clause',['form','imperative'],['verb','Add'],['complement','→x1']),w('x1','nominal',['head','Lexer']),
    w('x2','coordination',['conjunction','but'],['conjunct','→x0'],['conjunct','→x3']),w('x3','clause',['form','fragment'],['negation','not'],['complement','→x4'],['ellipsis','→x0']),w('x4','nominal',['head','Linker'])])
  assert.equal(nameOutOfReach(requestScope(add),'Linker').how,'excepted')
  assert.equal(nameOutOfReach(requestScope(add),'Lexer'),undefined)
})
test('the note of what was left does not name a node that the message leaves out',()=>{
  const after={...scene,objects:scene.objects.filter(o=>o.label!=='Cache')}
  assert.deepEqual(untouchedNodes(scene,after,[{type:'tool.draw-delete',args:{target:id('Cache')}}],instead),[])
})

test('beside a layout, a node that the message does not look up, name or point back at is not deleted',()=>{
  const rules={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{layout:true,delete:true}}
  const hexagon=()=>requestScope(reading([w('x0','clause',['form','imperative'],['verb','Arrange'],['complement','→x1']),w('x1','nominal',['head','everything']),
    w('x2','relation',['marker','as'],['from','→x0'],['to','→x3']),w('x3','nominal',['dependent','a'],['head','hexagon'])]))
  assert.throws(()=>parameters(rules,scene,'delete',{target:id('Queue')},hexagon()),/asks for a layout and names nothing to delete, so “Queue” stays/)
  // Looked up by this part of the message, the node goes.
  const found=hexagon()
  found.lookups=[id('Queue')]
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},found))
  // Named beside the layout, or pointed back at, it goes too.
  const named=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Use'],['complement','→x1']),w('x1','nominal',['dependent','a'],['head','grid']),
    w('x2','clause',['form','imperative'],['verb','drop'],['complement','→x3']),w('x3','nominal',['head','Queue'])]))
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},named))
  const back=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Use'],['complement','→x1']),w('x1','nominal',['dependent','a'],['head','grid']),
    w('x2','clause',['form','imperative'],['verb','remove'],['complement','→x3']),w('x3','nominal',['head','it'])]))
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},back))
  // Without a word of a layout the hint of the policy stands, as before.
  const plain=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x1']),w('x1','nominal',['dependent','the'],['dependent','middle'],['head','one'])]))
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},plain))
})
test('what is left out of all of them: "excluding", "leaving ... out", "all but", "that isn\'t", "without touching"',()=>{
  const order=(...more)=>reading([w('x0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','all'],['head','nodes']),...more])
  const beside=(verb,...modifier)=>order(w('x2','clause',['form','nonfinite'],['verb',verb],...modifier.map(v=>['modifier',v]),['complement','→x3']),w('x3','nominal',['head','Parser']))
  assert.deepEqual(reach(beside('excluding')),{Parser:'excepted'})
  assert.deepEqual(reach(beside('leaving','out')),{Parser:'excepted'})
  assert.deepEqual(reach(beside('leaving')),{})
  assert.deepEqual(reach(order(w('x2','coordination',['conjunction','but'],['conjunct','→x1'],['conjunct','→x3']),w('x3','nominal',['head','Parser']))),{Parser:'excepted'})
  assert.deepEqual(reach(order(w('x2','relation',['marker','that'],['from','→x1'],['to','→x3']),w('x3','clause',['form','declarative'],['verb','is'],['negation',"n't"],['complement','→x4']),w('x4','nominal',['head','Parser']))),{Parser:'excepted'})
  assert.deepEqual(reach(order(w('x2','relation',['marker','without'],['from','→x0'],['to','→x3']),w('x3','clause',['form','nonfinite'],['verb','touching'],['complement','→x4']),w('x4','nominal',['head','Parser']))),{Parser:'excepted'})
})
test('a node that is left out may be given another change after the others got theirs, and never theirs',()=>{
  const context=requestScope(except),call=(target,value)=>parameters(c,scene,'set',{target:id(target),property:'colour',value},context)
  assert.throws(()=>call('Parser','gold'),/leaves “Parser” out/)
  call('Cache','blue')
  assert.throws(()=>call('Parser','blue'),/leaves “Parser” out/)
  assert.equal(call('Parser','gold').target,id('Parser'))
  assert.throws(()=>parameters(c,scene,'delete',{target:id('Parser')},context),/leaves “Parser” out/)
})
test('a node left out of all of them stays out where a later sentence names it',()=>{
  const twice=reading([w('x0','clause',['form','imperative'],['verb','Delete'],['complement','→x1']),w('x1','nominal',['dependent','every'],['head','node']),
    w('x2','relation',['marker','except'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Parser'])],
    [w('y0','clause',['form','imperative'],['verb','Rename'],['complement','→y1']),w('y1','nominal',['head','Parser'])])
  assert.deepEqual(reach(twice),{})
  assert.deepEqual([...outOfReach(requestScope(twice),scene,true).keys()],[id('Parser')])
})
