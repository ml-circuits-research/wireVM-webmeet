import {unpack} from './archive.mjs'
import {referencePolicy} from './reference-policy.mjs'
import {extendViewSchema,restoreMenu} from '../../wireVMTools/common/restore-menu.mjs'
import {support} from '../../wireVMTools/index.mjs'

// Bind the selected tool contracts and observations before opening any strategy.
export async function openRuntime({item,files,load,parse,lemmatiseWord,openSQL,tools=support,limits}){
  const [bytes,sql]=await Promise.all([load('runtime.zip'),
    item.arm==='baseline'||!tools.queries?null:openSQL()])
  const text=new TextDecoder().decode((await unpack(bytes)).get('menu'))
  const runtime=await restoreMenu(text,item.arm,parse,lemmatiseWord,sql,f=>load('knowledge/'+f),tools,
    {deferFrameSchema:!!item.roleOptions})
  try{
    const config=runtime.lib?.config??runtime.host
    if(item.variant){
      const hash=files[item.name+'.zip']
      const name=item.variant+'-'+item.mode
      if(!['linked','twice'].includes(item.variant)||item.arm!=='typed'||
        ![name,name+'-'+hash.slice(0,12)].includes(item.name)||!runtime.lib?.observeTypes||config.ops.length!==67)
        throw Error('Incompatible linked policy or menu')
    }
    if(item.roleOptions){
      const options=item.roleOptions
      if(options.arm!=='roles'||item.arm!=='typed'||item.variant!=='twice'||
         options.packDigest!==files['role-observations.json'])throw Error('Incorrect observation pack')
      const active=await referencePolicy(runtime,{...options,pack:await load('role-observations.json')})
      if(active.version.dataset!==item.dataset)throw Error('Observation contract mismatch')
      // The checkpoint digest includes its archived frame schema. Extend only
      // optional output fields after validating that original contract.
      extendViewSchema(active.runtime.lib.profile)
      return active.runtime
    }
    if(item.joint){
      const {jointRuntime}=await import('./joint.mjs')
      config.dataset=item.joint.sourceMenu
      const settings=JSON.parse(new TextDecoder().decode(await load(item.joint.settings)))
      // A release may name the terms by which the profile tool scores more dimensions of an answer.
      if(item.joint.terms)settings.terms=JSON.parse(new TextDecoder().decode(await load(item.joint.terms)))
      // And the dimensions that go together, by which it moves the ones that go with a scored one.
      if(item.joint.links)settings.links=JSON.parse(new TextDecoder().decode(await load(item.joint.links)))
      return await jointRuntime(runtime,item,settings,limits)
    }
    config.dataset=item.dataset
    return runtime
  }catch(error){
    await runtime.lib?.close?.()
    throw error
  }
}
