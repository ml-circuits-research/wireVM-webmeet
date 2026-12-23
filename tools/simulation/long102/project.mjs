// Compare packed current-turn values to the same stored SOP under the live projection.
// No syntax inference, policy, editor execution or benchmark access.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {validateSyntax,parseCircuit} from '../../../../soplang-nlu/lib/syntax.mjs'
import {sourceOrder} from '../../../../soplang-nlu/lib/source-order.mjs'
import {perception,reading,get} from '../../../wireVMTools/common/wires.mjs'
import {seed} from '../../../models/common/encoder.mjs'
import {unpack} from '../../../models/common/archive.mjs'

const body=readFileSync(new URL('../../../../nlu-demo/docs/model-comparison/build/runtime.zip',import.meta.url))
const menu=JSON.parse(new TextDecoder().decode((await unpack(Uint8Array.from(body).buffer)).get('menu')))
const config={...menu.host,nominalSpans:true,sourceOrder:true}
function project({say,syntax,order}){
  const check=validateSyntax(say.trim(),syntax)
  if(!check.valid)return {error:'storedSyntaxInvalid',findings:check.findings.map(f=>f.code)}
  const coordinates=sourceOrder(say.trim(),{check})
  if(order)assert.deepEqual(coordinates,order)
  const graph=reading(parseCircuit,syntax,coordinates)
  const encode=host=>perception(host,[graph],0).filter(w=>w.type==='vm.value').map(w=>seed('v'+get(w,'text')))
  const ordered=encode(config)
  assert.equal(new Set(ordered).size,ordered.length,'duplicate value or fingerprint collision')
  return {ordered,legacy:encode({...config,sourceOrder:false})}
}
for await(const line of createInterface({input:process.stdin})){
  const row=JSON.parse(line)
  let result
  try{result=project(row)}
  catch(error){result={error:'projectionFailed',detail:String(error.message).split('\n')[0].slice(0,200)}}
  process.stdout.write(JSON.stringify(result)+'\n')
}
