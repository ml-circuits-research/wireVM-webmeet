// Read-only authentication for both production packets and isolated probes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {file} from '../backward31/core.mjs'
import {registry} from '../sketch127/intake.mjs'
import {top,packets,campaigns,fold} from '../sketch127/design.mjs'
import {measures} from '../sketch127/transaction.mjs'

export const root=resolve(import.meta.dirname,'../../..')
export const bytes=path=>readFileSync(join(root,path))
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const jsonHash=obj=>sha(JSON.stringify(obj))
export const version='sketch129.v2'
export const count=packets
export const controls={
  manifest:'b0d7e61bcd4ecf5885b53eeb606c91c3c05861771f5620a604896b7553359809',
  writers:'b391f5daa84d70bf8a8b8822cd70d5b68ea0e3457e24965a3ff1c18d9b82a15b',
  control:'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'
}
export const production='replay'
export const batch=(i)=>'part-'+i

export function code(){
  const paths=['tools/simulation/sketch127/intake.mjs','tools/simulation/author38/partial.mjs','tools/simulation/sketch129/receipts.mjs','tools/simulation/sketch129/evidence.mjs',
    'tools/simulation/sketch129/inspect.mjs','tools/simulation/sketch129/witness.mjs',
    'tools/simulation/remaining120/features.mjs','tools/simulation/boundary92/project.mjs',
    'tools/simulation/boundary92/features.mjs','tools/simulation/boundary92/scorer.mjs',
    'models/common/circuits.mjs','wireVMTools/common/source-segments.mjs',
    ...['inputs','fit','weights'].map(k=>'tests/lineage/simulation/boundary92/'+k+'.json')]
  return Object.fromEntries(paths.map(k=>[k,sha(bytes(k))]))
}

export function open(folder=production){
  const probe=folder!==production
  assert(!probe||/^probe-[a-z0-9-]+$/.test(folder))
  const source=probe?join(root,'runs/sketch127',folder):file(top+folder)
  for(const k of ['manifest','writers'])assert.equal(sha(readFileSync(file(top+k+'.json'))),controls[k])
  const raw=bytes('tests/lineage/simulation/paths100/schedule.json')
  assert.equal(sha(raw),controls.control)
  const original=JSON.parse(raw)
  const menuFile=bytes('runs/mass38/contrasts96-0/input4.json')
  assert.equal(sha(menuFile),original.sources['mass38/contrasts96-0'].metadata)
  const menu=JSON.parse(menuFile).menu.dataset
  const {receipt,plans}=registry()
  assert.equal(plans.length,packets*100)
  function load(i){
    const stem=join(source,batch(i))
    if(!existsSync(stem+'.json'))return null
    const packet=receipt(i)
    assert(packet&&packet.part===i&&packet.writerPart===Math.floor(i/3)&&packet.campaign===campaigns[i%3])
    const header=readFileSync(stem+'.json'),h=JSON.parse(header)
    assert(h.records===100&&h.probe===probe&&h.forced&&!h.policyInference)
    const {items,...attributes}=packet
    for(const [k,v] of Object.entries({...attributes,...controls,menu,menuFile:original.menu,reader:original.reader}))
      assert.deepEqual(h[k],v,k)
    for(const [k,token] of Object.entries(h.tools))assert.equal(sha(bytes(k)),token,k)
    const compressed=readFileSync(stem+'.jsonl.gz')
    assert.equal(sha(compressed),h.compressed)
    const raw=gunzipSync(compressed)
    assert.equal(sha(raw),h.raw)
    const rows=raw.toString().trimEnd().split('\n').map(JSON.parse)
    assert.equal(rows.length,100)
    const totals={}
    const pairs=rows.map((r,j)=>{
      const p=plans[i*100+j]
      assert.equal(p.id,r.id)
      assert.equal(r.say,items[j]?.say)
      assert.equal(p.family,r.parent)
      assert.equal(p.key,r.program)
      assert.equal(p.fold,r.fold)
      assert.equal(fold(r.parent),r.fold)
      assert.equal(p.context.kind,'blank')
      assert.equal(p.goals.length,r.goals)
      assert.equal(p.split,'train')
      if(r.reading)assert.equal(r.reading.say,r.say)
      if(r.verified.whole){
        assert(r.verified.names&&r.whole.verified&&!r.error)
        const t=r.whole
        assert(t.result.reply&&t.result.replySyntax&&t.result.exchange)
        assert.deepEqual(t.result.calls,t.calls)
        assert.equal(t.result.afterDigest,p.trail[0].effect)
        assert.equal(t.targets.length,t.calls.length+1)
        assert(t.receipts.every(v=>!v.issue&&!v.resolution))
      }else assert(r.error&&r.phase)
      for(const [k,v] of Object.entries(measures(r)))totals[k]=(totals[k]??0)+v
      return {plan:p,row:r}
    })
    assert.deepEqual(totals,h.counts)
    const identity={folder,part:i,writer:h.writer,campaign:h.campaign,header:sha(header),raw:h.raw,
      compressed:h.compressed,sourceHash:h.sourceHash,claim:h.claim,request:h.request,tools:jsonHash(h.tools)}
    return {pairs,identity}
  }
  return {load,menu}
}

export function check(stem,base,pairs,unpublished=false){
  const header=unpublished?base:JSON.parse(readFileSync(stem+'.json'))
  for(const [name,pin] of Object.entries(base))assert.deepEqual(header[name],pin,name)
  const body=readFileSync(stem+'.jsonl.gz')
  assert.equal(sha(body),header.compressed)
  const raw=gunzipSync(body)
  assert.equal(sha(raw),header.raw)
  const rows=raw.toString().trimEnd().split('\n').map(JSON.parse)
  assert(rows.length===pairs.length&&rows.length===100)
  for(const [j,r] of rows.entries()){
    const {plan:p,row:t}=pairs[j]
    assert.equal(r.id,t.id)
    assert.equal(r.fold,t.fold)
    assert.equal(r.parent,t.parent)
    assert.deepEqual(r.spec,p.spec)
    assert.equal(r.verified,t.verified.whole)
    assert.equal(r.phase,t.phase??'accepted')
    assert.equal(Boolean(r.parts),Boolean(t.reading))
    assert.equal(r.vertices.length,p.spec.n)
    assert.equal(r.edges.length,p.goals.length-1)
    for(const e of r.edges)assert.equal(Boolean(e.witness),t.verified.whole)
  }
  return rows
}
