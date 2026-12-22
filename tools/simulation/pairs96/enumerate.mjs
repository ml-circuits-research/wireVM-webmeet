// Training design only. This module has no dependency on evaluation prompts.
import assert from 'node:assert/strict'
import {digest,rng,shuffled} from '../backward31/core.mjs'

export const modes=['name','colour','shape','size','left','right','selection','pronoun']
export const focused=mode=>mode==='selection'||mode==='pronoun'
export const boards=['empty','plain','crowded','linked']
export const frames={
  concise:'concise direct instruction',
  question:'polite request phrased as a question',
  outcome:'describe the desired result',
  context:'a real reason before the request',
  and:'leading and, one additional change',
  then:'leading then, one next step',
  also:'leading also, one more request',
  ellipsis:'short editing fragment, implied main verb, keep the change clear'
}
export const labelKinds=['single','multiple','hyphen','code']
const values={
  colour:['outline'],background:['fill'],shape:['primitive'],size:['named'],
  scale:['grow','shrink'],rename:labelKinds,node:labelKinds,arrow:['directed']
}
export const columns=['action','valueKind','subject','destination','board','frame']

export function universe(){
  const cells=[]
  for(const [action,kinds] of Object.entries(values))for(const valueKind of kinds)
    for(const subject of action==='node'?['-']:modes)
      for(const destination of action==='arrow'?modes:['-'])
        for(const board of boards)for(const frame of Object.keys(frames)){
          // The same editor selection cannot denote two distinct endpoints.
          // This is a constraint on these single-goal witnesses, not a claim
          // about the reachability of a longer program or another tool.
          const unavailable=[]
          if(board==='empty'&&action!=='node')unavailable.push('no existing node')
          if(focused(subject)&&focused(destination))unavailable.push('only one selected object')
          const cell={action,valueKind,subject,destination,board,frame}
          cells.push({...cell,id:columns.map(k=>cell[k]).join('/'),unavailable})
        }
  assert.equal(new Set(cells.map(c=>c.id)).size,cells.length)
  return cells
}

export function schedule({pairs='auto',seed='96',cycles=1}={}){
  const universeRows=universe()
  const eligible=universeRows.filter(c=>!c.unavailable.length)
  const requested=pairs==='auto'?Math.ceil(eligible.length*cycles/50)*50:Number(pairs)
  assert(Number.isSafeInteger(cycles)&&cycles>0)
  assert(pairs==='auto'||cycles===1,'Use either a number of pairs or a number of complete cycles')
  assert(Number.isSafeInteger(requested)&&requested>0&&requested%50===0,'One writer packet is 50 pairs')
  const selection=[]
  for(let round=0;selection.length<requested;round++){
    const order=shuffled(eligible,rng(['pairs96/selection',seed,round]))
    for(const cell of order.slice(0,requested-selection.length)){
      const pair='pairs96-'+digest([seed,cell.id,round]).slice(0,20)
      selection.push({pair,cell,round,split:'train'})
    }
  }
  assert.equal(new Set(selection.map(item=>item.pair)).size,requested)
  return {universeRows,selection,eligible:eligible.length,pairs:requested,seed,cycles}
}

export function coverage(design,accepted,failed){
  const selected=new Map(),verified=new Map(),attempts=new Map()
  const add=(map,id)=>map.set(id,(map.get(id)??0)+1)
  for(const {cell} of design.selection)add(selected,cell.id)
  for(const row of accepted)add(verified,row.cell)
  for(const row of failed)add(attempts,row.cell)
  const lines=[['cell',...columns,'notApplicable','requested','verifiedEdit','verifiedRemark',
    'missingPairs','failedAttempts','authoredPairs','policyResults']]
  for(const c of design.universeRows){
    const n=selected.get(c.id)??0,ok=verified.get(c.id)??0
    const missing=c.unavailable.length?0:Math.max(design.cycles,n)-ok
    assert(ok<=n)
    lines.push([c.id,...columns.map(k=>c[k]),c.unavailable.join(', '),n,ok,ok,missing,
      attempts.get(c.id)??0,'unmeasured','unmeasured'])
  }
  return lines.map(row=>row.join('\t')+'\n').join('')
}
