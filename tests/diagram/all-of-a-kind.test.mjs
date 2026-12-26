// All of a kind: the lookup gives those that the description fits; all of a kind is deleted only where the message
// holds a word of removing; a shape in the plural is that shape.
import test from 'node:test'
import assert from 'node:assert/strict'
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
test('where the hint is a piece of the phrase and finds nothing, the phrase is read to its end',()=>{
  // "Make the all nodes blue.": the hint is "Make the".
  const odd=reading([w('x0','clause',['form','imperative'],['verb','Make'],['complement','→x1'],['complement','→x2']),w('x1','nominal',['dependent','the'],['dependent','all'],['head','nodes']),w('x2','nominal',['head','blue'])])
  const [all,context]=find(odd,'Make the')
  assert.equal(all.objects.length,5)
  // Both attempts stay in the record: the hint of the policy found nothing, the whole phrase did.
  assert.deepEqual(context.notes.map(n=>[n.resolved.query,n.resolved.status]),[['Make the','missing'],['all nodes','found']])
  // What the nominal says of the kind counts here too. A phrase without a word for all or for the rest is not read on.
  assert.deepEqual(labels(find(red(),'Remove')[0].objects),['Parser','Queue','Lexer'])
  const one=reading([w('x0','clause',['form','imperative'],['verb','Make'],['complement','→x1']),w('x1','nominal',['dependent','the'],['dependent','red'],['head','node'])])
  assert.equal(find(one,'Make the')[0].status,'missing')
  // "Link every one of these": the kind is told after the word for all.
  const link=reading([w('x0','clause',['form','imperative'],['verb','Link'],['complement','→x1']),w('x1','nominal',['dependent','every'],['head','one'])])
  assert.equal(find(link,'Link every')[0].objects.length,5)
})
test('a description that fits nothing finds nothing, and not all of the kind',()=>{
  const blue=reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x1']),w('x1','nominal',['dependent','every'],['dependent','blue'],['head','node'])])
  const [result]=find(blue,'every blue node')
  assert.equal(result.status,'missing')
  assert.deepEqual(result.objects,[])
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
