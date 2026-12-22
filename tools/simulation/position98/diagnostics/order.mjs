// Training provenance only. Compare exact existing SOP value IDs with source
// coordinates. The visitor text is never consulted and no new hint is chosen.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {handle} from '../../../../wireVMTools/common/wires.mjs'

const input=process.argv[2]
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=readFileSync(join(input,'manifest.json'))
const manifest=JSON.parse(bytes)
assert(manifest.stage==='position98'&&manifest.split==='train')
const summary={source:sha(bytes),implementation:sha(readFileSync(new URL(import.meta.url))),total:{},projects:{}}
const add=(values,key)=>{values[key]=(values[key]??0)+1}
function span(order,id){
  const hits=[]
  for(const [i,p] of order.entries()){
    let value=p.value
    for(let j=i;j<order.length;j++){
      const q=order[j]
      if(j>i){
        if(q.boundary||q.symbol||p.symbol)break
        value+=' '+q.value
      }
      const name='literal.'+handle(value)
      if(name===id)hits.push([p.first,q.last])
      if(!id.startsWith(name))break
    }
  }
  return hits
}
for(const lane of manifest.lanes){
  const content=readFileSync(join(input,lane.file))
  assert.equal(sha(content),lane.sha256)
  for(const raw of gunzipSync(content).toString().trimEnd().split('\n')){
    if(!raw)continue
    const work=JSON.parse(raw)
    assert.equal(work.split,'train')
    for(const {plan,rows} of work.cases)for(const [i,{row}] of rows.entries()){
      const stats=summary.projects[work.project]??={}
      let k=0
      for(const part of plan.trail[i].intents){
        const current=row.calls.slice(k,k+part.calls.length)
        k+=part.calls.length
        if(part.intent.action!=='arrow')continue
        assert.deepEqual(current.map(c=>c.type),['tool.draw-find','tool.draw-find','tool.draw-arrow'])
        const link=current.at(-1).args
        const roles=part.hints.map(h=>h.objects[0])
        assert.equal(roles.length,2)
        assert.deepEqual(roles.slice().sort(),[link.from,link.to].sort())
        const from=roles.indexOf(link.from)
        const a=span(row.sourceOrder,current[from].args.query),b=span(row.sourceOrder,current[1-from].args.query)
        const order=!a.length||!b.length?'absent':a.length!==1||b.length!==1?'repeated':
          a[0][1]<b[0][0]?'source-first':b[0][1]<a[0][0]?'destination-first':'overlap'
        for(const c of [stats,summary.total]){
          add(c,'arrows')
          add(c,'SOP/'+order)
          add(c,'first-lookup/'+(from===0?'source':'destination'))
          if(['source-first','destination-first'].includes(order)){
            add(c,(order==='source-first')===(from===0)?'same-order':'opposite-order')
          }
        }
      }
      assert.equal(k,row.calls.length)
    }
  }
}
console.log(JSON.stringify(summary,null,2))
