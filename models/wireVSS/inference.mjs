import {attentionCache} from './attention.mjs'
import {localStrategy} from '../common/network.mjs'
import {add,dot,vector} from '../common/tensors.mjs'

// Causal Transformer. Each turn has its own key/value cache for every layer.
export const sequence=({width,layers,mat,row,norm,ff},{alpha=0,context='copied',reusePrefix=false})=>{
  const head=64
  if(!layers||width%head)throw Error('Invalid wireVSS attention dimensions')
  if(alpha&&layers!==5)throw Error('Recirculation requires the five-block policy')
  if(context!=='copied'&&context!=='relative'&&context!=='split')throw Error('Unknown wireVSS memory policy')
  if(alpha&&context!=='copied')throw Error('Unregistered memory and recirculation combination')
  function attention(name,x,kv,readOnly=false){
    const z=mat(name+'attn',norm(name+'ln1',x))
    if(reusePrefix){
      const y=kv.step(z,readOnly)
      if(readOnly)return x
      add(x,mat(name+'proj',y))
      return add(x,ff(name+'mlp',norm(name+'ln2',x)))
    }
    kv.push(z)
    if(readOnly)return x
    const y=vector(width)
    for(let j=0;j<width;j+=head){
      const q=z.subarray(j,j+head)
      const scores=kv.map(k=>dot(q,k.subarray(width+j,width+j+head))/Math.sqrt(head))
      const max=Math.max(...scores)
      let sum=0
      scores.forEach((a,k)=>{sum+=scores[k]=Math.exp(a-max)})
      for(let k=0;k<kv.length;k++)for(let i=j;i<j+head;i++)y[i]+=kv[k][2*width+i]*(scores[k]/sum)
    }
    add(x,mat(name+'proj',y))
    return add(x,ff(name+'mlp',norm(name+'ln2',x)))
  }
  return function begin(){
    const kv=Array.from({length:layers},()=>reusePrefix?attentionCache(width,head):[])
    const advance=(x,step,worldCount=0)=>{
      const memory=step<worldCount
      if(context==='copied')add(x,row('pos',step))
      else if(!memory)add(x,row('pos',step-worldCount))
      let lower,upper
      for(let i=0;i<layers;i++){
        x=attention('blocks.'+i+'.',x,kv[i],memory&&context==='split')
        if(alpha&&i===1)lower=x.slice()
        if(alpha&&i===3)upper=x.slice()
      }
      if(alpha){
        const scale=alpha*Math.sqrt(dot(lower,lower)/dot(upper,upper))
        const corrected=add(lower,upper.map(t=>t*scale))
        for(let i=2;i<layers;i++){
          if(reusePrefix)kv[i].truncate(step)
          else kv[i].pop()
          attention('blocks.'+i+'.',corrected,kv[i])
        }
      }
      return norm('read',x)
    }
    if(reusePrefix)advance.truncate=n=>{for(const layer of kv)layer.truncate(n)}
    return advance
  }
}

export const createStrategy=localStrategy('wireVSS',sequence)
