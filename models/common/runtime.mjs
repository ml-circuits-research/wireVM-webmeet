import {unpack} from './archive.mjs'
import {referencePolicy} from './reference-policy.mjs'
import {restoreMenu} from '../../wireVMTools/common/restore-menu.mjs'
import {support} from '../../wireVMTools/index.mjs'

// Bind the selected tool contracts and observations before opening any strategy.
export async function openRuntime({item,files,load,parse,lemmatiseWord,openSQL,tools=support,limits}){
  const [bytes,sql]=await Promise.all([load('runtime.zip'),
    item.arm==='baseline'||!tools.queries?null:openSQL()])
  const text=new TextDecoder().decode((await unpack(bytes)).get('menu'))
  const runtime=await restoreMenu(text,item.arm,parse,lemmatiseWord,sql,f=>load('knowledge/'+f),tools)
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
      return active.runtime
    }
    if(item.joint){
      const {jointRuntime}=await import('./joint.mjs')
      config.dataset=item.joint.sourceMenu
      const settings=JSON.parse(new TextDecoder().decode(await load(item.joint.settings)))
      return await jointRuntime(runtime,item,settings,limits)
    }
    config.dataset=item.dataset
    return runtime
  }catch(error){
    await runtime.lib?.close?.()
    throw error
  }
}
