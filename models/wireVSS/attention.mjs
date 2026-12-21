// Store consecutive keys and values together. The accumulator for each dot
// product is a JS number. Each update to an output channel rounds to Float32,
// in the same key order as the original causal implementation.
export function attentionCache(width,head){
  let capacity=0,count=0,buffer,scores
  const heads=width/head
  function reserve(){
    const next=capacity?2*capacity:32
    const expanded=new Float32Array(2*width*next)
    for(let i=0;i<heads*2&&capacity;i++){
      expanded.set(buffer.subarray(i*head*capacity,(i+1)*head*capacity),i*head*next)
    }
    scores=new Float64Array(next)
    buffer=expanded
    capacity=next
  }
  function truncate(n){
    if(n<0||n>count||!Number.isInteger(n))throw Error('Invalid attention prefix')
    count=n
  }
  function step(z,readOnly){
    if(count===capacity)reserve()
    const y=readOnly?undefined:new Float32Array(width)
    for(let j=0;j<width;j+=head){
      const key=2*j*capacity,value=key+head*capacity
      const place=count*head
      for(let i=0;i<head;i++){
        buffer[key+place+i]=z[width+j+i]
        buffer[value+place+i]=z[2*width+j+i]
      }
      if(readOnly)continue
      let max=-Infinity
      for(let k=0;k<=count;k++){
        const at=key+head*k
        let s=0
        for(let i=0;i<head;i++)s+=z[j+i]*buffer[at+i]
        s/=Math.sqrt(head)
        scores[k]=s
        max=Math.max(max,s)
      }
      let sum=0
      for(let k=0;k<=count;k++)sum+=scores[k]=Math.exp(scores[k]-max)
      for(let k=0;k<=count;k++){
        const at=value+head*k,weight=scores[k]/sum
        for(let i=0;i<head;i++)y[j+i]+=buffer[at+i]*weight
      }
    }
    count++
    return y
  }
  return {step,truncate}
}
