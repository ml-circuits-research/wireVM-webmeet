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
test('an arrow moves one end to a stated pair and never leaves both selected ends',()=>{
  const scene=initial([['Ferry','red'],['Quarry','red'],['Choir','red'],['Pilot','red']])
  const ctx=()=>read('Ferry','>','Quarry','.','Pilot','>','Choir')
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj4',to:'obj1'},ctx()),{from:'obj4',to:'obj3'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},ctx()),{from:'obj1',to:'obj2'})
  const off={...c,parameterRules:{arrow:true,name:true}}
  assert.deepEqual(parameters(off,scene,'arrow',{from:'obj4',to:'obj1'},ctx()),{from:'obj4',to:'obj1'})
})
