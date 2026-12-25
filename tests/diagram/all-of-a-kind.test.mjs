// All of a kind: the lookup gives those that the description fits; what a question asks about is not changed; all
// of a kind is deleted only where the message holds a word of removing.
import test from 'node:test'
import assert from 'node:assert/strict'
import {outOfReach} from '../../wireVMTools/diagram/parameters/negation.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'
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
const scene=initial([['Parser','red'],['Cache','grey'],['Queue','red'],['Store','grey'],['Lexer','red']])
const id=label=>scene.objects.find(o=>o.label===label).id
const labels=ids=>ids.map(k=>scene.objects.find(o=>o.id===k).label)
const c={ink:{red:1,grey:2,blue:3},cat:{style:{}},book:{shape:{circle:'circle',circles:'circle'},scale:{small:1}},parameterRules:{lookup:true,negation:true,delete:true}}
const find=(text,query)=>{const context=requestScope(text);return [findParameters(c,scene,query,'',context),context]}

// "Remove every red node."
const red=()=>reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x1']),w('x1','nominal',['dependent','every'],['dependent','red'],['head','node'])])
// "Make all the red nodes blue."
const paint=()=>reading([w('x0','clause',['form','imperative'],['verb','Make'],['complement','→x1'],['complement','→x2']),w('x1','nominal',['dependent','all'],['dependent','the'],['dependent','red'],['head','nodes']),w('x2','nominal',['head','blue'])])
// "Make all red nodes circles.", read as one nominal.
const circles=()=>reading([w('x0','clause',['form','imperative'],['verb','Make'],['complement','→x1']),w('x1','nominal',['dependent','all'],['dependent','red'],['dependent','nodes'],['head','circles'])])
// "Colour every node blue."
const every=()=>reading([w('x0','clause',['form','imperative'],['verb','Colour'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','every'],['head','node'])])
// "Is every node a circle?"
const asked=()=>reading([w('x0','clause',['form','interrogative'],['verb','Is'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['dependent','every'],['head','node']),w('x2','nominal',['dependent','a'],['head','circle'])])
// "Tidy all the nodes."
const tidy=()=>reading([w('x0','clause',['form','imperative'],['verb','Tidy'],['complement','→x1']),w('x1','nominal',['dependent','all'],['dependent','the'],['head','nodes'])])

test('all of a kind with a colour gives the nodes of that colour, also from a part of the description',()=>{
  assert.deepEqual(labels(find(red(),'every red node')[0].objects),['Parser','Queue','Lexer'])
  assert.deepEqual(labels(find(paint(),'all the red nodes')[0].objects),['Parser','Queue','Lexer'])
  // The hint of the policy holds a part of the nominal, or the verb with it.
  assert.deepEqual(labels(find(paint(),'all the red')[0].objects),['Parser','Queue','Lexer'])
  assert.deepEqual(labels(find(paint(),'Make all')[0].objects),['Parser','Queue','Lexer'])
  // What follows the word for the kind is not said of it.
  assert.deepEqual(labels(find(circles(),'all red nodes')[0].objects),['Parser','Queue','Lexer'])
  // Without a description, all of the kind.
  assert.equal(find(every(),'every node')[0].objects.length,5)
})
test('a description that fits nothing finds nothing, and not all of the kind',()=>{
  const blue=reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x1']),w('x1','nominal',['dependent','every'],['dependent','blue'],['head','node'])])
  const [result]=find(blue,'every blue node')
  assert.equal(result.status,'missing')
  assert.deepEqual(result.objects,[])
})
test('what a question about how things are asks about is not changed',()=>{
  const reach=text=>Object.fromEntries([...outOfReach(requestScope(text),scene)].map(([k,v])=>[labels([k])[0],v.how]))
  // "Is Parser red?"
  const one=()=>reading([w('x0','clause',['form','interrogative'],['verb','Is'],['modifier','red'],['subject','→x1']),w('x1','nominal',['head','Parser'])])
  assert.deepEqual(reach(one()),{Parser:'asked'})
  assert.throws(()=>parameters(c,scene,'set',{target:id('Parser'),property:'colour',value:'red'},requestScope(one())),/asks about “Parser”, so I changed nothing/)
  // "Are Parser and Cache big?": both are asked about. An arrow is drawn all the same: "where is Parser => Cache?".
  const pair=()=>reading([w('x0','clause',['form','interrogative'],['auxiliary','Are'],['verb','big'],['subject','→x3']),w('x1','nominal',['head','Parser']),w('x2','nominal',['head','Cache']),
    w('x3','coordination',['conjunction','and'],['conjunct','→x1'],['conjunct','→x2'])])
  assert.deepEqual(reach(pair()),{Parser:'asked',Cache:'asked'})
  assert.throws(()=>parameters(c,scene,'scale',{target:id('Cache'),direction:'grow'},requestScope(pair())),/asks about “Cache”/)
  assert.doesNotThrow(()=>parameters({...c,parameterRules:{negation:true}},scene,'arrow',{from:id('Parser'),to:id('Cache')},requestScope(pair())))
  // "Can you make Parser red?" and "Could Parser be red?" ask for the change.
  const can=reading([w('x0','clause',['form','interrogative'],['auxiliary','Can'],['verb','make'],['modifier','red'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['head','you']),w('x2','nominal',['head','Parser'])])
  const could=reading([w('x0','clause',['form','interrogative'],['auxiliary','Could'],['verb','be'],['modifier','red'],['subject','→x1']),w('x1','nominal',['head','Parser'])])
  assert.deepEqual(reach(can),{})
  assert.deepEqual(reach(could),{})
  // "Why is Parser red? Make it blue.": the message says what to do after the question.
  const why=reading([w('w1','clause',['form','interrogative'],['modifier','Why'],['verb','is'],['modifier','red'],['subject','→w2']),w('w2','nominal',['head','Parser']),
    w('w3','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→w4']),w('w4','nominal',['head','it'])])
  assert.deepEqual(reach(why),{})
  assert.equal(parameters(c,scene,'set',{target:id('Parser'),property:'colour',value:'blue'},requestScope(why)).target,id('Parser'))
  // "Is Parser red? Make Parser blue.": named again outside the question.
  const twice=reading([w('x0','clause',['form','interrogative'],['verb','Is'],['modifier','red'],['subject','→x1']),w('x1','nominal',['head','Parser'])],
    [w('y0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→y1']),w('y1','nominal',['head','Parser'])])
  assert.deepEqual(reach(twice),{})
})
test('what a description in a question looked up is not changed either',()=>{
  const [result,context]=find(asked(),'every node')
  assert.equal(result.objects.length,5)
  assert.throws(()=>parameters(c,scene,'set',{target:id('Cache'),property:'shape',value:'circle'},context),/asks about “Cache”, so I changed nothing/)
  // A request about every node is carried out.
  const [,plain]=find(every(),'every node')
  assert.equal(parameters(c,scene,'set',{target:id('Cache'),property:'colour',value:'blue'},plain).target,id('Cache'))
})
test('all of a kind is deleted only where the message holds a word of removing',()=>{
  const [,arranged]=find(tidy(),'all the nodes')
  assert.throws(()=>parameters(c,scene,'delete',{target:id('Cache')},arranged),/does not ask to delete these, so “Cache” stays/)
  const [,removed]=find(red(),'every red node')
  assert.equal(parameters(c,scene,'delete',{target:id('Queue')},removed).target,id('Queue'))
  // "Tidy all the nodes. Parser goes.": looked up again by its name, a node is deleted as before.
  const named=requestScope(reading(tidy()[0],[w('y0','clause',['form','declarative'],['verb','goes'],['subject','→y1']),w('y1','nominal',['head','Parser'])]))
  findParameters(c,scene,'all the nodes','',named)
  findParameters(c,scene,'Parser','',named)
  assert.equal(parameters(c,scene,'delete',{target:id('Parser')},named).target,id('Parser'))
  assert.throws(()=>parameters(c,scene,'delete',{target:id('Cache')},named),/does not ask to delete these/)
})

test('a shape in the plural is that shape for every node of the message, also after another call has read the word',()=>{
  // "Make Parser and Cache circles.", read with the shape in the clause of the nodes.
  const text=reading([w('x0','clause',['form','imperative'],['verb','Make'],['complement','→x1'],['complement','→x2'],['modifier','circles']),
    w('x1','nominal',['head','Parser']),w('x2','nominal',['head','Cache'])])
  const plain={...c,book:{shape:{circle:'circle'},scale:{small:1}},parameterRules:{...c.parameterRules,property:true}},context=requestScope(text)
  const first=parameters(plain,scene,'set',{target:id('Parser'),property:'shape',value:'circles'},context)
  // The word has now been read for the first node. "I want diamonds. Not for Kiln. The rest." gave the first node
  // of the rest its shape and left the others with a word that is no shape.
  assert.deepEqual(context.notes.at(-1).consumed.length,1)
  const second=parameters(plain,scene,'set',{target:id('Cache'),property:'shape',value:'circles'},context)
  assert.deepEqual([first.value,second.value],['circle','circle'])
})
