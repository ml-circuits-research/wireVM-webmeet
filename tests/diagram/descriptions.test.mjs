import test from 'node:test'
import assert from 'node:assert/strict'
import {description} from '../../wireVMTools/diagram/description.mjs'

test('a title can introduce paths, shared nodes and feedback loops',()=>{
  const graph=description('Draw a diagram of our ordering workflow. Cart sends items to Checkout. Checkout calls Shipping.')
  assert.deepEqual(graph.edges,[['Cart','Checkout'],['Checkout','Shipping']])
  const fork=description('Draw a maintenance process: Read -> Route -> Save and Route -> Retry -> Read.')
  assert.deepEqual(fork.edges,[['Read','Route'],['Route','Save'],['Route','Retry'],['Retry','Read']])
  assert.deepEqual(fork.labels,['Read','Route','Save','Retry'])
})
test('quoted names protect conjunctions and punctuation, multiple sources remain distinct',()=>{
  const step=description('Draw a flow: "Research and Development" and "Print, Inc." -> Review -> Done.')
  assert.deepEqual(step.edges,[['Research and Development','Review'],['Print, Inc.','Review'],['Review','Done']])
  assert.equal(description('I like to draw maps with friends.'),null)
  assert.equal(description('How do I get to work?'),null)
  assert.equal(description('Draw a pipeline: Input -> Output -> Output.').kind,'incomplete')
})
