// An arrow that is already on the drawing is not drawn a second time: the call is refused. Executor contract only: the calls in this
// file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
// The executor takes the settings of the host when it is made.
// One rule of the tools is on, so the tools are handed the words of the request.
runtime.host.parameterRules={delete:true}
runtime.host.reuseArrows=false
const plain=await policy(runtime,'frozen')
runtime.host.reuseArrows=true
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
const reading=[['Kiln','Crating','Broker'].map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))]
const arrow=(from,to)=>({type:'tool.draw-arrow',args:{from,to}})
function board(){
  const empty=initial([['Kiln','red'],['Crating','red'],['Broker','red']])
  const id=label=>nodes(empty).find(o=>o.label===label).id
  const [scene]=add(empty,'edge','',{start:id('Kiln'),end:id('Crating')})
  return {state:start(scene),id}
}
const edges=s=>s.scene.objects.filter(o=>o.kind==='edge').map(o=>o.start+'>'+o.end)
async function run(state,steps,executor=active,said=reading){
  let k=0
  const tx=request(executor,state,said)
  return tx.predict({begin:()=>()=>steps[k++]??null})
}
test('an arrow asked for where one already runs the same way is refused, and the reply says that it is there',async()=>{
  const {state,id}=board()
  const r=await run(state,[arrow(id('Kiln'),id('Crating'))])
  assert.match(r.error,/An arrow from “Kiln” to “Crating” is already on the drawing\./)
  assert.deepEqual(edges(r.session??state),edges(state))
  assert.equal(r.receipts[0].resolution.decision,'refuse')
  // An edit that follows it in the same message is kept.
  const two=await run(state,[arrow(id('Kiln'),id('Crating')),arrow(id('Crating'),id('Broker'))])
  assert.deepEqual(edges(two.session),[...edges(state),id('Crating')+'>'+id('Broker')])
})
test('the other direction and another pair of nodes are new arrows; without the setting a second one is drawn',async()=>{
  const {state,id}=board()
  assert.equal(edges((await run(state,[arrow(id('Crating'),id('Kiln'))])).session).length,2)
  assert.equal(edges((await run(state,[arrow(id('Crating'),id('Broker')),arrow(id('Kiln'),id('Crating'))])).session).length,2)
  assert.equal(edges((await run(state,[arrow(id('Kiln'),id('Crating'))],plain)).session).length,2)
})
test('a request for one more arrow gets it: a word of repetition in the nominal of the arrow',async()=>{
  const {state,id}=board()
  // "Add a second arrow from Kiln to Crating": the reader gives one nominal to "a second arrow".
  const words=[['Add','c'],['a','a'],['second','a'],['arrow','a'],['from','r'],['Kiln','k'],['to','q'],['Crating','b']]
  const asked=word=>{
    const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb','Add'),ref('complement','a')),
      wire('a','syntax.nominal',str('dependent','a'),str('dependent',word),str('head','arrow')),
      wire('r','syntax.relation',str('marker','from'),ref('from','a'),ref('to','k')),wire('k','syntax.nominal',str('head','Kiln')),
      wire('q','syntax.relation',str('marker','to'),ref('from','a'),ref('to','b')),wire('b','syntax.nominal',str('head','Crating'))]
    rows.sourceOrder=words.map(([value,k],i)=>({value:value==='second'?word:value,first:i,last:i,wires:[k]}))
    return [rows]
  }
  assert.equal(edges((await run(state,[arrow(id('Kiln'),id('Crating'))],active,asked('second'))).session).length,2)
  assert.equal(edges((await run(state,[arrow(id('Kiln'),id('Crating'))],active,asked('another'))).session).length,2)
  // A word that repeats nothing leaves the arrow as it is.
  assert.equal(edges((await run(state,[arrow(id('Kiln'),id('Crating'))],active,asked('dashed'))).session).length,1)
})
test('the drawing is cleared only where the message has a word of clearing',()=>{
  const rules={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{clear:true}}
  const {state}=board()
  const said=(...words)=>{
    const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb',words[0]),ref('complement','n')),wire('n','syntax.nominal',...words.slice(1).map((v,j,all)=>str(j===all.length-1?'head':'dependent',v)))]
    rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:[i?'n':'c']}))
    return requestScope([rows])
  }
  // "Arrange everything in a ring", and the policy calls the tool that clears.
  assert.throws(()=>parameters(rules,state.scene,'clear',{},said('Arrange','everything','ring')),/does not ask to clear the drawing/)
  // "Clear the whole canvas".
  assert.deepEqual(parameters(rules,state.scene,'clear',{},said('Clear','the','whole','canvas')),{})
  // "Everything off the board" is refused since 26 December: "everything red off the board" holds the same words and
  // would clear the rest too. Nothing is removed, and the visitor is told so.
  assert.throws(()=>parameters(rules,state.scene,'clear',{},said('Take','everything','off','board')),/does not ask to clear the drawing/)
  // Without the rule the tool does as it is told.
  assert.deepEqual(parameters({...rules,parameterRules:{name:true}},state.scene,'clear',{},said('Arrange','everything','ring')),{})
})
test('a node that already has the colour asked for is no failure, and the edits after it are made',async()=>{
  const {state,id}=board(),said=[['Kiln','red','Broker','blue'].map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))]
  const red={type:'tool.draw-set',args:{target:id('Kiln'),property:'p.colour',value:'literal.red'}},blue={type:'tool.draw-set',args:{target:id('Broker'),property:'p.colour',value:'literal.blue'}}
  const r=await run(state,[red,blue],active,said)
  assert.equal(r.error,undefined)
  assert.deepEqual(r.receipts.map(c=>c.status),['changed','changed'])
  assert.match(JSON.stringify(r.receipts[0]),/“Kiln” already has that colour\./)
  const colour=k=>nodes(r.session.scene).find(o=>o.id===id(k)).colour
  assert.deepEqual([colour('Kiln'),colour('Broker')],['red','blue'])
})
