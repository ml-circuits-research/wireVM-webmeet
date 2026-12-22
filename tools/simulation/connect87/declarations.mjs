// Compile the optional two-reference signature from the shared SOP declarations.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {compileState,SOPWorldInstance} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {parse} from '../../../wireVMTools/common/parser.mjs'
import legacy from '../../../wireVMTools/common/effect-profile.mjs'
const dataset=new URL('../../../../sop-llm-dataset/',import.meta.url)
const read=s=>readFileSync(new URL(s,dataset),'utf8')
const location='worlds/diagram/editor/connect/'
const {operation,arguments:args,...intent}=JSON.parse(read(location+'intents.json'))
const schema=read('schemas/diagram/tools/extensions/connect/ops.sop')
const profile=compileState([read('schemas/common/wirevm.sop'),schema],{execution:[operation]})
const rules=compileState([read('schemas/common/worlds/editor/effects.sop')],{effects:['state.effect']})
const [output,...rest]=SOPWorldInstance.fromSOP(rules,read(location+'effects.sop'))
assert(!rest.length)
const values=k=>output.slots.filter(([s])=>s===k).map(([,,v])=>v)
assert.deepEqual(values('call'),[operation])
const effect=Object.fromEntries(['must','may','many','writes'].map(k=>[k,values(k)]))
assert.deepEqual(effect,legacy.effects['tool.draw-arrow'])
assert.deepEqual(parse(read(location+'modules.sop'))[0].attrs.exports,[operation])
assert.deepEqual(Object.keys(profile.fields[operation]),args)
assert.deepEqual(profile.bases[operation],[operation,'tool.call'])
for (const key of args)assert.deepEqual(profile.fields[operation][key],legacy.profile.fields['tool.draw-find'].query)
const source='// Generated from the optional diagram SOP contract by tools/simulation/connect87/declarations.mjs.\nexport default '+
  JSON.stringify({operation,intent,fields:profile.fields[operation],bases:profile.bases[operation],effect},null,2)+'\n'
const path=new URL('../../../wireVMTools/diagram/connection-contract.mjs',import.meta.url)
if(process.argv.includes('--write'))writeFileSync(path,source)
assert.equal(readFileSync(path,'utf8'),source)
