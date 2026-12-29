import {support} from '../index.mjs'
import {knowledgeTool,verified} from './knowledge-context.mjs'
import {valueObserver} from './value-observations.mjs'
import {attachLibrary} from './library-acts.mjs'
import {compileMenu} from './policy-contract.mjs'
import {menu} from '../profiling/frames.mjs'
import state from './state-profile.mjs'
import declarations from './effect-profile.mjs'

// Explicit SHA-256 digests of repaired catalog.json builds approved to verify
// alongside frozen starts162.zip archives without mutating archive manifests.
export const APPROVED_CATALOG_DIGESTS=new Set([
  'a5ae5096fb7c4fcea0fcb3da0bf33602d40fa5b5755e17e07e29f314d90dfe27'
])

async function readVerifiedCatalog(read,trustedDigest){
  const raw=await read('catalog.json')
  const bytes=typeof raw==='string'?new TextEncoder().encode(raw):raw
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const sha=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
  if(sha!==trustedDigest&&!APPROVED_CATALOG_DIGESTS.has(sha))throw Error('Knowledge digest mismatch')
  return JSON.parse(new TextDecoder().decode(bytes))
}

function addOptionalFields(target,source){
  if(target)for(const [key,slot] of Object.entries(source)){
    if(!slot.required&&!slot.present&&!Object.hasOwn(target,key))target[key]=structuredClone(slot)
  }
}

// Add optional outputs only to profiles that already declare their type.
// The role loader calls this same function after checking its archived profile digest.
export function extendViewSchema(profile){
  addOptionalFields(profile?.fields?.['draw.view'],state.fields['draw.view'])
  addOptionalFields(profile?.fields?.['draw.outcome'],declarations.profile.fields['draw.outcome'])
}

export async function restoreMenu(text,arm,parse,lemmatiseWord,SQL,read,tools=support,{deferFrameSchema=false}={}){
  const data=JSON.parse(text,(_,v)=>v?.__map?new Map(v.__map):v?.__set?new Set(v.__set):v)
  // A released policy can have an older copy of the document schema.
  // Merge optional drawing fields without changing the learned call menu.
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
  const knowledge=await readVerifiedCatalog(read,trusted.catalog)
  lib.lemmatiseWord=lemmatiseWord
  const provider=knowledgeTool(knowledge,SQL,read,{lemmatiseWord})
  attachLibrary(lib,provider,access,extension,tools.queries)
  lib.close=provider.close
  lib.knowledgeProvider=provider
  if(arm==='typed')lib.observeTypes=valueObserver(lib,signals,await json('types.json',knowledge.signals.digest),numeric)
  lib.config.compactDeclarations=true
  lib.config=compileMenu(lib.config,menu(host,lib),lib.profile)
  tools.install(host)
  return {host,lib,parse,tools}
}
