// The drawing is cleared only where the message holds a word of clearing, in any of its forms. Mechanics only.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {parameters,requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'

const c={ink:{},cat:{style:{}},book:{shape:{},scale:{}},parameterRules:{clear:true}}
const scene=initial([['Kiln','red'],['Crating','red']])
// One sentence: a verb and what it governs.
function clear(verb,...words){
  const rows=[wire('c','syntax.clause',str('verb',verb),ref('complement','a')),
    wire('a','syntax.nominal',...words.map((v,i)=>str(i===words.length-1?'head':'dependent',v)))]
  rows.sourceOrder=[[verb,'c'],...words.map(v=>[v,'a'])].map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  return parameters(c,scene,'clear',{source:'user'},{...requestScope([rows]),notes:[]})
}

test('a form of a clearing word is enough: clear, wiped, clearing, emptied',()=>{
  for(const verb of ['Clear','wiped','Clearing','emptied','erasing'])assert.deepEqual(clear(verb,'the','page'),{source:'user'},verb)
})
test('a message without such a word is refused, and says so',()=>{
  assert.throws(()=>clear('Tidy','the','page'),/does not ask to clear the drawing/)
  assert.throws(()=>clear('Clearly','the','page'),/does not ask to clear the drawing/)
})
test('a word that only goes with a removal is no word of clearing: "take the red one off the board"',()=>{
  // Review of 26 December, 03:45: a request to remove one node, said with "off", cleared the drawing.
  assert.throws(()=>clear('Take','the','red','one','off','the','board'),/does not ask to clear the drawing/)
  assert.throws(()=>clear('Replace','the','red','one'),/does not ask to clear the drawing/)
})

test('a clearing leaves no node out, so it is refused where the message does',()=>{
  const rows=[wire('r','syntax.relation',str('marker','Apart from'),ref('from','c'),ref('to','n')),wire('n','syntax.nominal',str('head','Kiln')),
    wire('c','syntax.clause',str('form','imperative'),str('verb','wipe'),ref('complement','a')),wire('a','syntax.nominal',str('dependent','the'),str('head','lot'))]
  rows.sourceOrder=[['Apart from','r'],['Kiln','n'],['wipe','c'],['the','a'],['lot','a']].map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  assert.throws(()=>parameters(c,scene,'clear',{source:'user'},{...requestScope([rows]),notes:[]}),/leaves “Kiln” out, so I did not clear the drawing/)
})
