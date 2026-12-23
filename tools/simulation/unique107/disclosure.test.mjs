import {test} from 'node:test'
import assert from 'node:assert/strict'
import {describeReceipt,summarize} from '../../../wireVMTools/common/receipts.mjs'
import {presentedReply} from '../../../models/common/committed-replies.mjs'

const disclosure={source:'the green one',id:'obj2',label:'Mill'}
const receipt={type:'tool.draw-find',status:'found',resolution:{disclosure}}
const context={evidence:()=>[]}
const response='I took “the green one” to mean Mill.'
const result=()=>({session:{current:true},response:'Mill',observations:[]})

test('a lookup discloses weak evidence even when there is no later edit',()=>{
  const output=summarize(result(),[receipt])
  assert.equal(output.response,response)
  assert.equal(presentedReply(output,context).text,response)
  assert.equal(describeReceipt({...receipt,resolution:undefined}),'')
})
test('history and presentation retain one notice and the successful change',()=>{
  const edit={type:'tool.draw-scale',status:'done',description:'Enlarged Mill.'}
  const output=summarize(result(),[receipt,edit])
  assert.equal(presentedReply(output,context).text,response+'\nEnlarged Mill.')
  assert.equal(presentedReply({...output,response:'Enlarged Mill.'},context).text,response+'\nEnlarged Mill.')
})
test('a rejected call cannot masquerade as a completed choice',()=>{
  assert(!describeReceipt({...receipt,issue:'Rejected'}).includes('Mill'))
})
