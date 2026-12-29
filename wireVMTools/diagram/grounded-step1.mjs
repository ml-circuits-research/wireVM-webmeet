// Step 1 tool consumers for prepared inferred-context (owner decision, 29 December 2026).
// Pure helpers reading scope.inferred / context.inferred only; never pick a tool or add a call.
const fold=v=>String(v??'').trim().toLowerCase()

export function sourcePhrase(src){
  if(src==='public')return 'from my records'
  if(src==='board')return 'from the drawing'
  if(src==='told')return 'from what you told me'
  if(src==='profile')return 'from your profile'
  if(src==='commonsense')return 'from commonsense'
  return src?'from '+src:''
}

export function setProvenance(set){
  if(!set)return ''
  const parts=[]
  if(set.axis)parts.push('by '+set.axis)
  else if(set.unit)parts.push('in '+set.unit)
  const src=sourcePhrase(set.source)
  if(src)parts.push(src)
  return parts.join(', ')
}

export function appendProvenance(line,note){
  if(!line||!note)return line
  const trimmed=String(line).trim()
  if(trimmed.endsWith('.'))return trimmed.slice(0,-1)+' ('+note+').'
  return trimmed+' ('+note+').'
}

export function spanHit(inferred,spanLabel){
  if(!inferred||typeof inferred.forSpan!=='function')return null
  if(typeof spanLabel!=='string'||!spanLabel.trim())return null
  return inferred.forSpan(spanLabel)??null
}

export function groundedNode(inferred,a,rawName,scene){
  if(!inferred||a?.series)return null
  const candidates=[]
  if(typeof rawName==='string'&&rawName.trim())candidates.push(rawName.trim())
  if(typeof a?.name==='string'&&a.name.trim()&&fold(a.name)!==fold(rawName))candidates.push(a.name.trim())
  for(const span of candidates){
    const hit=spanHit(inferred,span)
    if(!hit)continue
    if(hit.nothing){
      const label=hit.nothing.spanLabel||span
      return {
        kind:'nothing',
        reason:hit.nothing.reason||'no-match',
        source:hit.nothing.source||'',
        detail:hit.nothing.detail||'I found nothing on record for “'+label+'”.'
      }
    }
    if(hit.set&&Array.isArray(hit.set.items)&&hit.set.items.length){
      const unique=[]
      const seen=new Set()
      for(const item of hit.set.items){
        const clean=String(item??'').trim()
        const key=fold(clean)
        if(!clean||seen.has(key))continue
        seen.add(key)
        unique.push(clean)
      }
      if(!unique.length)continue
      const nodes=Array.isArray(scene?.objects)?scene.objects.filter(o=>o.kind==='node'):[]
      const existingIds=[]
      const freshItems=[]
      for(const name of unique){
        const found=nodes.find(o=>fold(o.label)===fold(name))
        if(found)existingIds.push(found.id)
        else freshItems.push(name)
      }
      const provenance=setProvenance(hit.set)
      if(!freshItems.length&&existingIds.length){
        return {kind:'existing',items:unique,existingIds,set:hit.set,provenance}
      }
      return {kind:'series',items:freshItems,skippedExisting:existingIds,set:hit.set,provenance}
    }
  }
  return null
}

export function groundedLookup(inferred,query,scene){
  if(!inferred||typeof query!=='string'||!query.trim())return null
  const hit=spanHit(inferred,query)
  if(!hit)return null
  if(hit.set&&Array.isArray(hit.set.boardIds)&&hit.set.boardIds.length){
    const present=Array.isArray(scene?.objects)?new Set(scene.objects.map(o=>o.id)):null
    const ids=present?hit.set.boardIds.filter(id=>present.has(id)):[...hit.set.boardIds]
    const unique=[...new Set(ids)]
    if(unique.length){
      return {
        status:'found',
        objects:unique,
        basis:unique.map(()=>'inferred'),
        reason:hit.set.summary||'matched prepared set',
        set:hit.set
      }
    }
  }
  if(hit.nothing){
    return {
      status:'missing',
      objects:[],
      basis:[],
      reason:hit.nothing.detail||hit.nothing.reason||'nothing found in prepared context',
      nothing:hit.nothing
    }
  }
  return null
}
