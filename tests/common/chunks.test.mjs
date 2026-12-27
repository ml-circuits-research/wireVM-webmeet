// The groups that the drawing tools read, made from readings written by hand.
import test from 'node:test'
import assert from 'node:assert/strict'
import {groupsOf,subjectsOf} from '../../wireVMTools/common/chunks.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/scope.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

// words: each as word/wire, in the order of the text.
function reading(words,...rows){
  rows.sourceOrder=words.split(' ').map((w,i)=>{const [value,id]=w.split('/');return {value:value.replaceAll('_',' '),first:i,last:i,wires:[id]}})
  return rows
}
const nominal=(id,head,...dependents)=>wire(id,'syntax.nominal',...dependents.map(d=>str('dependent',d)),str('head',head))
const clause=(id,form,verb,...slots)=>wire(id,'syntax.clause',atom('form',form),str('verb',verb),...slots)
const relation=(id,marker,from,to)=>wire(id,'syntax.relation',...marker?[str('marker',marker)]:[],ref('from',from),ref('to',to))

test('a marker ties what follows it up to the next marker with its word',()=>{
  const groups=groupsOf(reading('Oak/a went/c to/r Elm/b rather_than_to/s Fir/d',nominal('a','Oak'),clause('c','declarative','went',ref('subject','a')),
    relation('r','to','c','b'),nominal('b','Elm'),relation('s','rather than to','c','d'),nominal('d','Fir')))
  assert.deepEqual(groups.filter(g=>g.kind==='marker').map(g=>g.ties.map(t=>t.value)),[['Elm'],['Fir']])
})
test('a bare verb takes what the verb above acts on only from right before it',()=>{
  const read=(words,...more)=>groupsOf(reading(words,clause('c','imperative','Let',ref('complement','a')),nominal('a','Oak'),clause('v','nonfinite','feed',ref('complement','b')),
    nominal('b','Elm'),relation('r','','c','v'),...more)).find(g=>g.value==='feed')
  assert.deepEqual(subjectsOf(read('Let/c Oak/a feed/v Elm/b')).map(g=>g.value),['Oak'])
  assert.deepEqual(subjectsOf(read('Let/c Oak/a 7/n feed/v Elm/b',nominal('n','7'),relation('s','','a','n'))).map(g=>g.value),['Oak'])
  assert.deepEqual(subjectsOf(read('Let/c Oak/a there/c feed/v Elm/b')),[])
})
test('two groups that the reading hangs from each other do not hang in a ring',()=>{
  for(const g of groupsOf(reading('Oak/a by/r Elm/b by/s',nominal('a','Oak'),relation('r','by','a','b'),nominal('b','Elm'),relation('s','by','b','a')))){
    let steps=0
    for(let at=g;at&&steps<9;at=at.verb)steps++
    assert.ok(steps<9)
  }
})
test('two arguments of one verb stay in its segment, and the names of a list may not',()=>{
  const segments=(words,...rows)=>new Set(requestScope([reading(words,...rows)]).parts.map(p=>p.segment)).size
  assert.equal(segments('Give/c Oak/a a/b star/b',clause('c','imperative','Give',ref('complement','a'),ref('complement','b')),nominal('a','Oak'),nominal('b','star','a')),1)
  assert.equal(segments('Give/c Oak/a and/k Elm/b',clause('c','imperative','Give',ref('complement','k')),wire('k','syntax.coordination',str('conjunction','and'),ref('conjunct','a'),ref('conjunct','b')),nominal('a','Oak'),nominal('b','Elm')),2)
})

test('chunksOf is the function of soplang-nlu, letter for letter, where that repository stands beside this one',async t=>{
  const {existsSync,readFileSync}=await import('node:fs')
  const theirs=new URL('../../../soplang-nlu/lib/chunks.mjs',import.meta.url),own=new URL('../../wireVMTools/common/chunks.mjs',import.meta.url)
  if(!existsSync(theirs))return t.skip('soplang-nlu is not here')
  const body=u=>readFileSync(u,'utf8').match(/^export function chunksOf.*?^}\n/ms)[0]
  assert.equal(body(own),body(theirs))
})
