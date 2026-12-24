// Compile the tools that version 8 of execution appends to the menu, from their SOP declarations in the dataset:
// node tools/extensions.mjs --write. Without --write it checks that the generated file is up to date.
// Their order here is their order at the tail of the menu and never changes: a fitted archive holds a row for each.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {compileState,SOPWorldInstance} from '../wireVMTools/common/sop-world-instance.mjs'
import {parse} from '../wireVMTools/common/parser.mjs'
const dataset=new URL('../../sop-llm-dataset/',import.meta.url)
const read=s=>readFileSync(new URL(s,dataset),'utf8')
const names=['links','sketch','discussion']
const rules=compileState([read('schemas/common/worlds/editor/effects.sop')],{effects:['state.effect']})
const contracts=names.map(name=>{
  const location='worlds/diagram/editor/'+name+'/'
  const {operation,arguments:args,...intent}=JSON.parse(read(location+'intents.json'))
  assert.equal(operation,'tool.draw-'+name)
  const profile=compileState([read('schemas/common/wirevm.sop'),read('schemas/diagram/tools/extensions/'+name+'/ops.sop')],{execution:[operation]})
  const [output,...rest]=SOPWorldInstance.fromSOP(rules,read(location+'effects.sop'))
  assert(!rest.length)
  const values=k=>output.slots.filter(([s])=>s===k).map(([,,v])=>v)
  assert.deepEqual(values('call'),[operation])
  assert.deepEqual(parse(read(location+'modules.sop'))[0].attrs.exports,[operation])
  assert.deepEqual(Object.keys(profile.fields[operation]),args)
  assert.deepEqual(profile.bases[operation],[operation,'tool.call'])
  const family=JSON.parse(read(location+'families.json')).tool
  assert(family.purpose&&family.alternatives&&family.owners.includes('drawing'))
  return {name,operation,intent,fields:profile.fields[operation],bases:profile.bases[operation],
    effect:Object.fromEntries(['must','may','many','writes'].map(k=>[k,values(k)]))}
})
const source='// Generated from the SOP declarations of the dataset by tools/extensions.mjs.\nexport default '+
  JSON.stringify(contracts,null,2)+'\n'
const path=new URL('../wireVMTools/diagram/extension-contracts.mjs',import.meta.url)
if(process.argv.includes('--write'))writeFileSync(path,source)
assert.equal(readFileSync(path,'utf8'),source)
console.log('Verified '+contracts.length+' extension tools.')
