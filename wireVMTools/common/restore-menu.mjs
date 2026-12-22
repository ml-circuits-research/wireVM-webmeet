import {support} from '../index.mjs'
import {knowledgeTool,verified} from './knowledge-context.mjs'
import {valueObserver} from './value-observations.mjs'
import {attachLibrary} from './library-acts.mjs'
import {compileMenu} from './policy-contract.mjs'
import {menu} from '../profiling/frames.mjs'
import state from './state-profile.mjs'

// These optional document fields have no effect on the action vocabulary.
export function extendViewSchema(profile){
  const view=profile?.fields?.['draw.view']
  if(view)for(const [key,slot] of Object.entries(state.fields['draw.view'])){
    if(!slot.required&&!Object.hasOwn(view,key))view[key]=structuredClone(slot)
  }
}

export async function restoreMenu(text,arm,parse,lemmatiseWord,SQL,read,tools=support,{deferFrameSchema=false}={}){
  const data=JSON.parse(text,(_,v)=>v?.__map?new Map(v.__map):v?.__set?new Set(v.__set):v)
  // A released policy can have an older copy of the document schema.
  // Merge optional view fields without changing its learned call menu.
  extendViewSchema(data.catalog?.sessionProfile)
  extendViewSchema(data.host?.sessionProfile)
  if(!deferFrameSchema)extendViewSchema(data.initial?.profile)
  if(arm==='baseline'){
    tools.install(data.catalog)
    return {host:data.catalog,parse,tools}
  }
  if(!['typed','plain'].includes(arm))throw Error('Unknown variant')
  const {initial:lib,host,extension,numeric,access,signals,trusted}=data
  const json=async(file,h)=>JSON.parse(new TextDecoder().decode(await verified(await read(file),h)))
  const knowledge=await json('catalog.json',trusted.catalog)
  lib.lemmatiseWord=lemmatiseWord
  const provider=knowledgeTool(knowledge,SQL,read,{lemmatiseWord})
  attachLibrary(lib,provider,access,extension,tools.queries)
  lib.close=provider.close
  if(arm==='typed')lib.observeTypes=valueObserver(lib,signals,await json('types.json',knowledge.signals.digest),numeric)
  lib.config.compactDeclarations=true
  lib.config=compileMenu(lib.config,menu(host,lib),lib.profile)
  tools.install(host)
  return {host,lib,parse,tools}
}
