import assert from 'node:assert/strict'
import {test} from 'node:test'
import {wire,atom,str,ref} from '../../../wireVMTools/common/wires.mjs'
import {inspect} from './audit.mjs'

// Enumerate all offset vectors on a three-branch SOP fixture. Any accepted
// partition must be precisely the requested one. No replacement boundaries.
const noun=id=>wire(id,'syntax.nominal',str('head',id))
const command=(id,object)=>wire(id,'syntax.clause',atom('form','imperative'),str('verb',id),ref('complement',object))
const rows=[command('v','a'),noun('a'),command('w','b'),noun('b'),
  wire('j','syntax.coordination',ref('conjunct','v'),ref('conjunct','w'),ref('conjunct','x'),str('conjunction','j')),
  command('x','c'),noun('c')]
rows.sourceOrder=rows.map(({id},i)=>({first:i,last:i,wires:[id],value:id}))

for(const mode of ['tight','shared'])test('all vectors on three linked clauses in '+mode,()=>{
  let triples=0
  for(let bits=0;bits<64;bits++){
    const cuts=Array.from({length:6},(_,i)=>i+1).filter(i=>bits&(1<<(i-1)))
    const result=inspect([rows],cuts,mode)
    assert.deepEqual(result.cuts,cuts)
    if(!result.accepted)continue
    assert.deepEqual(result.spans.map(s=>s.start),[0,...cuts])
    if(result.parts.length===3)triples++
  }
  assert(triples>=2)
})

test('a shared lexical wire can support a neighbor but cannot span three parts',()=>{
  const pred=wire('v','syntax.clause',atom('form','imperative'),str('verb','V'),str('modifier','M'),
    str('modifier','Q'),ref('complement','a'),ref('complement','b'),ref('complement','c'))
  const input=[pred,noun('a'),noun('b'),noun('c')]
  input.sourceOrder=['V','a','M','b','Q','c'].map((value,i)=>({
    first:i,last:i,value,wires:[i%2?value:'v']}))
  const adjacent=inspect([input],[2],'shared')
  assert.deepEqual(adjacent.spans.map(s=>s.support),[[2,4],[0]])
  assert.equal(inspect([input],[2,4],'shared').accepted,false)
  assert.equal(inspect([input],[2],'tight').accepted,false)
})
