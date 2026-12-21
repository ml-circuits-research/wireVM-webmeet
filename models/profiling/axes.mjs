// A VSS policy over linked syntax wires. The text encoder is only used by the
// matched MiniLM control in the benchmark, never by a syntax strategy.
import {unpack} from '../common/archive.mjs'
import {encodeCircuit,bundle} from '../common/encoder.mjs'
import {space} from '../common/space.mjs'
import {add,matrices,vector} from '../common/tensors.mjs'
import {messages} from '../common/propagation.mjs'

export async function axisPolicy(zip,wasm,mode,reader,axes){
  const files=await unpack(zip)
  const info=files.get('manifest.json')
  const {roles,tensors,labels}=info
  if(info.mode!==mode||info.reader!==reader||JSON.stringify(labels)!==JSON.stringify(axes.map(a=>a.id)))throw Error('Incompatible axis model')
  const math=await matrices(wasm,tensors,files.get('weights'))
  const {mat,row,norm}=math
  const {sequence}=mode==='wireVSS'?await import('../wireVSS/inference.mjs'):await import('../toolVSS/inference.mjs')
  const begin=sequence({...math,width:192,layers:Object.keys(tensors).filter(k=>k.endsWith('.attn.weight')).length},{})
  const config={dim:1024,bins:16384,public:[],classes:[],positions:256}
  const link=space(config),codes=new Map(roles.map((v,i)=>[v,i+1]))
  const cache=new Map()
  function embed({linked,edges}){
    if(cache.size>8192)cache.clear()
    const n=1/Math.sqrt(linked.length)
    const words=vector(80)
    for(const [,,key] of linked)add(words,row('words',key))
    const lexical=mat('lexical',words.map(v=>v*n))
    const structural=mat('bundle',bundle(linked,1024,cache).map(v=>v*n))
    return {x:norm('start',add(lexical,structural)),edges}
  }
  function logits(input){
    const read=begin()
    if(reader==='mini'){
      read(mat('sentence',input),0)
      return mat('op',read(new Float32Array(files.get('weights'),tensors.marker.offset,192).slice(),1))
    }
    if(!input.length||input.length>=256)throw Error('Invalid syntax length')
    const wires=input.map(({id,type,slots})=>{
      if(!type.startsWith('syntax.'))throw Error('Expected a syntax wire')
      return {id,type,slots:slots.map(([k,t,v])=>[k,t,t==='str'?v.toLowerCase():v])}
    })
    const items=encodeCircuit(config,[],wires).features.map(link).map(embed)
    const delta=messages(items,codes,k=>row('messages',k),2)
    let state
    for(const [i,{x}] of items.entries())state=read(delta.has(i)?add(x,delta.get(i)):x,i)
    return mat('op',state)
  }
  return input=>{
    const scores=logits(input)
    const direction=Math.tanh(scores.at(-1)/2)
    const n=labels.length
    if(info.independent){
      const prob=i=>1/(1+Math.exp(-scores[i]))
      const ranked=axes.map((axis,i)=>({axis,probability:prob(i),direction:Math.tanh((scores[n+i+1]+scores.at(-1))/2)}))
      return {dataset:info.dataset,independent:true,direction,ranked:ranked.sort((a,b)=>b.probability-a.probability),abstain:prob(n)}
    }
    const max=Math.max(...scores.slice(0,n+1))
    const exp=Array.from(scores.slice(0,n+1),s=>Math.exp(s-max))
    const sum=exp.reduce((a,b)=>a+b)
    const ranked=axes.map((axis,i)=>({axis,probability:exp[i]/sum,direction:Math.tanh((scores[n+i+1]+scores.at(-1))/2)})).sort((a,b)=>b.probability-a.probability)
    return {dataset:info.dataset,ranked,direction,abstain:exp.at(-1)/sum}
  }
}
