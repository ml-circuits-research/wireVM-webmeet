// Offline construction from the original joint catalog and endpoint mask.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {bundle,encodeCircuit,seed} from '../../../models/common/encoder.mjs'
import {space} from '../../../models/common/space.mjs'
import {ref,wire} from '../../../wireVMTools/common/wires.mjs'
import {endpointDigest} from '../../../wireVMTools/diagram/endpoint-menu.mjs'
import {contract,introduce,operation,version} from './relation.mjs'
import {digest,hash,json,lineage,read} from './source.mjs'

export function fixtures(){
  const legacy=json(lineage+'coverage/classes.json')
  const path=lineage+'endpoints91/menu.json'
  assert.equal(hash(read(path)),'dbecfd85b8b9349140704c5a8def707027d9a86aad21905acf5364f76759852e')
  const prior=json(path)
  assert.equal(prior.endpointDigest,endpointDigest)
  const {catalog}=prior
  assert.deepEqual(catalog,legacy.catalog)
  assert.deepEqual(prior.classes,legacy.classes)
  const baseline=json('runs/mass38/order74-A-opus/input4.json').menu
  const old=structuredClone(prior.menu)
  const op=old.ops.indexOf(operation),v=prior.classes.indexOf('vm.value')
  assert.deepEqual(old.slots[op],['from','to'])
  const originalMask=old.currentSlots
  delete old.currentSlots
  assert.deepEqual(originalMask,old.domain.map((row,i)=>row.map((_,j)=>i===op&&j<2)))
  for(const slot of [0,1]){
    assert(old.domain[op][slot][v])
    old.domain[op][slot][v]=false
  }
  old.dataset=baseline.dataset
  assert.deepEqual(old,baseline)
  const checks={version,previous:baseline.dataset,endpointDigest,
    core:hash(read('tools/simulation/relation107/relation.mjs')),
    declarations:digest([contract.profile.fields[introduce],contract.profile.fields[operation],contract.effects])}
  const menu={...prior.menu,dataset:digest(checks),classes:[...prior.classes,introduce],
    domain:prior.menu.domain.map((row,i)=>row.map((bits,j)=>[...bits,i===op&&j<2]))}
  const role=seed('r'+JSON.stringify([introduce,'name','ref',0]))
  // Linked features depend on the address namespace only. One code serves
  // all live names, with a separate edge to each actual literal address.
  const config={...menu,public:catalog}
  const sample=[wire('v','vm.value'),wire('new.v',introduce,ref('name','v'))]
  const encoder=encodeCircuit(config,[],sample)
  const {linked:features,edges}=space(config)(encoder.features[1])
  assert.deepEqual(edges,[[catalog.length,role]])
  assert.equal(features.length,5)
  const vector=bundle(features,menu.dim)
  assert(vector.every(v=>Number.isInteger(v)&&Math.abs(v)<=127))
  return {menu,baseline,catalog,checks,role,symbol:{features,
    vector:Buffer.from(Int8Array.from(vector).buffer).toString('base64')}}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const assets=fixtures()
  const text=JSON.stringify(assets)+'\n'
  if(process.argv[2]==='--check')console.log({dataset:assets.menu.dataset,role:assets.role,sha256:hash(text)})
  else process.stdout.write(text)
}
