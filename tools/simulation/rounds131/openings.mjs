// Join the original graph to both subsequent turns without duplicating its
// training target. Only previously verified editor commits are eligible.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {digest,file} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {registry} from '../sketch127/intake.mjs'
import {packets,top,fold} from '../sketch127/design.mjs'

const expected={manifest:'b0d7e61bcd4ecf5885b53eeb606c91c3c05861771f5620a604896b7553359809',
  writers:'b391f5daa84d70bf8a8b8822cd70d5b68ea0e3457e24965a3ff1c18d9b82a15b'}
function sourceReader(){
  for(const [name,token] of Object.entries(expected))
    assert.equal(checksum(readFileSync(file(top+name+'.json'))),token)
  const {receipt,plans}=registry()
  const cache=new Map()
  return packet=>{
    assert(Number.isInteger(packet)&&packet>=0&&packet<packets)
    if(cache.has(packet))return cache.get(packet)
    const name=top+'replay/part-'+packet
    const header=readFileSync(file(name+'.json'))
    const saved=JSON.parse(header),source=checksum(header)
    const authored=receipt(packet)
    assert(authored)
    for(const k of ['part','writerPart','sourceHash','campaign','writer','request','file','claim','plans','format'])
      assert.deepEqual(saved[k],authored[k],k)
    assert(saved.forced&&!saved.policyInference&&!saved.probe&&saved.records===100)
    for(const [k,v] of Object.entries(expected))assert.equal(saved[k],v)
    const archive=readFileSync(file(name+'.jsonl.gz'))
    assert.equal(checksum(archive),saved.compressed)
    const raw=gunzipSync(archive)
    assert.equal(checksum(raw),saved.raw)
    const rows=raw.toString().trimEnd().split('\n').map((text,index)=>{
      const r=JSON.parse(text),p=plans[packet*100+index]
      for(const k of ['id','fold','program'])assert.equal(r[k],p[k])
      assert.equal(p.family,r.parent)
      assert.equal(p.fold,fold(p.family))
      assert.equal(r.say,authored.items[index]?.say)
      if(!r.verified.whole)return null
      assert(r.verified.names&&r.whole.verified&&r.whole.result.replySyntax&&r.whole.result.exchange)
      const [step]=p.trail
      assert.equal(digest(r.whole.result.scene),digest(p.scene))
      assert.equal(r.whole.result.afterDigest,step.effect)
      const opening={id:r.id,packet,index,program:p.program,before:digest(p.scene),
        after:step.effect,focus:step.focus,source,record:digest(r)}
      return {opening,p,r}
    })
    assert.equal(rows.length,100)
    assert.equal(rows.filter(Boolean).length,saved.counts.whole)
    const data={rows,source}
    cache.set(packet,data)
    return data
  }
}

export function openings(){
  const read=sourceReader()
  return opening=>{
    const found=read(opening.packet).rows[opening.index]
    assert(found)
    assert.deepEqual(found.opening,opening)
    return found.r
  }
}

export function available(preview=false){
  const names={},candidates=[]
  const read=sourceReader()
  for(let packet=0;packet<packets;packet++){
    if(preview&&!existsSync(file(top+'replay/part-'+packet+'.json')))continue
    const {rows,source}=read(packet)
    names[packet]=source
    for(const row of rows)if(row)candidates.push({opening:row.opening,p:row.p})
  }
  return {candidates,names,parents:expected}
}
