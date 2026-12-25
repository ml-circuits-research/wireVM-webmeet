// Whether a part of a message asks for a drawing, for the switch of drawing from the discussion.
import test from 'node:test'
import assert from 'node:assert/strict'
import {asksFor} from '../../wireVMTools/diagram/parameters/request.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

const w=(id,type,...slots)=>wire(id,'syntax.'+type,...slots.map(([k,v])=>String(v).startsWith('→')?ref(k,String(v).slice(1)):k==='form'?atom(k,v):str(k,v)))
function reading(...sentences){
  return sentences.map(rows=>{
    const order=rows.flatMap(row=>row.slots.filter(s=>s[1]==='str').flatMap(s=>String(s[2]).split(' ').map(v=>[v,row.id])))
    rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return rows
  })
}
const asks=(...rows)=>asksFor({},requestScope(reading(rows)))

test('an order, a question put to the one who draws, a clause of the speaker about a thing of the drawing and a typed arrow ask for a drawing',()=>{
  // "Add a node called Billing."
  assert.equal(asks(w('x0','clause',['form','imperative'],['verb','Add'],['complement','→x1']),w('x1','nominal',['dependent','a'],['head','node'])),true)
  // "Can you add a box named Depot?"
  assert.equal(asks(w('x0','clause',['form','interrogative'],['auxiliary','Can'],['verb','add'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['head','you']),w('x2','nominal',['dependent','a'],['head','box'])),true)
  // "I want a node called Stock." and "We need an arrow from Kiln to Glaze."
  assert.equal(asks(w('x0','clause',['form','declarative'],['verb','want'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['head','I']),w('x2','nominal',['dependent','a'],['head','node'])),true)
  assert.equal(asks(w('x0','clause',['form','declarative'],['verb','need'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['head','We']),w('x2','nominal',['dependent','an'],['head','arrow'])),true)
  // "Let Kiln go to Glaze.": the clause that hangs from the order comes after it.
  assert.equal(asks(w('x0','clause',['form','imperative'],['verb','Let'],['complement','→x1']),w('x1','nominal',['head','Kiln']),
    w('x3','clause',['form','nonfinite'],['verb','go'],['subject','→x1']),w('x2','relation',['from','→x0'],['to','→x3'])),true)
  // "Kiln -> Glaze"
  assert.equal(asks(w('x0','nominal',['head','Kiln -> Glaze'])),true)
})
test('a statement tells and does not ask',()=>{
  // "Orders go to Shipping."
  assert.equal(asks(w('x0','nominal',['head','Orders']),w('x1','clause',['form','declarative'],['verb','go'],['subject','→x0']),w('x2','relation',['marker','to'],['from','→x1'],['to','→x3']),w('x3','nominal',['head','Shipping'])),false)
  // "Tom reports to Anna."
  assert.equal(asks(w('x0','nominal',['head','Tom']),w('x1','clause',['form','declarative'],['verb','reports'],['subject','→x0']),w('x2','relation',['marker','to'],['from','→x1'],['to','→x3']),w('x3','nominal',['head','Anna'])),false)
  // "I walk the dog every morning.": the speaker, and no thing of the drawing.
  assert.equal(asks(w('x0','nominal',['head','I']),w('x1','clause',['form','declarative'],['verb','walk'],['subject','→x0'],['complement','→x2']),w('x2','nominal',['dependent','the'],['head','dog'])),false)
  // "Seeing somebody manage their first turn makes me glad.": a bare verb under an earlier clause is no order.
  assert.equal(asks(w('x1','clause',['form','nonfinite'],['verb','Seeing'],['complement','→x2']),w('x2','nominal',['head','somebody']),
    w('x3','clause',['form','imperative'],['verb','manage'],['complement','→x4']),w('x4','nominal',['dependent','their'],['dependent','first'],['head','turn']),
    w('x9','clause',['form','declarative'],['verb','makes'],['complement','→x10']),w('x10','nominal',['head','me']),w('x0','relation',['from','→x3'],['to','→x1'])),false)
  // "Is every node a rectangle?": a question about the drawing.
  assert.equal(asks(w('x0','clause',['form','interrogative'],['verb','Is'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['dependent','every'],['head','node']),w('x2','nominal',['dependent','a'],['head','rectangle'])),false)
})
