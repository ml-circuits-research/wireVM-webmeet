import test from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {request,evidence} from '../../wireVMTools/common/inference.mjs'
import {get,all,wire,ref,atom,str} from '../../wireVMTools/common/wires.mjs'
import {nextRead} from '../../wireVMTools/common/read-goal.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {runtime} from '../common/fixture.mjs'

// Both deployed readers produce this topology. Vary the original wire IDs to
// exercise role resolution rather than a positional sentence match.
function reading(subject,verb='is',wh='What'){
  const parts=subject.split(' '),head=parts.pop()
  return [[wire('q','syntax.nominal',str('head',wh)),
    wire('ask','syntax.clause',atom('form','interrogative'),str('verb',verb),ref('complement','q'),ref('subject','x')),
    wire('x','syntax.nominal',...parts.map(s=>str('dependent',s)),str('head',head))]]
}
const noGuess={begin(){throw Error('ordinary policy')}}
const state=()=>start(initial([['Server','blue']]))
const run=(syntax,rt=runtime,s=state())=>request(rt,s,syntax,'Unrelated raw text').predict(noGuess)

for(const mode of ['wireVSS','toolVSS'])test(mode+' resolves public identity with direct record proofs',async t=>{
  const {runtime,model}=await openModel(mode)
  t.after(()=>runtime.lib.close())
  const before=state()
  for(const [name,expected] of [
    ['Paris','Paris is the capital of France.'],
    ['Tokyo','Tokyo is the capital of Japan.'],
    ['New Delhi','New Delhi is the capital of India.'],
    ['France','France is a country. Its capital is Paris.']
  ]){
    const result=await model.run(runtime,before,reading(name),'What is '+name+'?')
    assert.ifError(result.error)
    assert.ok(result.response.startsWith(expected),result.response)
    assert.ok(evidence(result).some(source=>source.includes('natural-earth')))
    assert.deepEqual(result.session.world.journal,[])
    assert.deepEqual(result.session.scene,before.scene)
    assert.equal(result.session.index,2)
    assert.deepEqual(result.calls.map(c=>c.type),['tool.knowledge-find','tool.knowledge-get'])
    const answer=result.observations.at(-1)
    for(const proof of all(answer,'proof')){
      const row=result.observations.find(w=>w.id===proof)
      assert.equal(row.type,'knowledge.fact')
      assert.equal(get(row,'field'),result.calls[1].args.field)
      assert.ok(get(row,'source'))
    }
  }
})

test('noun senses are scoped to one turn and unrelated raw text cannot override the subject',async()=>{
  const results=await Promise.all([run(reading('a hen')),run(reading('an atom')),run(reading('cats','are')),run(reading('the moon'))])
  for(const [i,match] of [/adult female chicken/i,/element/i,/feline mammal/i,/satellite/i].entries()){
    assert.ifError(results[i].error)
    assert.match(results[i].response,match)
    assert.match(results[i].response,/wordnet 3\.1/)
  }
  assert.equal(runtime.lib.mem.has('kb.noun-gloss'),false)
})

test('personal, relational and non-interrogative requests stay with the ordinary policy',async()=>{
  const relational=reading('the capital')
  relational[0].push(wire('of','syntax.relation',str('marker','of'),ref('from','x'),ref('to','y')),wire('y','syntax.nominal',str('head','France')))
  const statement=reading('Paris')
  statement[0][1].slots[0]=atom('form','declarative')
  for(const syntax of [reading('my name'),reading('your cat'),reading('this'),reading('Paris','is','Who'),statement,relational]){
    assert.equal((await run(syntax)).error,'ordinary policy')
  }
})

test('unavailable records cannot become personal guesses',async()=>{
  const s=state()
  const result=await run(reading('Zzunverified'),runtime,s)
  assert.match(result.error,/could not verify/)
  assert.equal(result.session,s)
  assert.equal(result.observations.some(w=>w.type==='knowledge.answer'),false)
})

test('a city marker alone cannot establish a capital relation',async()=>{
  const {lib}=runtime
  const library={...lib.library,async find(...args){
    const found=await lib.library.find(...args)
    const results=found.results.filter(w=>get(w,'field')!=='kb.capital')
    return {...found,results}
  }}
  const result=await run(reading('Paris'),{...runtime,lib:{...lib,library}})
  assert.ifError(result.error)
  assert.match(result.response,/Paris is a city in France/)
  assert.doesNotMatch(result.response,/is the capital/)
  assert.equal(result.calls.at(-1).args.field,'kb.country')
})

test('read planning follows required effects, skips existing observations and excludes mutations',()=>{
  const input=wire('q','question'),batch=wire('r','records')
  const tx={mem:new Map([[input.id,input]]),published:[]}
  const bindings=new Map([[input.type,input]])
  const goal={wanted:'description',bind:()=>bindings}
  const contract=(must,writes=[])=>({must:[must],writes})
  const menu=name=>({config:{ops:[null,'update',name,'present'],types:[{},{query:'question'},{subject:'question'},{result:'records'}]},
    effects:{update:contract('description',['memory']),[name]:contract('records'),present:contract('description')}})
  for(const name of ['read','alternative']){
    assert.deepEqual(nextRead(menu(name),goal,tx),{type:name,args:{subject:'q'}})
  }
  tx.mem.set(batch.id,batch)
  tx.published.push(batch)
  bindings.set(batch.type,batch)
  assert.deepEqual(nextRead(menu('read'),goal,tx),{type:'present',args:{result:'r'}})
})
