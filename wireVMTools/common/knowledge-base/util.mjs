// Internal helpers for knowledge-base: SOP record parsing, indexing, and safe domain queries.
// Never leak SQLite or SOP syntax outside wireVMTools/common/knowledge-base/.
// Browser-bundleable: zero node: imports, zero regex literals.
import {parse,readValue} from '../parser.mjs'
import {normKey,parseNumberStr,stripLeading,singularizeSimple} from '../grounded-context/schema.mjs'

export {normKey,parseNumberStr,stripLeading,singularizeSimple}

export function parseSopRecord(sop){
  const [w]=parse(sop,{ordered:true})
  if(!w)return null
  const fields=new Map()
  for(const [k,tok] of w.slots){
    const {kind,v}=readValue(tok)
    if(kind==='var')continue
    if(!fields.has(k))fields.set(k,[])
    fields.get(k).push(v)
  }
  const one=k=>fields.get(k)?.[0]??null
  const many=k=>fields.get(k)??[]
  return {id:w.id,type:w.type,one,many}
}

export function addToIndex(map,key,val){
  const k=normKey(key)
  if(!k)return
  if(!map.has(k))map.set(k,[])
  map.get(k).push(val)
}

export function foldSpelling(word){
  const w=normKey(word)
  if(w.length>=5&&w.endsWith('tre'))return w.slice(0,-3)+'ter'
  if(w.length>=6&&w.endsWith('tres'))return w.slice(0,-4)+'ters'
  if(w.length>=5&&w.endsWith('ter'))return w.slice(0,-3)+'tre'
  if(w.length>=6&&w.endsWith('ters'))return w.slice(0,-4)+'tres'
  return w
}

export function ukUnitSpelling(word){
  const w=normKey(word)
  if(w.length>=5&&w.endsWith('ter'))return w.slice(0,-3)+'tre'
  if(w.length>=6&&w.endsWith('ters'))return w.slice(0,-4)+'tres'
  if(w==='liter')return 'litre'
  if(w==='liters')return 'litres'
  return w
}

export async function safeQueryDomain(provider,domain,sql,params=[],shardIndex=null){
  if(!provider||typeof provider.queryDomain!=='function')return []
  if(!Array.isArray(provider.domains)||!provider.domains.includes(domain))return []
  try{
    return await provider.queryDomain(domain,sql,params,shardIndex)
  }catch{
    return []
  }
}

export function stripLeadingWith(raw,leadingSet){
  const parts=String(raw??'').trim().split(' ').filter(Boolean)
  let i=0
  while(i<parts.length-1&&leadingSet.has(parts[i].toLowerCase()))i++
  return parts.slice(i).join(' ')
}

export function uniqueStrings(list){
  const out=[],seen=new Set()
  for(const item of list){
    const s=String(item??'').trim()
    if(!s)continue
    const k=normKey(s)
    if(!k||seen.has(k))continue
    seen.add(k)
    out.push(s)
  }
  return out
}

export function isDigitsOnly(s){
  if(!s||!s.length)return false
  for(let i=0;i<s.length;i++){
    const c=s.charCodeAt(i)
    if(c<48||c>57)return false
  }
  return true
}

export function asciiWords(raw){
  const s=String(raw??'').toLowerCase()
  const out=[]
  let cur=''
  for(let i=0;i<s.length;i++){
    const ch=s[i]
    const c=ch.charCodeAt(0)
    const isAlnum=(c>=97&&c<=122)||(c>=48&&c<=57)||ch==='_'
    if(isAlnum)cur+=ch
    else if(cur){out.push(cur);cur=''}
  }
  if(cur)out.push(cur)
  return out
}
