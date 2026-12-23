import assert from 'node:assert/strict'
import {test} from 'node:test'
import {wire,atom,str,ref,serialize} from '../../../wireVMTools/common/wires.mjs'
import {features,featureNames,lexicalIds} from './features.mjs'
import {decode} from './prepare.mjs'
import {compare} from './verify.mjs'

// Fabricated SOP coordinates. These tests run no reader and no neural model.
function circuit(values=['V','N','J','W','X']){
  const rows=[
    wire('v','syntax.clause',atom('form','imperative'),str('verb',values[0]),ref('complement','n')),
    wire('n','syntax.nominal',str('head',values[1])),
    wire('j','syntax.coordination',ref('conjunct','v'),ref('conjunct','w'),str('conjunction',values[2])),
    wire('w','syntax.clause',atom('form','declarative'),str('verb',values[3]),ref('subject','x')),
    wire('x','syntax.nominal',str('head',values[4]))
  ]
  rows.sourceOrder=rows.map(({id},i)=>({first:i,last:i,wires:[id],value:values[i]}))
  return rows
}
const column=(f,name)=>f.x.map(row=>row[featureNames.indexOf(name)])

test('role and dependency features are attached to the SOP coordinate, independent of spelling',()=>{
  const original=circuit()
  const untouched=structuredClone(original)
  const data=features(original)
  const alternative=features(circuit(['ρ','Χ','γ','И','お']))
  assert.deepEqual(original,untouched)
  assert.deepEqual(data.x,alternative.x)
  assert.notDeepEqual(data.word,alternative.word)
  assert.notDeepEqual(data.grams,alternative.grams)
  assert.equal(featureNames.length,new Set(featureNames).size)
  for(const row of data.x){
    assert.equal(Object.keys(row).length,featureNames.length)
    assert(row.every(Number.isFinite))
  }
  assert.deepEqual(column(data,'on.verb'),[1,0,0,1,0])
  assert.deepEqual(column(data,'outgoing.complement'),[1,0,0,0,0])
  assert.deepEqual(column(data,'incoming.subject'),[0,0,0,0,1])
  assert.deepEqual(column(data,'on.conjunction'),[0,0,1,0,0])
  assert.deepEqual(column(data,'root.declarative'),[0,0,0,1,1])
  assert.deepEqual(column(data,'sameComponent'),[0,1,0,0,1])
})

test('the structure-only variant gives the same matrix without any lexical identifiers',()=>{
  const input=[circuit(),circuit()]
  const a=features(input),b=features(input,{lexical:false})
  assert.deepEqual(b,{...a,word:[],grams:[]})
  assert.deepEqual(column(b,'first'),[1,0,0,0,0,0,0,0,0,0])
  assert.deepEqual(column(b,'sentenceStart'),[1,0,0,0,0,1,0,0,0,0])
  assert.deepEqual(column(b,'sentenceEnd'),[0,0,0,0,1,0,0,0,0,1])
  assert.equal(b.shared[0],false)
  assert.equal(b.shared[5],true)
  assert.equal(b.tight[5],true)
})

test('one literal with several words occupies exactly one feature row',()=>{
  const rows=circuit(['A','X Y Z','B','C','D'])
  rows.sourceOrder[1].literal='quote'
  for(const [i,t] of rows.sourceOrder.entries()){
    if(i>1)t.first+=2
    if(i>=1)t.last+=2
  }
  const f=features(rows)
  assert.equal(f.x.length,5)
  assert.equal(column(f,'width')[1],Math.log1p(3))
  assert.deepEqual(column(f,'literal'),[0,1,0,0,0])
  assert.equal(f.word[1],lexicalIds('X Y Z').word)
  assert.deepEqual(f.grams[1],lexicalIds('X Y Z').grams)
  assert.deepEqual(lexicalIds('É'),lexicalIds('e\u0301'))
  assert.equal(lexicalIds('𝄞').grams.length,1)
})

test('serialized inputs supply only typed syntax and ordered coordinates',()=>{
  const rows=circuit()
  const record={syntax:rows.map(serialize).join(' '),sourceOrder:rows.sourceOrder}
  const expected=features(rows)
  const got=features(decode({...record,get say(){throw Error('unexpected raw text')},
    get cuts(){throw Error('unexpected boundaries')},get parent(){throw Error('unexpected family')}}))
  assert.deepEqual(got,expected)
  assert.throws(()=>decode({...record,sourceOrder:[]}))
  const bad=circuit()
  bad.sourceOrder[2].wires=['missing']
  assert.throws(()=>features(bad),/Unbound source coordinate/)
})

test('diagnostic counters distinguish extra cuts, missing cuts and correct counts in the wrong places',()=>{
  const stats={}
  compare(stats,1,[],[])
  compare(stats,5,[],[3])
  compare(stats,5,[2],[1])
  compare(stats,5,[1,3],[1])
  compare(stats,5,[1,3],[1,3])
  assert.deepEqual(stats.all,{messages:5,exact:2,gaps:16,assigned:5,selected:5,matched:3,
    extra:2,missed:2,messagesWithExtra:2,messagesWithMiss:2,wrongCount:2,allMissed:1})
  assert.equal(stats[1].extra,1)
  assert.equal(stats[2].exact,0)
  assert.equal(stats[2].wrongCount,0)
  assert.equal(stats[3].matched,3)
})
