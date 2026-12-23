// Portable inference for the directed relation learned inside wireVSS.
// The operation and pointer heads are both residuals on the same policy.
// Neither the training-only relation labels nor a graph solver are used.
import {dot} from '../../../models/common/tensors.mjs'
import {mentions,context,visible,version} from './features.mjs'
export {coordinates} from '../position133/runtime.mjs'

const root24=Math.sqrt(24),root8=Math.sqrt(8)
const tanh=Math.tanh,log=Math.log1p
const sigmoid=x=>1/(1+Math.exp(-x))
const check=ok=>{if(!ok)throw Error('Invalid directed wireVSS metadata')}
const sumLog=(a,b)=>a===-Infinity?b:Math.max(a,b)+log(Math.exp(-Math.abs(a-b)))
const shapes=(width,actions)=>({
  words:[8193,12],input:[48,136],endpoints:[50,48],distance:[65,8],published:[2,8],
  bias:[1,8],unit:[64,80],pool:[64,144],operation:[actions,64],query:[64,width],previous:[8,width]
})

export function gap(a,b){
  const d=b.a>=a.b?b.a-a.b:a.a>=b.b?a.a-b.b:-1
  return d<0?0:1+Math.floor(Math.log2(1+d))+(a.a>=b.b?32:0)
}

function extract(order,mat,row,bias){
  const {rows,labels}=mentions(order)
  const n=labels.size
  const hidden=Array.from({length:n},()=>new Float64Array(48))
  const ends=rows.map(({words,x,index,n:repeats})=>{
    const input=new Float32Array(136)
    input.set(x)
    for(let i=0;i<8;i++)input.set(row('directions.words',words[i]),40+i*12)
    const h=mat('directions.input',input).map(tanh)
    for(let i=0;i<48;i++)hidden[index][i]+=h[i]/repeats
    return mat('directions.endpoints',h)
  })
  // Fold each mention pair into the ordered address pair after scoring.
  // Do not materialize a separate square table of all possible mentions.
  const relation=new Float64Array(n*n).fill(-Infinity)
  for(let i=0;i<rows.length;i++){
    const a=rows[i],s=ends[i],start=n*a.index
    for(let j=0;j<rows.length;j++){
      const b=rows[j],t=ends[j],k=start+b.index
      let z=0
      for(let u=0;u<24;u++)z+=s[u]*t[25+u]
      relation[k]=sumLog(relation[k],z/root24+s[24]+t[49]+bias[gap(a,b)])
    }
  }
  return {labels,hidden,relation}
}

export function observed(input,rep,constants,labels){
  const {initial,blocks}=visible(input,rep,constants)
  const session=context(labels,initial)
  for(const block of blocks)session.advance(block)
  return session.snapshot()
}

function update(rec,offset,z,sig,h,seen){
  rec[offset]=Math.max(rec[offset],z)
  rec[offset+1]=sumLog(rec[offset+1],z)
  rec[offset+2]+=sig
  rec[offset+3]+=sig*h[5]
  rec[offset+4]+=sig*h[6]
  rec[offset+5]+=sig*h[1]
  rec[offset+6]+=sig*h[2]
  rec[offset+7]+=sig*seen
}

function evidence(n,history,hidden,published,rel,mat){
  const incident=Array.from({length:n},()=>{
    const d=new Float64Array(16)
    d[0]=d[1]=d[8]=d[9]=-Infinity
    return d
  })
  for(let i=0;i<n;i++){
    for(let j=0;j<n;j++){
      const z=rel(i,j),sig=sigmoid(z),seen=published.has(i*n+j)
      update(incident[i],0,z,sig,history[j],seen)
      update(incident[j],8,z,sig,history[i],seen)
    }
  }
  const summary=new Float64Array(144)
  summary.fill(-1,64,128)
  const keys=incident.map((d,i)=>{
    for(const col of [2,5,6,7,10,13,14,15])d[col]=log(d[col])
    const h=history[i]
    const x=new Float32Array(80)
    x.set(hidden[i])
    for(let j=0;j<16;j++)x[48+j]=log(h[j])
    x.set(d,64)
    const key=mat('directions.unit',x).map(tanh)
    for(let j=0;j<64;j++){
      summary[j]+=key[j]
      summary[64+j]=Math.max(summary[64+j],key[j])
    }
    let k=128
    for(const col of [2,3,4,5,6,7,10,11,12,13,14,15])summary[k++]+=d[col]
    for(const col of [0,1,2,4])summary[k++]+=h[col]
    return key
  })
  for(let j=0;j<64;j++)summary[j]/=Math.sqrt(n)
  for(let j=128;j<144;j++)summary[j]=log(summary[j])
  const ops=mat('directions.operation',mat('directions.pool',summary).map(tanh))
  return {ops,keys}
}

export function directionHead(doc,tensors,constants,actions,{width,mat,row}){
  check(doc.version===version&&doc.features===40&&doc.neighbors===8&&doc.history===16&&
        doc.bins===8192&&doc.embedding===12&&doc.mention===48&&doc.link===24&&doc.hidden===64)
  const expected={}
  for(const [key,dims] of Object.entries(shapes(width,actions))){
    expected['directions.'+key+'.weight']=dims
    if(['input','endpoints','bias','unit','pool'].includes(key))expected['directions.'+key+'.bias']=[dims[0]]
  }
  for(const [k,dims] of Object.entries(expected))check(tensors[k]?.shape.join(',')===dims.join(','))
  for(const k of Object.keys(tensors))if(k.startsWith('directions.'))check(k in expected)
  const bias=Array.from({length:65},(_,i)=>mat('directions.bias',row('directions.distance',i))[0])
  const adjustment=[0,1].map(k=>dot(row('directions.published',k),row('directions.bias',0)))
  const cache=new WeakMap()
  return (input,rep)=>{
    const order=rep.order133
    check(order&&input.length===rep.features.length+constants)
    if(!cache.has(order))cache.set(order,extract(order,mat,row,bias))
    const {labels,hidden,relation}=cache.get(order)
    const n=labels.size
    if(!n)return {ops:new Float32Array(actions),query:()=>new Float64Array(input.length)}
    const {history,aliases,links}=observed(input,rep,constants,labels)
    const published=new Set(links.map(([i,j])=>i*n+j))
    const rel=(i,j)=>relation[i*n+j]+adjustment[Number(published.has(i*n+j))]
    const {ops,keys}=evidence(n,history,hidden,published,rel,mat)
    const ids=new Map()
    for(const [id,i] of labels)ids.set(id,[i])
    for(const [id,i] of aliases){
      if(!ids.has(id))ids.set(id,[])
      ids.get(id).push(i)
    }
    // A previous slot contributes only if its physical address identifies
    // one literal. The current slot always averages every possible alias.
    function query(q,selected){
      const prior=ids.get(selected?.at(-1))
      const first=prior?.length===1?prior[0]:undefined
      const prev=first===undefined?null:mat('directions.previous',q)
      const base=mat('directions.query',q)
      const scores=new Float64Array(input.length)
      for(const [addr,units] of ids){
        let z=0
        for(const unit of units){
          z+=dot(base,keys[unit])/8
          if(prev){
            const a=rel(first,unit),b=rel(unit,first),d=a-b
            z+=dot(prev,[a,b,sigmoid(a),sigmoid(b),d,tanh(d),Number(unit===first),1])/root8
          }
        }
        scores[addr]=z*Math.sqrt(width)/units.length
      }
      return scores
    }
    return {ops,query}
  }
}
