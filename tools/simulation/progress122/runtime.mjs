// Same counts as features.py. Only an input prefix and its visible SOP links
// enter this channel. There is no access to words, next actions or the menu.
import {seed} from '../../../models/common/encoder.mjs'

export const version='progress122.visible.v1'
const [state,input,event,turn,label,node,clause,evidence,choose]=
  ['state','input','execution','channel.turn','vm.value','draw.node',
    'syntax.clause','vm.evidence','choose'].map(t=>seed('v'+t))
const field=(t,k,s)=>seed('r'+JSON.stringify([t,k,s,0]))
const status=new Set(['draw.outcome','draw.result'].map(t=>field(t,'status','atom')))
const form=field('syntax.clause','form','atom'),name=field('draw.node','label','str')
const text=field('vm.value','text','str'),fields=new Set([form,name,text,...status])
const [literal,type,origin,marker]=['rvalue','rtype','rsource','rcontrol'].map(seed)
const inc=(counts,k,n=1)=>{if(n)counts[k]=(counts[k]??0)+n}
const check=x=>{if(!x)throw Error('Invalid visible progress prefix')}
const kind=row=>row.field===form?'f'+row.value:String(row.type)

function symbol(pairs,edges,constants){
  if(pairs.length===1){
    check(pairs[0][0]===marker&&pairs[0][1]===choose)
    return null
  }
  check(pairs.length>=3&&pairs.length%2&&pairs[0][0]===type&&pairs[1][0]===origin)
  const r={type:pairs[0][1],origin:pairs[1][1],slots:[],edges:edges.map(([i,k])=>[i-constants,k])}
  for(let i=3;i<pairs.length;i+=2){
    const k=pairs[i][0]
    if(r.origin===input)r.slots.push(k)
    if((r.type===clause||r.type===label||r.type===node||r.origin===event)&&
       fields.has(k)&&pairs[i+1][0]===literal){
      check(r.field===undefined)
      r.field=k
      r.value=pairs[i+1][1]
    }
  }
  return r
}

function initial(rows){
  const total={},names=new Set(),addresses=new Map()
  let current
  for(const [i,r] of rows.entries()){
    if(r.origin===state){
      inc(total,'world/'+r.type)
      if(r.type===node&&r.field===name)names.add(r.value)
    }else{
      check(r.origin===input)
      if(r.type===turn)current=r
      if(r.type===label&&r.field===text)addresses.set(i,r.value)
    }
  }
  const members=current?.edges.map(([i])=>i)??[],graph=new Set(members)
  for(const [i,r] of rows.entries())if(r.origin===input&&!graph.has(i))inc(total,'context/'+r.type)
  let prior
  for(const i of members){
    const r=rows[i]
    check(r?.origin===input)
    const t=kind(r)
    inc(total,'kind/'+t)
    for(const k of r.slots)inc(total,'slot/'+k)
    for(const [j,k] of r.edges)if(graph.has(j))inc(total,'link/'+k+'/'+rows[j].type)
    if(r.type===clause){
      if(prior)inc(total,'adjacent/'+prior+'/'+t)
      prior=t
    }
  }
  if(members.length){
    inc(total,'first/'+kind(rows[members[0]]))
    inc(total,'final/'+kind(rows[members.at(-1)]))
  }
  const onBoard=new Set(),sources=new Map()
  for(const [i,value] of addresses){
    const found=new Set()
    for(const [j] of rows[i].edges){
      if(graph.has(j))found.add(j)
      else if(rows[j]?.type===evidence)for(const [k] of rows[j].edges)if(graph.has(k))found.add(k)
    }
    sources.set(i,found)
    inc(total,'mentions',found.size)
    if(found.size>1)inc(total,'shared')
    if(names.has(value)){
      onBoard.add(i)
      inc(total,'onBoardMentions',found.size)
    }
  }
  inc(total,'onBoard',onBoard.size)
  inc(total,'addresses',addresses.size)
  inc(total,'members',graph.size)
  return {total,onBoard,sources,values:new Set(addresses.values()),members:graph.size}
}

export function counts(inputRows,features,constants){
  check(inputRows.length===constants+features.length)
  const rows=features.map((f,i)=>symbol(f,inputRows[i+constants].edges,constants))
  const start=rows.indexOf(null)
  check(start>=0&&rows.at(-1)===null)
  const {total,onBoard,sources,values,members}=initial(rows.slice(0,start))
  const seen=new Set(),covered=new Set()
  let prior,recent={},usedBoard=0,head
  for(let i=start+1;i<rows.length;i++){
    const r=rows[i]
    if(!r){
      inc(total,'steps')
      if(head!==undefined)prior=head
      else recent={}
      head=undefined
      continue
    }
    check(r.origin===event)
    if(head===undefined){
      head=r.type
      recent={}
      inc(total,'head/'+head)
      inc(recent,'lastHead/'+head)
      if(prior!==undefined)inc(recent,'previousHead/'+prior)
    }
    inc(total,'event/'+r.type)
    inc(recent,'last/'+r.type)
    if(status.has(r.field)){
      const code=r.type+'/'+r.value
      inc(total,'status/'+code)
      inc(recent,'lastStatus/'+code)
    }
    if(r.type===node&&r.field===name&&values.has(r.value))inc(total,'publishedMatch')
    for(const [j] of r.edges){
      if(sources.has(j)){
        inc(total,'mentioned')
        inc(recent,'lastMentioned')
        if(seen.has(j))inc(total,'reused')
        else{
          seen.add(j)
          if(onBoard.has(j))usedBoard++
          for(const id of sources.get(j))covered.add(id)
        }
      }
      if(j>=0){
        check(j<rows.length)
        if(rows[j]?.type===node){
          const key=rows[j].origin===state?'existing':'published'
          inc(total,'reference/'+key)
          inc(recent,'lastReference/'+key)
        }
      }
    }
  }
  inc(total,'distinctUsed',seen.size)
  inc(total,'unused',sources.size-seen.size)
  inc(total,'unusedOnBoard',onBoard.size-usedBoard)
  inc(total,'usedOnBoard',usedBoard)
  inc(total,'covered',covered.size)
  inc(total,'uncovered',members-covered.size)
  return {...total,...recent}
}

export function progressLogits(doc,tensors,constants,operations,{mat}){
  const {features,width,hidden}=doc
  const shapes={'progress.0.weight':[hidden,width],'progress.0.bias':[hidden],
    'progress.2.weight':[operations,hidden],'progress.2.bias':[operations]}
  if(doc.version!==version||!Array.isArray(features)||!features.length||
     new Set(features).size!==features.length||hidden!==24||
     width!==8*Math.ceil(features.length/8)||width>2048||
     Object.entries(shapes).some(([k,s])=>tensors[k]?.shape.join(',')!==s.join(',')))
    throw Error('Incompatible progress channel')
  const index=new Map(features.map((key,i)=>[key,i]))
  return (inputRows,rep)=>{
    const x=new Float32Array(width)
    for(const [key,n] of Object.entries(counts(inputRows,rep.features,constants))){
      const j=index.get(key)
      if(j!==undefined)x[j]=Math.log1p(n)
    }
    return mat('progress.2',mat('progress.0',x).map(Math.tanh))
  }
}
