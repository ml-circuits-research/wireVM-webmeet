// An optional part of wireVSS. Only the selected policy reads these extra
// address features. It never changes type masks, bindings or call counts.
import {seed} from '../../../models/common/encoder.mjs'
import {literalSpans,tokenCoordinates} from '../spans132/literals.mjs'
import {geometry,bins,contexts,version,width as features} from './geometry.mjs'

const [state,input,event,label,node,choose]=
  ['state','input','execution','vm.value','draw.node','choose'].map(k=>seed('v'+k))
const field=(type,key)=>seed('r'+JSON.stringify([type,key,'str',0]))
const text=field('vm.value','text'),name=field('draw.node','label')
const literal=seed('rvalue')
function check(x){if(!x)throw Error('Invalid position133 input')}
function value(pairs,slot){
  for(let i=3;i<pairs.length;i+=2){
    if(pairs[i][0]===slot&&pairs[i+1][0]===literal)return pairs[i+1][1]
  }
}

// The reading is the current projected SOP part. Its positions are needed
// only once. Never index the transcript or attach intervals to public values.
export function coordinates(reading,rep,constants){
  const order=tokenCoordinates(reading)
  const ids=new Map()
  for(let i=rep.worldCount;i<rep.features.length;i++){
    const pairs=rep.features[i]
    if(pairs.length>1&&pairs[0][1]===label&&pairs[1][1]===input){
      const j=constants+i
      ids.set(rep.handles[j],j)
    }
  }
  const {length,spans}=literalSpans(reading,new Set(ids.keys()))
  check(length===order.length)
  order.spans=[...spans].map(([id,obs])=>[ids.get(id),obs]).sort((a,b)=>a[0]-b[0])
  return order
}

export function observed(inputRows,rep,constants){
  const {features:rows,order133:order}=rep
  check(!!order&&inputRows.length===constants+rows.length)
  const begin=rows.findIndex(r=>r.length===1)
  check(begin>=0&&rows.at(-1).length===1)
  const addresses=new Map(),board=[]
  for(let i=0;i<begin;i++){
    const r=rows[i]
    if(r[0][1]===label&&r[1][1]===input){
      const v=value(r,text)
      check(v!==undefined)
      if(!addresses.has(v))addresses.set(v,[])
      addresses.get(v).push(constants+i)
    }
  }
  for(let i=0;i<begin;i++){
    const r=rows[i]
    if(r[0][1]===node&&r[1][1]===state)board.push(...addresses.get(value(r,name))??[])
  }
  const available=new Set(order.spans.map(([id])=>id))
  const table=geometry(order,board)
  let first=true,refs=[],labels=[]
  for(let i=begin+1;i<rows.length;i++){
    const r=rows[i]
    if(r.length===1){
      check(r[0][1]===choose)
      table.record({refs,labels})
      refs=[]
      labels=[]
      first=true
      continue
    }
    check(r[1][1]===event)
    if(first){
      for(const [j] of inputRows[i+constants].edges)if(available.has(j))refs.push(j)
      first=false
    }
    if(r[0][1]===node)labels.push(...addresses.get(value(r,name))??[])
  }
  return table.snapshot()
}

export function keyProjection(doc,tensors,constants,{width,mat,row}){
  const {hidden,embedding}=doc
  check(doc.version===version&&doc.features===features&&doc.contexts===contexts&&
    doc.bins===bins&&embedding===8&&hidden===48)
  const shapes={'position.embed.weight':[bins+1,embedding],
    'position.input.weight':[hidden,features+contexts*embedding],
    'position.input.bias':[hidden],'position.query.weight':[hidden,width]}
  for(const [k,d] of Object.entries(shapes))check(tensors[k]?.shape.join(',')===d.join(','))
  const scale=Math.sqrt(width/hidden)
  return (inputRows,rep)=>{
    const hiddenKeys=observed(inputRows,rep,constants).map(({id,x,tokens})=>{
      const inputs=new Float32Array(features+contexts*embedding)
      inputs.set(x)
      tokens.forEach((key,i)=>inputs.set(row('position.embed',key),features+i*embedding))
      return [id,mat('position.input',inputs).map(Math.tanh)]
    })
    return query=>{
      const scores=new Float64Array(inputRows.length)
      const q=mat('position.query',query)
      for(const [id,h] of hiddenKeys){
        let z=0
        for(let j=0;j<hidden;j++)z+=q[j]*h[j]
        scores[id]=z*scale
      }
      return scores
    }
  }
}
