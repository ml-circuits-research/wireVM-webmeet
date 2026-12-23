// Re-serialize only the archived typed drawing calls. This checks a JavaScript
// prototype difference. No message, board, command rewrite or new label is used.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
for await(const line of createInterface({input:process.stdin})){
  const calls=parseProgram(JSON.parse(line))
  assert(calls.length&&calls.every(c=>c.type.startsWith('tool.draw-')))
  assert(calls.every(c=>Object.getPrototypeOf(c.args)===null))
  const json=JSON.stringify(calls)
  assert.equal(JSON.stringify(structuredClone(calls)),json)
  assert.deepEqual(structuredClone(calls),JSON.parse(json))
  assert.notDeepEqual(calls,structuredClone(calls))
  process.stdout.write(json+'\n')
}
