import test from 'node:test'
import assert from 'node:assert/strict'
import {attentionCache} from '../models/wireVSS/attention.mjs'
import {dot} from '../models/common/tensors.mjs'

test('contiguous key storage preserves dot order, read-only memory and truncation',()=>{
  const width=192,head=64,cache=attentionCache(width,head),kv=[]
  let seed=731
  function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**31-1}
  for(const [start,end,memory] of [[0,140,30],[99,143,0],[2,121,33],[0,85,0]]){
    kv.length=start
    cache.truncate(start)
    for(let pos=start;pos<end;pos++){
      const z=Float32Array.from({length:width*3},next)
      kv.push(z)
      const actual=cache.step(z,pos<memory)
      if(pos<memory){assert.equal(actual,undefined);continue}
      const expected=new Float32Array(width)
      for(let j=0;j<width;j+=head){
        const q=z.subarray(j,j+head)
        const scores=kv.map(k=>dot(q,k.subarray(width+j,width+j+head))/Math.sqrt(head))
        const max=Math.max(...scores)
        let sum=0
        scores.forEach((a,k)=>{sum+=scores[k]=Math.exp(a-max)})
        for(let k=0;k<kv.length;k++)for(let i=j;i<j+head;i++)
          expected[i]+=kv[k][2*width+i]*(scores[k]/sum)
      }
      assert.deepEqual(actual,expected)
    }
  }
  assert.throws(()=>cache.truncate(-1))
  assert.throws(()=>cache.truncate(kv.length+1))
})
