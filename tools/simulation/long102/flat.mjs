// The archived exchange exporter wrote SOP as a single line. Use the training
// decoder and require an exact typed round trip before calling validateSyntax.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {sentences} from '../../../models/common/training/translate.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'
for await(const line of createInterface({input:process.stdin})){
  const syntax=JSON.parse(line)
  const original=sentences(syntax)
  assert.equal(original.length,1)
  const canonical=original[0].map(serialize).join('\n')
  assert.deepEqual(sentences(canonical),original)
  process.stdout.write(JSON.stringify(canonical)+'\n')
}
