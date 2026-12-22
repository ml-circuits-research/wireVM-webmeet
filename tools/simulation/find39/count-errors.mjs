// Describe already-scored development decisions. This reads no user text,
// changes no grade and gives the learner no information.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {digest} from '../backward31/core.mjs'
import {publish,lines} from '../drawPlans38/pool.mjs'

const root=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const file=name=>new URL(name,root)
const report={}
let ids
function miss(r){
  const call=r.actor.call,expected=r.expected[1]
  if(call?.type!==expected.type)return 'wrongOperation'
  if(r.flags.nextExact)return 'exact'
  const goal=expected.args,got=call.args
  const other=r.slot==='from'?'to':'from'
  assert.equal(got[r.slot]===goal[r.slot],r.flags.nextSlot)
  if(r.flags.nextSlot)return 'namedEndpointWrong'
  if(got[other]===goal[other])return 'queriedEndpointWrong'
  if(got[other]===goal[r.slot]&&got[r.slot]===goal[other])return 'reversed'
  return 'bothWrong'
}
for(const mode of ['toolVSS','wireVSS']){
  const arms=report[mode]={}
  for(const stage of ['joint','query','pairs']){
    const tag='second-development-'+mode+'-'+stage
    const meta=JSON.parse(readFileSync(file(tag+'.json'),'utf8'))
    const raw=gunzipSync(readFileSync(file(tag+'.jsonl.gz'))).toString()
    assert.equal(digest(raw),meta.raw)
    const rows=lines(raw)
    ids??=rows.map(r=>r.id)
    assert.deepEqual(rows.map(r=>r.id),ids)
    assert.equal(rows.length,194)
    const result=arms[stage]={decisions:meta.raw}
    const groups={target:rows.filter(r=>r.slot==='target'),arrows:rows.filter(r=>r.slot!=='target'),
      from:rows.filter(r=>r.slot==='from'),to:rows.filter(r=>r.slot==='to')}
    assert.equal(groups.target.length,154)
    for(const [category,items] of Object.entries(groups)){
      const count=k=>items.filter(r=>r.flags[k]).length
      const summary=result[category]={cases:items.length,autonomousLookup:count('autonomousExactFind'),
        autonomousBoard:count('autonomousEffect'),givenLookupBoardAndStop:count('nextEffectAndStop')}
      if(category==='target')continue
      const stats=summary.editGivenLookup={exact:0,wrongOperation:0,namedEndpointWrong:0,queriedEndpointWrong:0,reversed:0,bothWrong:0}
      for(const r of items){
        assert.equal(r.expected[1].type,'tool.draw-arrow')
        stats[miss(r)]++
      }
      assert.equal(stats.exact,count('nextExact'))
    }
  }
}
publish('lookup-errors.json',JSON.stringify(report,null,2)+'\n',root)
for(const [mode,entries] of Object.entries(report))for(const [stage,s] of Object.entries(entries))
  console.log(mode,stage,s.target,s.arrows)
