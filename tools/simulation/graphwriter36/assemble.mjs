// Training only. Keep every attempted alternative in the archive and link raw receipts.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {assert,section,store,load,file,original,plans,round,digest,attempt,all} from './core.mjs'
const sha=x=>createHash('sha256').update(x).digest('hex')
const manifest={campaign:'graphwriter36',split:'train',modelPredictionCount:0,
  authorProvider:'claude-code',readerProvider:'claude-code',sameModelFamily:true,
  independentSessions:true,protocol:load(original+'protocol.json')[0],files:{},rounds:[],
  topology:sha(readFileSync(new URL('../../../tests/lineage/simulation/topology36/classes.jsonl',import.meta.url))),
  topics:sha(readFileSync(new URL('./topics.tsv',import.meta.url))),issues:{},coverage:{},counts:{},
  plans:[],readerHashes:[],menus:[]}
function fingerprint(path){
  const bytes=readFileSync(file(path))
  manifest.files[path]=sha(bytes)
}
const rows=[],entries=[],unique=new Set(),groups=new Map()
fingerprint(original+'plans.jsonl')
for(let n=0;n<=round;n++){
  const writers=section('writer',n),readers=section('reader',n)
  const [report]=load(writers+'report.json')
  manifest.rounds.push({writers,readers,...report})
  for(const name of ['protocol.json','decisions.jsonl','groups.jsonl','report.json'])fingerprint(writers+name)
  for(const role of ['writer','reader']){
    const base=section(role,n)
    const inputs=base+'inputs.jsonl'
    fingerprint(inputs)
    for(const packet of load(inputs)){
      fingerprint(base+'part-'+packet.i+'.jsonl')
      if(role==='writer')fingerprint(base+'replay/'+packet.i+'.jsonl')
    }
  }
  const authors=all('writer',n)
  const independent=new Map(all('reader',n).map(r=>[r.id,r]))
  const decisions=load(writers+'decisions.jsonl')
  for(const [i,d] of decisions.entries()){
    const raw=writers+'replay/'+d.part+'.jsonl'
    const t=load(raw)[d.key]
    const author=authors[i]
    assert.equal(author.id,d.id)
    assert.equal(t.id,d.id)
    assert.equal(digest(t),d.record)
    assert(t.policy==='none'&&!t.decisions)
    for(const tag of d.reasons)manifest.issues[tag]=(manifest.issues[tag]??0)+1
    const ref={id:d.id,round:n,writer:author.receipt,reader:d.reader,raw,record:d.record,
      accepted:d.accepted,valid:d.valid,matched:d.matched,reasons:d.reasons}
    if(!groups.has(t.parent))groups.set(t.parent,[])
    groups.get(t.parent).push(ref)
    entries.push(ref)
    if(!d.accepted)continue
    assert(d.written&&d.valid&&d.matched&&d.reasons.length===0&&t.valid)
    const review=independent.get(t.id)
    assert.deepEqual(d.reader,review.receipt)
    assert.equal(t.say,review.request.request)
    assert(!unique.has(d.distinct))
    unique.add(d.distinct)
    const {id,parent,split,scene,focus,history,say,syntax,calls,after,reply,replySyntax,exchange}=t
    assert.equal(scene.objects.length,0)
    assert.equal(focus,'')
    assert.equal(history.length,0)
    assert.equal(t.context.history,0)
    const item={id,parent,split,writer:'opus',size:0,scene,focus,history,say,syntax,calls,after,reply,replySyntax,
      exchange,receipt:{raw,index:d.key,digest:d.record},code:t.code}
    rows.push(item)
    if(!manifest.readerHashes.includes(t.readerHash))manifest.readerHashes.push(t.readerHash)
    if(!manifest.menus.includes(t.menu))manifest.menus.push(t.menu)
  }
}
assert.equal(manifest.readerHashes.length,1)
assert.equal(manifest.menus.length,1)
rows.sort((a,b)=>a.id.localeCompare(b.id,'en'))
assert.equal(rows.length,unique.size)
assert.equal(manifest.rounds.at(-1).total,entries.length)
assert.equal(manifest.rounds.at(-1).accepted,rows.length)
const terminal=load(section('writer')+'groups.jsonl')
for(const [i,p] of plans.entries()){
  const attempts=groups.get(p.id).sort((a,b)=>attempt(a.id)-attempt(b.id))
  const accepted=rows.filter(t=>t.parent===p.id)
  assert.equal(terminal[i].id,p.id)
  assert.deepEqual(accepted.map(t=>t.id),terminal[i].accepted)
  assert(attempts.length>=5&&attempts.length<=10)
  assert(accepted.length===5||attempts.length===10)
  for(const t of accepted){
    assert.equal(t.code,p.code)
    for(const field of ['calls','scene','focus','after','history'])assert.deepEqual(t[field],accepted[0][field])
    assert.deepEqual(t.history,[])
  }
  const size=p.labels.length
  const bucket=manifest.coverage[size]??={plans:0,complete:0,attempts:0,admitted:0}
  bucket.plans++
  bucket.complete+=Number(accepted.length===5)
  bucket.attempts+=attempts.length
  bucket.admitted+=accepted.length
  manifest.plans.push({id:p.id,code:p.code,count:accepted.length,
    effect:accepted.length?digest([accepted[0].scene,accepted[0].calls,accepted[0].after]):null,attempts})
}
const acceptedName=original+'accepted.jsonl'
store(acceptedName,rows)
fingerprint(acceptedName)
manifest.counts={plans:plans.length,completed:manifest.plans.filter(p=>p.count===5).length,
  represented:manifest.plans.filter(p=>p.count>0).length,attempts:entries.length,
  executed:entries.filter(t=>t.valid).length,matched:entries.filter(t=>t.matched).length,
  accepted:rows.length,rejected:entries.length-rows.length}
store(original+'manifest.json',[manifest])
console.log(manifest.counts,manifest.coverage,manifest.issues,manifest.files[acceptedName])
