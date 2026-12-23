// Numeric source geometry and public execution facts shared by both backends.
// No lexical data, forecasts, labels from a teacher or rules for selecting tools.
import {seed} from '../../../models/common/encoder.mjs'

export const version='directed-occurrences.v1'
export const sizes={geometry:40,neighbors:8,bins:8192,history:16}
const val=name=>seed('v'+name)
const role=(type,k,t='ref')=>seed('r'+JSON.stringify([type,k,t,0]))
const node=val('draw.node'),value=val('vm.value'),view=val('draw.view'),outcome=val('draw.outcome')
const tags=new Map([[node,role('draw.node','label','str')],[view,role('draw.view','label','str')],
  [value,role('vm.value','text','str')],[outcome,role('draw.outcome','status','atom')]])
const from=role('draw.view','from'),to=role('draw.view','to'),object=role('draw.view','object')
const foundObject=role('draw.outcome','object'),query=role('tool.draw-find','query')
const literal=seed('rvalue'),state=val('state'),event=val('execution'),input=val('input')
const bits=n=>[0,1,2,3,4].map(i=>(n>>i)&1)
const count=(map,x)=>map.get(x)??0
const log=Math.log1p
const check=ok=>{if(!ok)throw Error('Invalid SOP occurrence stream')}
const target=(links,key)=>links.find(t=>t[1]===key)?.[0]
const increment=(map,x)=>map.set(x,count(map,x)+1)

// Each repeated, overlapping or alternative span survives. Never choose a
// mention here. Address ordinals and byte offsets are bookkeeping only.
export function mentions(order){
  const {tokens,flags,length,spans}=order
  check(tokens.length===length&&flags.length===length)
  const rows=[],left=new Map(),right=new Map()
  const cover=new Int32Array(length+1)
  const labels=new Map()
  for(const [id,locations] of spans){
    check(Number.isInteger(id)&&!labels.has(id)&&locations.length)
    const index=labels.size
    labels.set(id,index)
    for(let i=0;i<locations.length;i++){
      const [a,b]=locations[i]
      check(a>=0&&a<b&&b<=length)
      rows.push({index,a,b,i,n:locations.length})
      increment(left,a)
      increment(right,b)
      cover[a]++;cover[b]--
    }
  }
  for(let i=1;i<length;i++)cover[i]+=cover[i-1]
  for(const r of rows){
    const {a,b,i,n}=r
    r.x=[a/length,b/length,log(length),log(a),log(length-b),log(b-a),(b-a)/length,
      log(n),log(i),log(n-i-1),Number(i===0),Number(i+1===n),Number(b===a+1),
      log(count(left,a)),log(count(right,b)),log(cover[a]),log(cover[b-1]),
      log(rows.length),log(spans.length),log(left.size),
      ...bits(flags[a-1]),...bits(flags[a]),...bits(flags[b-1]),...bits(flags[b])]
    r.words=[a-3,a-2,a-1,a,b-1,b,b+1,b+2].map(t=>t<0||t>=length?0:1+tokens[t]%sizes.bins)
    check(r.x.length===sizes.geometry&&r.words.length===sizes.neighbors)
  }
  return {rows,labels}
}

// A block consists of the actually published wires of one operation. The
// same representation is built from linked numeric packs and the browser.
// Row fields are [physical address, wire type, role edges, literal tag].
export function context(labels,initial){
  const values=new Map(),byValue=new Map(),objects=new Map(),published=new Set()
  const seen=new Map(),used=new Map(),lastUse=new Map(),firstUse=new Map()
  const earlier=[],links=[],queried=new Map()
  function setName(id,v){
    if(v)objects.set(id,v)
  }
  for(const [id,type,,tag] of initial){
    if(type===value&&labels.has(id)){
      check(tag&&!values.has(id))
      values.set(id,tag)
      if(!byValue.has(tag))byValue.set(tag,[])
      byValue.get(tag).push(labels.get(id))
    }
    if(type===node)setName(id,tag)
  }
  check(values.size===labels.size)
  for(const [,type,refs,v] of initial){
    if(type===view&&v&&objects.has(target(refs,object)))setName(target(refs,object),v)
  }
  const base=new Set([...objects.values()].flatMap(v=>byValue.get(v)??[]))
  const pointers=id=>labels.has(id)?[labels.get(id)]:[
    ...new Set([...(byValue.get(objects.get(id))??[]),...(queried.get(id)??[])])]
  let step=0,last=[],previous=[]
  function advance(rows){
    const args=rows[0]?.[2]??[]
    const asked=target(args,query)
    step++
    previous=last
    last=[...new Set(args.flatMap(([address])=>pointers(address)))]
    for(const id of last){
      increment(used,id)
      if(!firstUse.has(id))firstUse.set(id,step)
      lastUse.set(id,step)
    }
    for(const [id,type,,tag] of rows){
      if(type===node){
        setName(id,tag)
        published.add(id)
      }
    }
    for(const [,type,refs,v] of rows){
      if(type===outcome&&v&&Number(v.split(':')[0])===val('found')&&labels.has(asked)){
        const id=target(refs,foundObject)
        if(objects.has(id)){
          if(!queried.has(id))queried.set(id,new Set())
          queried.get(id).add(labels.get(asked))
          increment(seen,labels.get(asked))
        }
      }
      if(type!==view)continue
      const item=target(refs,object)
      if(objects.has(item)&&v)setName(item,v)
      const a=target(refs,from),b=target(refs,to)
      if(a===undefined||b===undefined)continue
      // Only count evidence published by the transaction. A mere proposal,
      // a pending question, and an edge in the initial state are different.
      const starts=pointers(a),ends=pointers(b)
      for(const start of starts)for(const end of ends)links.push([start,end])
    }
    earlier.push(...last)
  }
  function snapshot(){
    const aliases=[],introduced=new Set(),known=new Set()
    for(const id of objects.keys()){
      for(const address of pointers(id)){
        aliases.push([id,address])
        known.add(address)
        if(published.has(id))introduced.add(address)
      }
    }
    const starts=new Map(),ends=new Map()
    for(const [s,t] of links){increment(starts,s);increment(ends,t)}
    const history=[]
    for(const i of labels.values()){
      const s=count(starts,i),t=count(ends,i),u=count(used,i)
      const h=[Number(base.has(i)),Number(known.has(i)),Number(introduced.has(i)),count(seen,i),
        u,Number(last.includes(i)),Number(previous.includes(i)),count(firstUse,i),count(lastUse,i),
        lastUse.has(i)?step-lastUse.get(i):0,s,t,step,links.length,earlier.length,introduced.size]
      check(h.length===sizes.history)
      history.push(h)
    }
    return {aliases,links:links.map(a=>a.slice()),history}
  }
  return {advance,snapshot}
}

export function visible(inputRows,rep,constants){
  const initial=[],blocks=[]
  let block=null
  const rows=rep.features
  check(inputRows.length===rows.length+constants&&rows.at(-1)?.length===1)
  for(let k=0;k<rows.length;k++){
    const f=rows[k]
    if(f.length===1){
      if(block)blocks.push(block)
      block=[]
      continue
    }
    const t=f[0][1],origin=f[1][1],address=k+constants
    check(block?origin===event:origin===state||origin===input)
    if(!tags.has(t)&&(!block||block.length))continue
    let v=null
    for(let j=3;j<f.length;j+=2){
      if(f[j][0]===tags.get(t)&&f[j+1][0]===literal){
        v=f[j+1][1]+':'+f[j+1][2]
        break
      }
    }
    ;(block??initial).push([address,t,inputRows[address].edges,v])
  }
  return {initial,blocks}
}
