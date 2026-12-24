// The sentence that the page writes for a node dragged with the mouse or a finger. Mechanics of the page's
// function only: no policy decision is exercised.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {intent} from '../../wireVMTools/diagram/intent.mjs'

// Two boxes of 156 by 86 in a row, 320 apart, as the editor places them.
const board={objects:[
  {id:'obj1',kind:'node',label:'Kiln',x:0,y:0,extent:[156,86,17]},
  {id:'obj2',kind:'node',label:'Crating',x:320,y:0,extent:[156,86,17]}]}
const drag=(x,y)=>intent(board,{kind:'properties',target:'obj1',fields:{x,y}})
test('a drag is two moves, sideways first',()=>{
  assert.equal(drag(120,60),'Move Kiln 120 pixels to the right. Move Kiln 60 pixels down.')
  assert.equal(drag(-40,0),'Move Kiln 40 pixels to the left.')
})
test('where going sideways first would put the node on another, the move up or down is written first',()=>{
  // Dragged past Crating to a free place below and beyond it: sideways alone would stand on Crating.
  assert.equal(drag(330,200),'Move Kiln 200 pixels down. Move Kiln 330 pixels to the right.')
  // With a third node below Kiln both ways meet a node: the usual order, and the editor refuses with its reason.
  const crowded={objects:[...board.objects,{id:'obj3',kind:'node',label:'Glaze',x:0,y:200,extent:[156,86,17]}]}
  assert.equal(intent(crowded,{kind:'properties',target:'obj1',fields:{x:330,y:200}}),
    'Move Kiln 330 pixels to the right. Move Kiln 200 pixels down.')
})
