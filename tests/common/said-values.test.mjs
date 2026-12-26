// A text to be written that is no nominal is offered whole. Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
import {saidValues} from '../../wireVMTools/common/said-values.mjs'
// Words with a role: "Put/verb if/marker signed on/marker the arrow".
function said(text){
  const rows=[],order=[]
  for(const [i,piece] of text.split(' ').entries()){
    const [value,role='head']=piece.split('/')
    if(!/[\p{L}\p{N}]/u.test(value)){order.push({value,first:i,last:i,wires:[],symbol:true});continue}
    rows.push(wire('x'+i,role==='head'?'syntax.nominal':role==='verb'?'syntax.clause':'syntax.relation',str(role,value)));order.push({value,first:i,last:i,wires:['x'+i]})
  }
  rows.sourceOrder=order
  return [rows]
}
const offered=(text,known=[])=>[...saidValues(said(text),known).keys()]
test('a run after a verb, "with", "as" or a colon that ends at a sign or before a joining word',()=>{
  assert.ok(offered('Put/verb if/marker signed on/marker the arrow').includes('if signed'))
  assert.ok(offered('the arrow should say/verb at/marker least once .').includes('at least once'))
  assert.ok(offered('Label/verb the edge as/marker only on/marker weekdays').includes('only on weekdays'))
  assert.ok(offered('Write/verb this : first we measure').includes('first we measure'))
})
test('a nominal with what the verb makes of it is no text to write',()=>{
  assert.deepEqual(offered('Make/verb Kiln red/modifier .'),[])
  assert.deepEqual(offered('Make/verb red ones smaller/modifier .'),[])
  assert.ok(offered('say/verb prices rise/verb .').includes('prices rise'))
})
test('what the reading offers already, a single word and a long run are left out',()=>{
  assert.deepEqual(offered('Write/verb late .'),[])
  assert.deepEqual(offered('say/verb once more .',['once more']),[])
  assert.ok(offered('say/verb one two three four five six seven .').every(v=>v.split(' ').length<=5))
})
