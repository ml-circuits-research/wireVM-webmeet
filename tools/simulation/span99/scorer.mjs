// Browser-compatible float32 inference. A separately declared boundary
// network assigns one binary decision to each gap. It has no tool menu.
import {featureNames,features,version} from './features.mjs'
import {projectCuts} from './project.mjs'

const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
const product=dims=>dims.reduce((n,d)=>n*d,1)
const sigmoid=x=>1/(1+Math.exp(-x))
const little=new Uint8Array(new Uint16Array([1]).buffer)[0]===1

function tensor(data,name,shape){
  const part=data[name]
  if(!part||!same(part.shape,shape))throw Error('Incompatible span99 shape '+name)
  const bytes=atob(part.data)
  if(bytes.length!==4*product(shape))throw Error('Incompatible span99 bytes '+name)
  const values=new Float32Array(bytes.length/4)
  const octets=new Uint8Array(values.buffer)
  for(let i=0;i<bytes.length;i++)octets[little?i:i^3]=bytes.charCodeAt(i)
  if(!values.every(Number.isFinite))throw Error('Non-finite span99 weight')
  return values
}

function affine(read,name,inputs,outputs,activation,layer){
  const params=role=>layer?name+'.'+role+'_'+layer:name+'.'+role
  const weight=read(params('weight'),[outputs,inputs]),bias=read(params('bias'),[outputs])
  return (x,y=new Float32Array(outputs))=>{
    let i=0
    for(let out=0;out<outputs;out++){
      let v=bias[out]
      for(let k=0;k<inputs;k++)v+=weight[i++]*x[k]
      y[out]=activation?Math.tanh(v):v
    }
    return y
  }
}

function direction(read,d,h,reverse){
  const suffix=reverse?'_l0_reverse':'_l0'
  const step=affine(read,'gru',d,h*3,false,'ih'+suffix)
  const recurrent=affine(read,'gru',h,h*3,false,'hh'+suffix)
  return input=>{
    const states=Array(input.length)
    const x=new Float32Array(3*h),prev=new Float32Array(3*h)
    let state=new Float32Array(h)
    for(let t=0;t<input.length;t++){
      const i=reverse?input.length-1-t:t
      step(input[i],x)
      recurrent(state,prev)
      // PyTorch gate order is reset, update, new. Apply reset after the
      // hidden linear transformation, including its bias.
      const next=new Float32Array(h)
      for(let j=0;j<h;j++){
        const r=sigmoid(x[j]+prev[j])
        const z=sigmoid(x[j+h]+prev[j+h])
        const candidate=Math.tanh(x[j+2*h]+r*prev[j+2*h])
        next[j]=candidate+z*(state[j]-candidate)
      }
      state=states[i]=next
    }
    return states
  }
}

function codebook(keys){
  const map=new Map()
  for(const [i,k] of keys.entries()){
    if(!Number.isSafeInteger(k)||k<0||k>0xffffffff||i&&k<=keys[i-1])throw Error('Invalid embedding IDs')
    map.set(k,i+1)
  }
  return map
}

function encoder(read,config,dictionary){
  const {numeric,word,gram,lexical,projection}=config
  const width=numeric+word+gram
  const entry=affine(read,'input',width,projection,true)
  const words=codebook(dictionary.words),grams=codebook(dictionary.trigrams)
  const W=lexical&&read('word.weight',[words.size+1,word])
  const G=lexical&&read('gram.weight',[grams.size+1,gram])
  return f=>{
    const x=new Float32Array(width)
    const coverage={unknownWords:0,unknownGrams:0,grams:0}
    const sequence=f.x.map((row,i)=>{
      x.set(row)
      if(lexical){
        const k=words.get(f.word[i])??0
        if(!k)coverage.unknownWords++
        x.set(W.subarray(k*word,(k+1)*word),numeric)
        let count=0
        const offset=numeric+word
        x.fill(0,offset)
        for(const g of f.grams[i]){
          const id=grams.get(g)
          coverage.grams++
          if(!id){coverage.unknownGrams++;continue}
          for(let j=0;j<gram;j++)x[offset+j]+=G[id*gram+j]
          count++
        }
        if(count)for(let j=0;j<gram;j++)x[offset+j]/=count
      }
      return entry(x)
    })
    return {sequence,coverage:lexical?coverage:null}
  }
}

export function spanModel(weights,{mode='shared'}={}){
  if(mode!=='shared'&&mode!=='tight')throw Error('Unknown span99 projection')
  if(weights.version!==version||weights.layout!=='little-endian float32'||
    !same(weights.features,featureNames))throw Error('Incompatible span99 feature schema')
  const {config,parameters}=weights
  const {state:h,projection:d,gap:g,lexical}=config
  if(config.numeric!==featureNames.length||![h,d,g].every(v=>Number.isSafeInteger(v)&&v>0)||
    lexical!==(config.word>0&&config.gram>0)||!lexical&&(config.word||config.gram))
    throw Error('Incompatible span99 configuration')
  let decoded=0
  const read=(name,shape)=>{
    const buffer=tensor(weights.tensors,name,shape)
    decoded+=buffer.length
    return buffer
  }
  const encode=encoder(read,config,weights.dictionary)
  const left=direction(read,d,h,false),right=direction(read,d,h,true)
  const gap=affine(read,'gap',2*(h+d),g,true),out=affine(read,'out',g,2,false)
  if(decoded!==parameters)throw Error('Incompatible span99 parameter count')
  const metadata=Object.freeze({version,mode,lexical,parameters,tensorBytes:decoded*4,
    inputs:weights.inputs,method:weights.method,seed:weights.seed,epochs:weights.epochs})

  function evaluate(reading){
    const f=features(reading,{lexical})
    const {sequence,coverage}=encode(f)
    const forward=left(sequence),backward=right(sequence)
    const vector=new Float32Array(2*(h+d))
    const logits=[]
    for(let i=1;i<sequence.length;i++){
      vector.set(forward[i-1],0)
      vector.set(backward[i],h)
      vector.set(sequence[i-1],2*h)
      vector.set(sequence[i],2*h+d)
      const scores=out(gap(vector))
      if(!Number.isFinite(scores[0])||!Number.isFinite(scores[1]))throw Error('Non-finite gap score')
      logits.push(Array.from(scores))
    }
    return {logits,mask:f[mode],coverage}
  }
  function project(reading){
    const intact=projectCuts(reading,[],{mode})
    if(!intact.accepted)return {...intact,decisions:[],effectiveCuts:[],
      boundary:{...metadata,ran:false,reason:intact.reason}}
    const {logits,mask,coverage}=evaluate(reading)
    const decisions=logits.map((pair,i)=>({i,offset:i+1,logits:pair,cut:pair[1]>pair[0],admissible:mask[i+1]}))
    const cuts=decisions.filter(d=>d.cut).map(d=>d.offset)
    const result=cuts.length?projectCuts(reading,cuts,{mode}):intact
    return {...result,decisions,effectiveCuts:result.accepted?cuts:[],
      boundary:{...metadata,ran:true,entries:mask.length,coverage}}
  }
  return {metadata,score:reading=>evaluate(reading).logits,project}
}
