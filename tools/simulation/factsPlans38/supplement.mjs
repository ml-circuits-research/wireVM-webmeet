import assert from 'node:assert/strict'
import {join} from 'node:path'
import {data,ledger,scenes,read,save} from './plans.mjs'
const tag=process.argv[2]
assert(/^[b-z]$/.test(tag))
const available=new Set()
for(let code=97;code<tag.charCodeAt(0);code++){
  const letter=String.fromCharCode(code)
  const receipt=read(join(ledger,'replay-'+letter+'.json'))
  const ids=letter==='a'?scenes.map(s=>s.id):read(join(data,'retry-'+letter+'.json'))
  assert.equal(receipt.complete+receipt.incomplete.length,ids.length)
  for(const id of ids)if(!receipt.incomplete.some(r=>r.id===id))available.add(id)
}
const queue=scenes.filter(s=>!available.has(s.id))
const needed=queue.length
assert(needed)
for(const split of ['train','development']){
  // A second independent conversation fills a short packet. Its earlier valid
  // attempt remains selected. Do not mix development and training writers.
  if(queue.filter(r=>r.split===split).length===1)
    queue.push(scenes.find(s=>s.split===split&&!queue.includes(s)))
}
save(join(data,'retry-'+tag+'.json'),JSON.stringify(queue.map(s=>s.id))+'\n')
console.log('missing conversations',needed,'total requested',queue.length)
