// Read the compact committed evidence without a model, SQL or signed run directory.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {here,line,read,sha,tape} from './evidence.mjs'
import {binary} from './binary.mjs'
import {mentions} from '../edges143/features.mjs'

test('every archived identity and byte comparison is accounted for',()=>{
  const dir=here+'../../../tests/lineage/simulation/preflight149/'
  const index=JSON.parse(readFileSync(dir+'archive.json'))
  read(here+'archive.mjs',index.archiver)
  for(const [f,h] of Object.entries(index.files))read(dir+f,h)
  const load=name=>JSON.parse(readFileSync(dir+name+'.json'))
  const report=load('report'),sample=load('sample'),legacy=load('legacy')
  for(const key of ['live','sample','panel']){
    assert.equal(report[key],index.files[key+'.json'])
    assert.equal(legacy[key],report[key])
  }
  const rows=tape(dir+'rows.jsonl.gz',report.data,index.rows)
  const observations=tape(dir+'evidence.jsonl.gz',index.evidence,index.rows)
  const extra=tape(dir+'legacy.jsonl.gz',legacy.rows,legacy.all.rows)
  assert.deepEqual(extra.map(r=>r.rank),sample.rows.filter(r=>r.restore).map(r=>r.rank))
  for(const [i,{rank,browser,training}] of observations.entries()){
    const {checks}=rows[i]
    for(const entry of [sample.rows[i],rows[i],browser,training])assert.equal(entry.rank,rank)
    assert.equal(training.text,browser.text)
    const frame=browser.whole
    assert.equal(training.coordinateBytes,sha(line(training.coordinates)))
    assert.equal(checks.coordinates,training.coordinateBytes===frame?.coordinateBytes)
    assert.equal(checks.packedPrefix,training.fingerprint===frame?.fingerprint)
    for(const item of [frame,...browser.isolated??[]]){
      if(!item?.complete)continue
      assert.equal(item.coordinateBytes,sha(line(item.coordinates)))
      // Regenerate the static occurrence tensor solely from stored integers.
      const {rows:terms,labels}=mentions(item.coordinates)
      const blank=[...labels.keys()].map(id=>({id,x:Array(64).fill(0),tokens:Array(8).fill(0)}))
      const d={aliases:[],links:[],history:blank.map(()=>Array(16).fill(0))}
      const {occurrences,edgeAddress}=binary(terms,labels,d,blank)
      assert.deepEqual(item.arrays.occurrences,occurrences)
      assert.deepEqual(item.arrays.edgeAddress,edgeAddress)
    }
    for(const [name,expected] of Object.entries(training.arrays??{})){
      const got=frame?.arrays?.[name]
      assert.equal(checks['binary_'+name],!!got&&expected[0]===got[0]&&expected[1]===got[1])
    }
  }
})
