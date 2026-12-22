// Mechanical checks on the design. No world generation or model inference.
import assert from 'node:assert/strict'
import test from 'node:test'
import {boards,columns,coverage,focused,frames,labelKinds,modes,schedule,universe} from './enumerate.mjs'

test('the crossed design retains every combination and marks impossible witnesses',()=>{
  const all=universe()
  const unary=4+2+labelKinds.length
  const occupied=boards.length-1
  const nFrames=Object.keys(frames).length
  const allArrows=modes.length**2
  const allUnary=unary*modes.length
  const allNodes=labelKinds.length
  assert.equal(all.length,(allUnary+allArrows+allNodes)*boards.length*nFrames)
  const arrows=allArrows-modes.filter(focused).length**2
  const available=all.filter(c=>!c.unavailable.length)
  assert.equal(available.length,((allUnary+arrows+allNodes)*occupied+allNodes)*nFrames)
  for(const c of all){
    assert.equal(c.id,columns.map(k=>c[k]).join('/'))
    assert.equal(c.unavailable.length===0,
      (c.board!=='empty'||c.action==='node')&&!(focused(c.subject)&&focused(c.destination)))
  }
})

test('different seeds shuffle the design without conditioning its universe',()=>{
  const a=schedule({seed:'A'}),b=schedule({seed:'B'})
  assert.deepEqual(a.universeRows,b.universeRows)
  assert.notDeepEqual(a.selection.map(r=>r.cell.id),b.selection.map(r=>r.cell.id))
  assert.deepEqual(a,schedule({seed:'A'}))
  assert.equal(a.pairs%50,0)
  assert(a.pairs>=a.eligible&&a.pairs<a.eligible+50)
  const base=a.selection.slice(0,a.eligible)
  assert.equal(new Set(base.map(r=>r.cell.id)).size,a.eligible)
  assert(a.selection.every(r=>r.split==='train'&&!r.cell.unavailable.length))
})

test('complete cycles keep the same IDs and add fresh pairs without resending',()=>{
  const first=schedule(),next=schedule({cycles:2})
  assert.deepEqual(first.selection,next.selection.slice(0,first.pairs))
  assert.equal(next.selection.filter(r=>r.round===1).length,first.eligible)
  assert.equal(new Set(next.selection.map(r=>r.pair)).size,next.pairs)
  assert.throws(()=>schedule({pairs:'101'}))
  assert.throws(()=>schedule({pairs:'50',cycles:2}))
})

test('partial selection leaves every unsampled and failed cell visible',()=>{
  const design=schedule({pairs:'50'})
  const selected=design.selection.map(item=>({cell:item.cell.id}))
  const [failed,...accepted]=selected
  const [header,...lines]=coverage(design,accepted,[failed]).trimEnd().split('\n')
  const fields=header.split('\t')
  const rows=lines.map(line=>Object.fromEntries(line.split('\t').map((s,i)=>[fields[i],s])))
  assert.equal(rows.length,design.universeRows.length)
  assert.equal(rows.filter(r=>Number(r.missingPairs)).length,design.eligible-accepted.length)
  assert.equal(rows.find(r=>r.cell===failed.cell).failedAttempts,'1')
  assert(rows.every(r=>r.authoredPairs==='unmeasured'&&r.policyResults==='unmeasured'))
})
