// The fixed code of a wire must not depend on the names in it, and the wire must keep its text.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {encodeCircuit} from '../../models/common/encoder.mjs'
import {placeholders,numbered} from '../../models/common/placeholders.mjs'
const words=new Set(['connect','to','a','box','make','and','it','the'])
const base={bins:16384,classes:['syntax.clause','syntax.nominal','syntax.relation','vm.value','draw.node'],public:[]}
const encode=(on,state,inputs)=>on?numbered(words,(s,i)=>encodeCircuit(base,s,i),state,inputs):encodeCircuit(base,state,inputs)
const request=(a,b)=>[
  {id:'x0',type:'syntax.clause',slots:[['form','atom','imperative'],['verb','str','Connect'],['complement','ref','x1']]},
  {id:'x1',type:'syntax.nominal',slots:a.map((w,i)=>[i<a.length-1?'dependent':'head','str',w])},
  {id:'x2',type:'syntax.relation',slots:[['marker','str','to'],['from','ref','x0'],['to','ref','x3']]},
  {id:'x3',type:'syntax.nominal',slots:b.map((w,i)=>[i<b.length-1?'dependent':'head','str',w])},
  {id:'v1',type:'vm.value',slots:[['text','str',a.join(' ')],['source','ref','x1']]},
  {id:'v2',type:'vm.value',slots:[['text','str',b.join(' ')],['source','ref','x3']]}]
const board=labels=>labels.map((label,i)=>({id:'obj'+i,type:'draw.node',slots:[['label','str',label]]}))
const code=enc=>JSON.stringify(enc.features)
test('one wording has one code whatever the names are',()=>{
  const one=request(['Royal','Annex'],['Quay','Crane']),other=request(['Dragon','Head'],['Fuel','Stop'])
  assert.equal(code(encode(true,[],one)),code(encode(true,[],other)))
  assert.notEqual(code(encode(false,[],one)),code(encode(false,[],other)))
  assert.equal(one[1].slots[0][2],'Royal')
})
test('a name keeps its number in the request, on the board and in a later result',()=>{
  const names=placeholders(words)
  names.scan(request(['Royal','Annex'],['Quay','Crane']))
  names.scan(board(['Quay Crane','Mill','Royal Annex']))
  assert.equal(names.write('Connect Royal Annex to Quay Crane'),'Connect P1 P1 to P2 P2')
  assert.equal(names.write('Mill and the Quay Crane, 12'),'P3 and the P2 P2, P32')
  const enc=encode(true,board(['Quay Crane']),request(['Mill'],['Quay','Crane']))
  const same=encode(true,board(['Fuel Stop']),request(['Depot'],['Fuel','Stop']))
  assert.equal(code(enc),code(same))
  enc.add([{id:'r1',type:'draw.node',slots:[['label','str','Mill']]}])
  same.add([{id:'r1',type:'draw.node',slots:[['label','str','Depot']]}])
  assert.equal(code(enc),code(same))
})
test('structure words and signs keep their own code, and without the list nothing changes',()=>{
  const names=placeholders(words)
  names.scan([{type:'syntax.nominal',slots:[['head','str','Alpha -> Beta']]}])
  assert.equal(names.write('Make a box, Alpha -> Beta'),'Make a box, P1 -> P2')
  const plain=request(['Mill'],['Depot'])
  const coded=placeholders(new Set(['mill','depot','connect','to'])).coded(plain)
  assert.equal(code(encodeCircuit(base,[],plain)),code(encodeCircuit(base,[],coded)))
})

import {executions,editorExecution} from '../../models/common/editor-execution.mjs'
import {encoder,execution,versionOf} from '../../tools/simulation/execution.mjs'
test('a model is run by its version of execution and by nothing else',()=>{
  assert.deepEqual(executions[1].host,editorExecution())
  assert.equal(versionOf({}),1)
  assert.equal(versionOf({execution:2}),2)
  const one=execution(1),two=execution(2)
  assert.equal(one.words,null)
  assert(two.words.has('connect')&&!two.words.has('bakery'))
  assert.equal(two.host.parameterRules.name,'whole')
  assert.equal(two.host.reuseNodes,true)
  assert.notEqual(one.project,two.project)
  assert.equal(execution(11).host.fullReplies,true)
  assert(execution(12).books.includes('auto-draw')&&!execution(11).books.includes('auto-draw'))
  assert.equal(execution(13).setTargets,true)
  assert.equal(execution(14).host.saidAnswers,true)
  assert.equal(execution(15).host.adjacentValues,true)
  assert.equal(execution(16).host.describedLookup,true)
  assert.equal(execution(16).host.adjacentValues,undefined)
  assert.equal(execution(19).setTargets,2)
  assert.equal(execution(20).setTargets,3)
  assert.equal(execution(17).host.describedLookup,true)
  assert.equal(execution(18).host.describedLookup,true)
  assert.throws(()=>execution(21),/Unknown execution version/)
})
test('version 18 shows the policy the words of its archive, and does not run without them',()=>{
  const {WEBMEET_SHOWN:kept}=process.env;delete process.env.WEBMEET_SHOWN
  const host=()=>({ink:{},book:{shape:{},scale:{},category:{},direction:{},compass:{},delta:{}}}),config={}
  encoder(execution(18,{words:['undo','modify']}),host(),config)
  assert.deepEqual([...config.words].sort(),['modify','undo'])
  assert.equal(config.placeholders,'role')
  assert.throws(()=>encoder(execution(18),host(),{}),/needs the list of words of its archive/)
  if(kept)process.env.WEBMEET_SHOWN=kept
})
test('version 18: inside a nominal a word of the smaller list only is shown, elsewhere every word of the list',()=>{
  const host=()=>({ink:{},book:{shape:{},scale:{},category:{},direction:{},compass:{},delta:{}}}),config={}
  const run=encoder(execution(18,{words:['the','box','search','index','feeds'],inside:['the','box']}),host(),config)
  assert.equal(run,undefined)
  assert.deepEqual([...config.nominalWords].sort(),['box','the'])
  const names=placeholders(config.words,true,true,config.nominalWords)
  const rows=[
    {id:'x0',type:'syntax.nominal',slots:[['dependent','str','the'],['dependent','str','search'],['head','str','index']]},
    {id:'x1',type:'syntax.clause',slots:[['verb','str','feeds'],['subject','ref','x0'],['complement','ref','x2']]},
    {id:'x2',type:'syntax.nominal',slots:[['dependent','str','the'],['head','str','box']]},
    {id:'x3',type:'syntax.clause',slots:[['verb','str','search'],['complement','ref','x2']]},
    {id:'v1',type:'vm.value',slots:[['text','str','search index'],['source','ref','x0']]}]
  names.scan(rows)
  assert.deepEqual(names.coded(rows).map(row=>row.slots.filter(slot=>slot[1]==='str').map(slot=>slot[3]??slot[2]).join(' ')),
    ['the P1 P1','feeds','the box','search','P1 P1'])
  // An archive with one list only is read as before.
  encoder(execution(18,{words:['the','search']}),host(),config)
  assert.equal(config.nominalWords,undefined)
})
test('version 17 shows the words of every operation of the menu; before it "Undo." and "Redo." were one input',()=>{
  const shown=version=>{
    const run=execution(version),words=new Set([...run.books,...run.words])
    return ['Undo','Redo'].map(head=>{
      const names=placeholders(words,true,run.codedUnknown),rows=[{id:'x0',type:'syntax.nominal',slots:[['head','str',head]]}]
      names.scan(rows)
      return names.coded(rows)[0].slots[0].slice(2).at(-1)
    })
  }
  assert.deepEqual(shown(16),['P1','P1'])
  assert.deepEqual(shown(17),['Undo','Redo'])
  const words=execution(17).words
  for(const word of ['undo','redo','clear','reverse','swap','copy','group','ungroup','help','flip','erase','arrange'])assert(words.has(word),word)
})
test('by role: a word is the content of a name where the reading puts it in a nominal; a verb never is',()=>{
  const visible=new Set(['a','the','box','it'])
  const names=placeholders(visible,true)
  const rows=[
    {id:'x0',type:'syntax.nominal',slots:[['dependent','str','Loft'],['head','str','Stairs']]},
    {id:'x1',type:'syntax.clause',slots:[['form','atom','declarative'],['verb','str','supplies'],['subject','ref','x0'],['complement','ref','x2']]},
    {id:'x2',type:'syntax.nominal',slots:[['dependent','str','the'],['dependent','str','Trapdoor'],['head','str','box']]},
    {id:'v1',type:'vm.value',slots:[['text','str','supplies'],['source','ref','x1']]},
    {id:'v2',type:'vm.value',slots:[['text','str','Trapdoor box'],['source','ref','x2']]},
    {id:'obj1',type:'draw.node',slots:[['label','str','Mill Pond']]}]
  names.scan(rows)
  const text=names.coded(rows).map(row=>row.slots.filter(slot=>slot[1]==='str').map(slot=>slot[3]??slot[2]).join(' '))
  assert.deepEqual(text,['P1 P1','supplies','the P2 box','supplies','P2 box','P3 P3'])
  // The wire keeps its text for the tools.
  assert.equal(names.coded(rows)[0].slots[0][2],'Loft')
  // A word that is a name in one place and a verb in another is shown where it is a verb.
  const again=placeholders(visible,true)
  const both=[{id:'y0',type:'syntax.nominal',slots:[['head','str','Check']]},{id:'y1',type:'syntax.clause',slots:[['verb','str','check'],['complement','ref','y0']]}]
  again.scan(both)
  assert.deepEqual(again.coded(both).map(row=>row.slots[0][3]??row.slots[0][2]),['P1','check'])
})
test('by role with the code for an unknown word: a verb the model does not know is no name and is not shown, grammar is',()=>{
  const names=placeholders(new Set(['a','the','box','it','to']),true,true)
  const rows=[
    {id:'x0',type:'syntax.nominal',slots:[['head','str','Loft']]},
    {id:'x1',type:'syntax.clause',slots:[['form','atom','declarative'],['verb','str','lends'],['subject','ref','x0']]},
    {id:'x4',type:'syntax.clause',slots:[['form','atom','declarative'],['verb','str',"'s"],['auxiliary','str',"'ve"],['negation','str',"n't"],['modifier','str','gladly'],['subject','ref','x0']]},
    {id:'x2',type:'syntax.relation',slots:[['marker','str','to'],['from','ref','x1'],['to','ref','x3']]},
    {id:'x3',type:'syntax.nominal',slots:[['dependent','str','the'],['head','str','Trapdoor']]},
    {id:'v1',type:'vm.value',slots:[['text','str','lends'],['source','ref','x1']]},
    {id:'v2',type:'vm.value',slots:[['text','str','Trapdoor'],['source','ref','x3']]}]
  names.scan(rows)
  const text=names.coded(rows).map(row=>row.slots.filter(slot=>slot[1]==='str').map(slot=>slot[3]??slot[2]).join(' '))
  // Grammar stays: the slots auxiliary, negation and marker, and a piece cut off at an apostrophe.
  assert.deepEqual(text,['P1','U',"'s 've n't U",'to','the P2','U','P2'])
})
