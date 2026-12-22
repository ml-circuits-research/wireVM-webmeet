import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {entries,vocabulary,facts} from '../../../../tools/simulation/mixed35/facts.mjs'

const bytes=name=>readFile(new URL(name,import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const menu=JSON.parse(await bytes('menu.json'))
const board=(...ids)=>({
  scene:{objects:ids.map(id=>({id,kind:'node',colour:'blue',size:'small',shape:'circle'}))},
  profile:{questions:[],axes:{},observations:[]}
})
function sample(turn,after,calls){
  return {turn,after,calls,worldClasses:[],get say(){throw Error('No text in typed coverage')}}
}
const insert={type:'tool.draw-node',args:{name:'literal.A'}}
const update=target=>({type:'tool.draw-set',args:{target,property:'p.shape',value:'literal.square'}})
test('previous object includes a new node, excludes bystanders and survives a branch boundary',()=>{
  const initial=board('old'),after=board('old','new')
  const parent={id:'parent',initial,turns:[sample(0,after,[insert])]}
  const parents=new Map([[parent.id,parent]])
  for(const id of ['old','new']){
    const doc={initial:after,parent:'parent',fork:1,turns:[sample(1,after,[update(id)])]}
    const rows=[...entries(doc,parents)]
    assert.deepEqual(rows[0].available,['new'])
    const {labels,situations}=facts(rows[0],menu,vocabulary(rows,menu))
    assert(situations.includes('previousNodePresent=yes'))
    assert(situations.includes('matches.colour.blue=2'))
    assert(labels.includes('shapeExistingNode'))
    assert(!labels.includes('shapeNewNode'))
    assert.equal(labels.includes('reusePreviousNode'),id==='new')
  }
})
test('a drawing between question and answer preserves the distinction between open and closed',()=>{
  const initial=board()
  initial.profile.questions=[{axis:'a',status:null}]
  const after=board('a')
  const rows=[...entries({initial,turns:[sample(0,after,[insert,update('a')])]},new Map())]
  const {labels,situations}=facts(rows[0],menu,vocabulary(rows,menu))
  assert(situations.includes('questionOpen=yes'))
  assert(labels.includes('drawLeavesQuestionOpen')&&labels.includes('shapeNewNode'))
  assert(!labels.includes('shapeExistingNode')&&!labels.includes('answered'))
})
for(const scope of ['original','paired','extended','all']){
  test(scope+' coverage preserves zeros, denominators, argument constants and STOP positions',async()=>{
    const report=JSON.parse(await bytes(scope+'.json'))
    const payload=gunzipSync(await bytes(scope+'.json.gz'))
    assert.equal(sha(payload),report.ledgerDigest)
    assert.equal(sha(JSON.stringify(menu)),report.menu)
    assert.equal(report.policyDecisions,0)
    assert.equal(report.trainingEligible,false)
    const ledger=JSON.parse(payload)
    assert.equal(ledger.n,report.n)
    assert.equal(ledger.denominator[0],report.n)
    assert.equal(ledger.situations[0],'all')
    const columns=new Set(ledger.programs)
    for(const {op,args} of menu.operations){
      assert(columns.has(op??'STOP'))
      for(const {slot,options} of args){
        for(const v of [...options,'<pointer>'])assert(columns.has(op+'.'+slot+'='+v))
      }
    }
    for(const [i,row] of ledger.counts.entries()){
      const total=ledger.denominator[i]
      assert.equal(row.length,columns.size)
      assert.equal(row[ledger.programs.indexOf('STOP')],total)
      for(const [j,count] of row.entries()){
        assert(count>=0&&count<=total)
        const code=ledger.reasonsByPair[i][j]
        const flagged=total>=100&&(count*100<2*total||count*100>98*total)
        assert.equal(!!code,flagged)
        if(code)assert(Object.hasOwn(ledger.reasons,code))
      }
    }
    for(const [k,i] of ledger.positionFacts.entries()){
      const occurrences=ledger.byPosition.reduce((sum,p)=>sum+p.numbers[k],0)
      assert.equal(occurrences,ledger.absolute[i].occurrences)
    }
    const gaps=Object.entries(report.axis).flatMap(([axis,distribution])=>
      ['high','low'].filter(d=>!distribution[d]).map(d=>axis+'.'+d))
    assert.deepEqual(gaps,report.missingDirections)
  })
}
