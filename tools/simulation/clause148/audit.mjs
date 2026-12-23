import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {sha,hash,json,load,header,packets} from
  '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'
import {observations} from './events.mjs'
import {compare,summarize} from './compare.mjs'

const protocol='6ce933a95836c842a421356db3702c484a5e5cf19a0bd7c16238f9cb11bf20eb'
const source='e0f13fe408d05f3b02f094795081d5c6bcdae3cfaf59e92a1a82f57d2d83e235'
const base=path=>new URL('../../../../'+path,import.meta.url)
const own=path=>new URL('./'+path,import.meta.url)
const reference=path=>new URL('../occurrence140/evidence/'+path,import.meta.url)
const token=x=>sha(JSON.stringify(x))
const read=file=>gunzipSync(readFileSync(file)).toString()
const local=['audit.mjs','events.mjs','roles.mjs','compare.mjs']
const pins=()=>Object.fromEntries(local.map(name=>[name,hash(own(name))]))
const check=(file,digest)=>assert.equal(hash(file),digest,String(file))

function registry(root){
  check(own('PROTOCOL.md'),protocol)
  check(reference('summary.json'),source)
  const old=json(reference('summary.json')),control=old.inputs.B
  const run=join(root,control.run),scores=join(root,'report-'+control.run)
  const archive=read(reference('rows.jsonl.gz'))
  assert.equal(sha(archive),old.records.raw)
  const previous=archive.trimEnd().split('\n').map(JSON.parse)
  assert.equal(previous.length,2307)
  check(join(scores,'summary.json'),control.report)
  const manifest=json(join(scores,'summary.json'))
  const policy=manifest.policies.current[control.policy]
  assert.equal(token(policy),control.policy)
  assert.equal(policy.weights,old.weights)
  assert(policy.mode==='wireVSS'&&policy.stage==='paths100'&&policy.variant==='joint93')
  assert(policy.actualPredictions&&!policy.teacherForcing&&policy.condition==='input4')
  assert(manifest.allPackets&&manifest.oneCurrent&&!manifest.incomplete&&manifest.packets.length===100)
  assert.equal(token(manifest.packets.map(p=>[p.input,p.label])),old.inputProof)
  const helpers={...old.helpers,
    'wireVM-webmeet/tools/simulation/occurrence140/measure.mjs':old.code['measure.mjs'],
    'nlu-demo/benchmarks/webmeet/scripts/context/first145/trace.mjs':
      '2d3919a9b3f5b7f24a49ca17b8b4b7ed61087442aeda305827f02fb997ac415d',
    'wireVM-webmeet/wireVMTools/common/parser.mjs':
      'de672c4b40ba342dc5d7bce90dc75334ee3528b3a59804f791a5ecf74c50a648',
    'soplang-nlu/schemas/syntax/schema.sop':
      '85994c0dbe9b57d8d4b3da096c080dcd8e13cdabb51694201a9984f55205f71d'}
  for(const file of ['models/common/circuits.mjs','wireVMTools/diagram/parameters/arrow.mjs',
    'wireVMTools/diagram/parameters/book.mjs'])helpers['wireVM-webmeet/'+file]=policy.sources[file]
  for(const [k,v] of Object.entries(helpers))check(base(k),v)
  return {old,run,scores,manifest,control,previous,policy,helpers}
}

function reconcile(old,result){
  const {turns,tools,lookups}=result
  assert.equal(turns.all.assigned,2307)
  assert.deepEqual(turns.all.status,old.status)
  assert.equal(turns.drawing.requested,4148)
  for(const [group,r] of Object.entries(old.groups)){
    const {counts:c}=r.B,t=turns[group],p=tools[group],a=lookups[group]
    assert.equal(t.assigned,r.assigned)
    assert.equal(t.observed,r.observed)
    assert.equal(t.requestedOnObserved,c.needed)
    assert.equal(t.arrowHits,c.correct)
    assert.equal(t.allArrows,c.allArrows)
    assert.equal(t.completeSemantic,c.complete)
    assert.equal(t.unasked,c.unasked)
    assert.equal(t.missingEndpoint,c.blocked)
    assert.equal(p.proposals,c.arrowCalls)
    assert.equal(p.retry,c.retries)
    assert.equal(a?.n??0,c.afterTwo)
    assert.equal(a?.kept.kept??0,c.orderKept)
    for(const [label,k] of [['goal','lookupCorrect'],['reverse','lookupReversed'],['other','lookupOther']])
      assert.equal(lookups[group+'/'+label]?.n??0,c[k])
    assert.equal(lookups[group+'/reverse']?.kept.kept??0,c.reverseKept)
  }
  assert.equal(lookups['existingMulti/reverse'].n,112)
  assert.equal(lookups['existingMulti/reverse'].kept.kept,108)
}

export function audit(root){
  const code=pins()
  const {old,run,scores,manifest,control,previous,policy,helpers}=registry(root)
  const cache=join(root,'cache'),rows=[],labels=new Set(),pregrade=[]
  for(const i of packets()){
    const f=manifest.packets[i]
    assert.equal(f.index,i)
    assert.equal(f.policy,control.policy)
    check(header(cache,i,'input'),f.input)
    check(header(run,i,'actual'),f.run)
    const q=load(cache,i,'input'),a=load(run,i,'actual')
    assert.equal(a.meta.input,f.input)
    assert.equal(token(a.meta.policy),control.policy)
    assert.deepEqual(q.rows.map(r=>r.id),a.rows.map(r=>r.id))
    // A packet of structural measurements is complete before loading its
    // grade packet. Preserve that digest for independent audit.
    const snapshots=q.rows.map((input,j)=>observations(input,a.rows[j].whole))
    pregrade.push(token(snapshots))
    check(header(cache,i,'grade'),f.label)
    check(header(scores,i,'score'),f.score)
    const p=load(cache,i,'grade'),s=load(scores,i,'score')
    assert.equal(q.meta.grade,p.meta.raw)
    assert.equal(s.meta.run,f.run)
    assert.equal(s.meta.input,f.input)
    assert.equal(s.meta.label,f.label)
    assert.equal(s.meta.policy,control.policy)
    assert.equal(s.meta.raw,f.raw)
    assert.deepEqual(s.meta.source,manifest.source)
    for(const batch of [p,s])assert.deepEqual(q.rows.map(r=>r.id),batch.rows.map(r=>r.id))
    for(const [j,snapshot] of snapshots.entries()){
      const expected=previous[rows.length]
      assert.equal(expected.i,i)
      assert.equal(expected.offset,j)
      assert(!labels.has(expected.id))
      labels.add(expected.id)
      rows.push(compare(snapshot,q.rows[j],a.rows[j].whole,p.rows[j],s.rows[j].current,expected))
    }
  }
  const result=summarize(rows)
  reconcile(old,result)
  const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
  const summary={study:'clause148',visibility:'development',model:policy.mode,stage:policy.stage,
    variant:policy.variant,weights:policy.weights,source,protocol,code,helpers,control,inputProof:old.inputProof,
    occurrence140:old.records,pregrade,records:{n:rows.length,raw:sha(raw)},...result}
  assert.deepEqual(code,pins())
  return {summary,raw}
}

function main(){
  const [root,output,verify,...rest]=process.argv.slice(2)
  assert(root&&output&&!rest.length&&(!verify||verify==='--verify'),
    'Usage: node audit.mjs NETWORKS_ROOT OUTPUT [--verify]')
  const {summary,raw}=audit(root)
  const report=join(output,'summary.json'),details=join(output,'rows.jsonl.gz')
  const body=JSON.stringify(summary,null,2)+'\n'
  if(verify){
    check(report,sha(body))
    assert.equal(read(details),raw)
  }else{
    mkdirSync(output)
    writeFileSync(details,gzipSync(raw,{level:9}),{flag:'wx'})
    writeFileSync(report,body,{flag:'wx'})
  }
  const focus=summary.lookups['existingMulti/reverse']
  console.log({output,verify:!!verify,rows:summary.records,summary:sha(body),
    reverse:focus.n,explicit:focus.explicit.direction,inclusive:focus.inclusive.direction})
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main()
