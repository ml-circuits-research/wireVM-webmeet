// Words side by side offered as one value (wireVMTools/common/adjacent.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {adjacentValues} from '../../wireVMTools/common/adjacent.mjs'

// "|" before a word: a cut or a sign stands before it. "_" joins the words of one piece.
// "+" before a word: the reading has it as a marker.
const said=text=>{
  const parts=text.split(' ').map((v,i)=>({value:v.replace(/^[|+]/,'').replaceAll('_',' '),wires:['x'+i],...v[0]==='|'?{boundary:true}:{}}))
  return [Object.assign(parts.map((p,i)=>({id:'x'+i,type:'syntax.nominal',slots:[[text.split(' ')[i][0]==='+'?'marker':'head','str',p.value]]})),{sourceOrder:parts})]
}
const offered=(text,known=[],longest)=>[...adjacentValues(said(text),known,longest).keys()]

test('two content words side by side are one value more, words of grammar are not in one',()=>{
  assert.deepEqual(offered('add paint shed +and the pump house'),['add paint','paint shed','pump house'])
  assert.deepEqual([...adjacentValues(said('the pump house'),[]).get('pump house')],['u0.x1','u0.x2'])
})
test('a value that is there already is not offered again, and a cut parts a run',()=>{
  assert.deepEqual(offered('paint shed',['Paint shed']),[])
  assert.deepEqual(offered('kiln |glaze'),[])
})
test('a number or a capital letter may close a run and never opens one',()=>{
  assert.deepEqual(offered('Server Two'),['Server Two'])
  assert.deepEqual(offered('Store A'),['Store A'])
  assert.deepEqual(offered('two servers'),[])
})
test('a piece between two signs is offered whole, small words among them',()=>{
  assert.deepEqual(offered('Speakers |==> |dialect_atlas |==> |letter_of_the_day'),['dialect atlas','letter of the day'])
})
