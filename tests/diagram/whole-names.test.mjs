// The two switched rules: whole names, and an arrow the text states. Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{arrow:true,name:'whole',pairs:true}}
// Words in one array form one nominal; '>' is an arrow symbol and '.' ends the sentence.
function read(...chunks){
  const sentences=[[]];let order=[],n=0
  const end=()=>{sentences.at(-1).sourceOrder=order;order=[]}
  for(const chunk of chunks){
    if(chunk==='.'){end();sentences.push([]);continue}
    const id='x'+n++,symbol=chunk==='>',atoms=symbol?['->']:[chunk].flat()
    sentences.at(-1).push(wire(id,'syntax.nominal',...atoms.map((v,j)=>str(j===atoms.length-1?'head':'dependent',v))))
    for(const value of atoms)order.push({value,first:order.length,last:order.length,wires:[id],symbol})
  }
  end()
  return requestScope(sentences)
}
const name=(ctx,hint,scene=initial([]))=>parameters(c,scene,'node',{name:hint},ctx).name
test('a name is completed from its other mentions and its nominal',()=>{
  assert.equal(name(read(['Crew','Tender'],'.',['Crew','Tender'],'.','Quay'),'Tender'),'Crew Tender')
  assert.equal(name(read(['mess','hall']),'hall'),'mess hall')
  assert.equal(name(read(['box','Orchard']),'box Orchard'),'Orchard')
  assert.equal(name(read(['Print','Shop']),'Print Shop'),'Print Shop')
})
test('a name does not take in the label of another node or the word for a node',()=>{
  // The reader gives one nominal to the old label and the new name of a rename.
  const scene=initial([['White Shell','red'],['Quay','red']])
  const renamed=parameters(c,scene,'rename',{target:'obj1',name:'Rain Rail'},read('call',['White','Shell','Rain','Rail'])).name
  assert.equal(renamed,'Rain Rail')
  // A piece of a label of the drawing is still completed to that label.
  assert.equal(name(read(['White','Shell']),'Shell',scene),'White Shell')
  assert.equal(name(read('add','a',['tallwing','node']),'tallwing'),'tallwing')
  // A nominal that also holds another label says nothing about this name, not even about its nearer words.
  const fed=initial([['Breakfast Nook 95','red']])
  assert.equal(name(read(['Breakfast','Nook','95','feeding','path'],'to','erwood'),'path to erwood',fed),'path to erwood')
})
test('an arrow moves one end to a stated pair and never leaves both selected ends',()=>{
  const scene=initial([['Ferry','red'],['Quarry','red'],['Choir','red'],['Pilot','red']])
  const ctx=()=>read('Ferry','>','Quarry','.','Pilot','>','Choir')
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj4',to:'obj1'},ctx()),{from:'obj4',to:'obj3'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},ctx()),{from:'obj1',to:'obj2'})
  const off={...c,parameterRules:{arrow:true,name:true}}
  assert.deepEqual(parameters(off,scene,'arrow',{from:'obj4',to:'obj1'},ctx()),{from:'obj4',to:'obj1'})
})

// A reading with a clause: the subject, the verb and a list of objects.
function clause(verb,subject,...objects){
  const rows=[wire('x0','syntax.nominal',str('head',subject)),
    wire('x1','syntax.clause',str('form','declarative'),str('verb',verb),ref('subject','x0'),ref('complement','x9')),
    ...objects.map((name,i)=>wire('o'+i,'syntax.nominal',str('head',name))),
    wire('x9','syntax.coordination',str('conjunction','and'),...objects.map((_,i)=>ref('conjunct','o'+i)))]
  const order=[[subject,'x0'],[verb,'x1'],...objects.flatMap((name,i)=>i===objects.length-1?[['and','x9'],[name,'o'+i]]:[[name,'o'+i]])]
  rows.sourceOrder=order.map(([value,id],i)=>({value,first:i,last:i,wires:[id],symbol:false}))
  return requestScope([rows])
}
test('one subject and a list of objects: an arrow between two objects is moved to the subject',()=>{
  const scene=initial([['Table','red'],['Estimates','red'],['Series','red'],['Chair','red']])
  const ctx=verb=>clause(verb,'Table','Estimates','Series','Chair')
  // The policy chains the list. The text states an arrow from the subject to each object.
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},ctx('invites')),{from:'obj1',to:'obj2'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},ctx('invites')),{from:'obj1',to:'obj3'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj3',to:'obj4'},ctx('invites')),{from:'obj1',to:'obj4'})
  // A verb that the book reads the other way keeps its direction.
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},ctx('requires')),{from:'obj2',to:'obj1'})
  // One object only: nothing is stated about a list and the hint stays.
  const one=clause('invites','Table','Estimates')
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj3',to:'obj2'},one),{from:'obj3',to:'obj2'})
})
