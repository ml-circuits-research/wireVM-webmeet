// Post-hoc attribution on the frozen replay. Inspect only typed receipts and reference objects.
// This diagnostic cannot identify the cause of a hidden state or rate ambiguous user intent.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {base,document,hash,json,load,packets,save} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/sketch139/io.mjs'

const input=join(base,'runs/sketch139')
const result=join(base,'runs/continuation160')
const report=json(join(result,'report.json'))
const file=join(result,'graded.jsonl.gz')
assert.equal(hash(file),report.graded)
const read=path=>gunzipSync(readFileSync(path)).toString().trimEnd().split('\n').map(JSON.parse)
const marks=new Map(read(file).map(r=>[r.id,r]))
const rows=[],groups={},overrides={}
function total(store,k,count=1){store[k]=(store[k]??0)+Number(count)}
function add(key,rec,grades){
  const t=groups[key]??={}
  total(t,'rows')
  for(const k of ['nextCreate','nextConnect','nextMissing','nextNeededMissing','nextClarify','nextFound','nextNeededMissingThenAsk'])
    total(t,k,rec[k])
  for(const name of ['sketch127','whole']){
    for(const k of ['strict','usable','allNames','reverse','unasked','noHit','extraNode'])
      total(t,name+'.'+k,grades[name][k]??0)
  }
}
for(const i of packets()){
  const before=load(join(input,'sketch127'),i,'actual')
  const after=load(join(result,'whole'),i,'actual')
  const goals=load(join(input,'cache/targets'),i,'grade')
  assert.equal(before.meta.input,report.receipts[i].input)
  assert.equal(after.meta.raw,report.receipts[i].whole)
  for(const [j,p] of goals.rows.entries()){
    const id=p.id
    assert.equal(before.rows[j].id,id)
    assert.equal(after.rows[j].id,id)
    for(const [name,data] of [['sketch127',before],['whole',after]]){
      const q=overrides[name]??{}
      for(const part of data.rows[j].whole.steps??[]){
        if(part.error)continue
        for(const {type,status,resolution:r} of part.receipts??[]){
          if(type!=='tool.draw-node'||status!=='changed')continue
          const a=r.hint.name,b=r.resolved.name
          assert.equal(typeof a,'string')
          assert.equal(typeof b,'string')
          total(q,'nodeReceipts')
          if(!p.nodes.includes(a))total(q,'unrequestedHint')
          if(!p.nodes.includes(b))total(q,'unrequestedResult')
          if(a===b)continue
          total(q,'changedName')
          const hit=p.nodes.includes(a),resolved=p.nodes.includes(b)
          total(q,hit?resolved?'bothRequested':'lostRequested':resolved?'gainedRequested':'neitherRequested')
        }
      }
      overrides[name]=q
    }
    const s=before.rows[j].whole.steps
    if(!s||s.length<2)continue
    const [first,second]=s
    const r=first.receipts??[]
    const added=r.filter(a=>a.type==='tool.draw-node'&&a.status==='changed')
    const observed=!first.error&&!first.partial&&!first.interrupted&&added.length===1&&
      r.every(a=>['tool.draw-node','tool.draw-set'].includes(a.type)&&a.status==='changed')
    if(!observed)continue
    const node=added[0].resolution.resolved.name
    const next=second.receipts??[]
    const failed=next.findIndex(a=>a.type==='tool.draw-find'&&a.status==='missing'&&
      a.resolution?.resolved?.query!==node&&p.nodes.includes(a.resolution?.resolved?.query))
    const rec={id,node,required:p.nodes.includes(node),nextCreate:next.some(a=>a.type==='tool.draw-node'&&a.status==='changed'),
      nextConnect:next.some(a=>a.type==='tool.draw-arrow'&&a.status==='changed'),
      nextMissing:next.some(a=>a.type==='tool.draw-find'&&a.status==='missing'),
      nextNeededMissing:failed!==-1,nextFound:next.some(a=>a.type==='tool.draw-find'&&a.status==='found'),
      nextClarify:next.some(a=>a.type==='tool.draw-ask'),
      nextNeededMissingThenAsk:failed!==-1&&next.slice(failed+1).some(a=>a.type==='tool.draw-ask')}
    rows.push(rec)
    add('oneCreated',rec,marks.get(id))
    if(rec.required)add('requestedNode',rec,marks.get(id))
    if(rec.required&&p.teacher.whole)add('requestedNodeReferencePassed',rec,marks.get(id))
  }
}
const digest=save(join(result,'second.jsonl.gz'),gzipSync(rows.map(r=>JSON.stringify(r)+'\n').join('')))
document(join(result,'locate.json'),{postHoc:true,script:hash(new URL(import.meta.url)),report:hash(join(result,'report.json')),digest,groups,overrides})
