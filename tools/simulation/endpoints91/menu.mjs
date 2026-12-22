// Freeze the actual train-time menu and prove the opt-in extension against
// the original catalog. No weights or text analysis are needed.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policy} from '../arms.mjs'
import {encoder} from '../../context/encode.mjs'
import {endpointDigest} from '../../../wireVMTools/diagram/endpoint-menu.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed',tools:withAcknowledgement})
try{
  Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,
    partialResults:true,endpointHints:true,composeKnowledge:true})
  runtime.inputCondition='input4'
  const active=await policy(runtime,'frozen')
  const {classes,public:values}=active.lib.config
  const menu=encoder(active).header.config
  const catalog=values.map(({id,type})=>({id,type}))
  const body=JSON.stringify({menu,classes,catalog,endpointDigest})+'\n'
  const lineage=new URL('../../../tests/lineage/simulation/',import.meta.url)
  const original=JSON.parse(readFileSync(new URL('coverage/classes.json',lineage)))
  assert.deepEqual(original.classes,classes)
  assert.deepEqual(original.catalog,catalog)
  assert.notEqual(original.dataset,menu.dataset)
  const dest=new URL('endpoints91/menu.json',lineage)
  if(process.argv.includes('--write')&&!existsSync(dest))writeFileSync(dest,body,{flag:'wx'})
  assert.equal(readFileSync(dest,'utf8'),body)
  console.log({dataset:menu.dataset,menu:createHash('sha256').update(body).digest('hex')})
}finally{runtime.lib.close()}
