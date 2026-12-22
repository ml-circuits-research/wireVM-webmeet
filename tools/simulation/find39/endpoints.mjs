// Read only frozen ledgers. No scoring, policy calls, execution or visitor text.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {handle} from '../../../wireVMTools/common/wires.mjs'

const root=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const read=name=>readFileSync(new URL(name,root))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const hash=x=>sha(JSON.stringify(x))
const corpus='fb7cecb1afa2ad95c061c39986fb85e824119e1d4b7f2638a65b25a12fe01c59'
const cases='7dbf7c9c2a4da1ef0b1a4d2bdc068d25126bdf3bf8083d943c30c58ede25f621'
const menu='3d28ebd6e653fa402a98ebd0df70f3391049d240884c293cdcb724beb066e043'
const swaps='30f4ac29d9b635d898462a7de5d043a5dd2d18681590dd66c89cbf2a02c28597'
const before={toolVSS:'d14f8f3cd1470147980210d00fc941f04bed36044a1503354ffc0a91f32e8231',
  wireVSS:'08ccc89b5ada948db5f2acd72325f7d765f36b6489f09451409350c75b8b59c0'}
function ledger(tag,expected){
  const meta=JSON.parse(read(tag+'.json'))
  const bytes=gunzipSync(read(tag+'.jsonl.gz'))
  assert.equal(sha(bytes),meta.raw)
  if(expected)assert.equal(meta.raw,expected)
  assert.equal(meta.corpus,corpus)
  const rows=bytes.toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(rows.length,194)
  assert.equal(hash(rows.map(r=>r.id)),cases)
  return {meta,rows}
}
// Undo the recorded colour exchange and prove the original scene hash.
const worlds=ledger('swaps-development',swaps).rows
for(const w of worlds){
  const a=w.scene.objects.find(o=>o.id===w.target),b=w.scene.objects.find(o=>o.id===w.alternate)
  ;[a.colour,b.colour]=[b.colour,a.colour]
  assert.equal(hash(w.scene),w.before)
}
const literal=x=>'literal.'+handle(x)
const find=c=>c?.type==='tool.draw-find'
const hit=(c,q)=>find(c)&&c.args?.query===q
const count=(rows,key)=>rows.filter(r=>r[key]).length
function describe(r,i){
  const w=worlds[i],calls=r.autonomous.calls,goal=r.expected[1]
  assert.equal(w.id,r.id)
  assert.equal(w.slot,r.slot)
  assert.deepEqual(w.lookup,r.expected[0])
  const effect=r.flags.autonomousEffect
  assert.equal(typeof effect,'boolean')
  if(r.slot==='target')return {effect,slot:r.slot}
  assert.equal(goal.type,'tool.draw-arrow')
  const slot=r.slot,peer=slot==='from'?'to':'from'
  const colour=w.lookup.args.query,name=literal(w.scene.objects.find(o=>o.id===goal.args[peer]).label)
  assert.notEqual(colour,name)
  for(const [q,role] of [[colour,slot],[name,peer]]){
    const ids=w.scene.objects.filter(o=>literal(o.label)===q||literal(o.colour)===q).map(o=>o.id)
    assert.deepEqual(ids,[goal.args[role]])
  }
  const [first,second,third]=calls
  const cn=hit(first,colour)&&hit(second,name),nc=hit(first,name)&&hit(second,colour)
  const two=find(first)&&find(second),both=cn||nc
  const arrow=both&&third?.type===goal.type,exact=arrow&&third.args?.from===goal.args.from&&third.args?.to===goal.args.to
  const colourRole=arrow&&third.args?.[slot]===goal.args[slot],nameRole=arrow&&third.args?.[peer]===goal.args[peer]
  const reversed=arrow&&third.args?.from===goal.args.to&&third.args?.to===goal.args.from
  const suppliedName=hit(r.actor.call,name),follow=r.actor.follow
  const suppliedExact=suppliedName&&follow?.type===goal.type&&follow.args?.from===goal.args.from&&follow.args?.to===goal.args.to
  return {effect,slot,colourFirst:hit(first,colour),nameFirst:hit(first,name),two,cn,nc,both,
    anyTwo:calls.filter(find).length>=2,otherTwo:two&&!both,sourceFirst:slot==='from'?cn:nc,
    destinationFirst:slot==='to'?cn:nc,arrow,colourRole,nameRole,exact,reversed,suppliedName,suppliedExact}
}
const boards=rows=>({n:rows.length,correct:count(rows,'effect')})
function group(rows){
  const result=boards(rows)
  for(const k of ['colourFirst','nameFirst','anyTwo','two','otherTwo','both','sourceFirst','destinationFirst','suppliedName','suppliedExact'])
    result[k]=count(rows,k)
  for(const k of ['cn','nc']){
    const selected=rows.filter(r=>r[k])
    result[k]=boards(selected)
    for(const key of ['arrow','colourRole','nameRole','exact','reversed'])result[k][key]=count(selected,key)
  }
  return result
}
const report={corpus,cases,swaps,menu}
for(const mode of Object.keys(before)){
  const block=report[mode]={}
  let parent
  for(const stage of process.argv.includes('--before')?['pairs']:['pairs','arrows']){
    const {meta,rows}=ledger('second-development-'+mode+'-'+stage,stage==='pairs'?before[mode]:null)
    const {launch,...original}=meta
    assert.equal(meta.stage,stage)
    assert.equal(meta.mode,mode)
    assert.equal(meta.seed,731)
    assert.equal(meta.menu,menu)
    assert.equal(meta.cases,cases)
    assert.equal(launch.archive,'runs/mass38/'+mode+'-mass38-'+stage+'-731.zip')
    assert.equal(sha(JSON.stringify({...original,stage:launch.cli},null,2)+'\n'),launch.summary)
    const all=rows.map(describe),arrows=all.filter(r=>r.slot!=='target')
    assert.equal(count(all,'effect'),meta.groups.all.autonomousEffect)
    const from=arrows.filter(r=>r.slot==='from'),to=arrows.filter(r=>r.slot==='to')
    assert.equal(from.length,20)
    assert.equal(to.length,20)
    block[stage]={raw:meta.raw,weights:meta.weights,all:boards(all),other:boards(all.filter(r=>r.slot==='target')),
      arrows:group(arrows),colourSource:group(from),colourDestination:group(to)}
    if(parent){
      assert.deepEqual(rows.map(r=>r.expected),parent.map(r=>r.expected))
      const better=rows.filter((r,i)=>r.flags.autonomousEffect&&!parent[i].flags.autonomousEffect)
      const worse=rows.filter((r,i)=>!r.flags.autonomousEffect&&parent[i].flags.autonomousEffect)
      const changes=x=>({all:x.length,arrows:x.filter(r=>r.slot!=='target').length})
      block.changes={gained:changes(better),lost:changes(worse)}
    }
    parent=rows
  }
}
console.log(JSON.stringify(report,null,2))
