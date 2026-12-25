// What a visitor reads when no part of a message did anything (models/common/circuit-policy.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {assembleCircuits,installCircuits,withNoted} from '../../models/common/circuit-policy.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'

const before=start(initial([]))
const failed=(error,more={})=>({session:before,decisions:1,error,response:'',calls:[],observations:[],...more})

test('where the decoder could not complete a decision and nothing else was done, the reply is a sentence',()=>{
  const r=assembleCircuits(before,[failed('Missing argument for question',{silent:true})])
  assert.equal(r.presentation.text,'I could not work out what to do with that.')
  assert.equal(r.changed,false)
})

test('a refusal in the words of a tool is said as it is',()=>{
  const r=assembleCircuits(before,[failed('The message does not ask to clear the drawing, so nothing was removed.')])
  assert.equal(r.presentation.text,'The message does not ask to clear the drawing, so nothing was removed.')
})

test('a message of one part reads the same sentence, and the decoder\'s words stay as the cause',async()=>{
  for(const words of ['Missing argument for question','Unfinished program']){
    const model={run:async()=>failed(words,{silent:true})}
    installCircuits(model,()=>({parts:[[]],original:[]}))
    const r=await model.run({},before,[])
    assert.equal(r.error,'I could not work out what to do with that.')
    assert.equal(r.cause,words)
  }
})

test('a message that only noted something in the profile is answered',()=>{
  const infer={type:'tool.profile-infer',args:{axis:'axis.steady',score:'score.2'}}
  const done={session:before,calls:[infer],receipts:[{}],observations:[],presentation:{text:''}}
  assert.equal(withNoted(done).presentation.text,'I noted that for your profile.')
  // Not where the call was refused, and never over a reply that is there.
  assert.equal(withNoted({...done,receipts:[{issue:'Refused.'}]}).presentation.text,'')
  assert.equal(withNoted({...done,presentation:{text:'I drew Ana.'}}).presentation.text,'I drew Ana.')
})
