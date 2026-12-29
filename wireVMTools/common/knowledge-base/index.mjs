// Unified KnowledgeBase (`kb`) component hiding all storage/parsing/SQLite/SOP details
// behind clean semantic business APIs. Cached per knowledge provider via WeakMap with
// lazy per-domain loading so cold start only loads domains relevant to the current tokens.
// Browser-bundleable: zero node: imports, zero regex literals.
import {loadDefaultCommonsense,emptyCommonsense} from '../../misc/reasoning/commonsense.mjs'
import {normKey,safeQueryDomain} from './util.mjs'
import {
  loadPlacesIndex,loadBioIndex,loadGeneralIndex,loadTaxonomyIndex,loadBasicsIndex,loadDesignIndex,
  createEntityHelpers
} from './entities.mjs'
import {createLexicalHelpers} from './lexical.mjs'
import {createQueryHelpers} from './queries.mjs'
import * as grammar from './grammar.mjs'

export {grammar}

const ALL_INDEX_DOMAINS=Object.freeze(['places','biography','general','taxonomy','basics','design'])
const DOMAIN_KEY=Object.freeze({
  places:'places',
  biography:'bio',
  general:'general',
  taxonomy:'taxonomy',
  basics:'basics',
  design:'design'
})
const DOMAIN_LOADERS=Object.freeze({
  places:loadPlacesIndex,
  biography:loadBioIndex,
  general:loadGeneralIndex,
  taxonomy:loadTaxonomyIndex,
  basics:loadBasicsIndex,
  design:loadDesignIndex
})
const DOMAIN_SHARD=Object.freeze({
  places:2,
  biography:0,
  general:0,
  taxonomy:0,
  basics:0,
  design:0
})

const PROVIDER_CACHE=new WeakMap()
let activeKb=null

export function getActiveKnowledgeBase(){
  return activeKb
}

function getProviderState(provider){
  let st=PROVIDER_CACHE.get(provider)
  if(!st){
    st={
      availableDomains:new Set(provider?.domains??[]),
      loaded:{places:null,bio:null,general:null,taxonomy:null,basics:null,design:null,langCache:new Map()},
      attempted:new Set(),
      probedTokens:new Set(),
      inflight:new Map()
    }
    PROVIDER_CACHE.set(provider,st)
  }
  return st
}

function linkPlacesAndBasics(loaded){
  if(!loaded.places||!loaded.basics)return
  for(const c of loaded.places.countries){
    if(!c.currencyCode){
      const byName=loaded.basics.currenciesByCountry.get(normKey(c.name))?.[0]
      const byIso2=c.iso2?loaded.basics.currenciesByIso2.get(c.iso2):null
      const hit=byName??byIso2
      if(hit){
        c.currencyCode=hit.code||c.currencyCode
        c.currencyName=hit.name||c.currencyName
      }
    }
  }
}

async function ensureProviderDomains(provider,domains){
  const st=getProviderState(provider)
  const wanted=[]
  for(const d of domains){
    if(!ALL_INDEX_DOMAINS.includes(d))continue
    if(!st.availableDomains.has(d))continue
    if(st.attempted.has(d))continue
    if(st.inflight.has(d)){wanted.push(st.inflight.get(d));continue}
    const p=(async()=>{
      try{
        const val=await DOMAIN_LOADERS[d](provider)
        st.loaded[DOMAIN_KEY[d]]=val??null
      }catch{
        st.loaded[DOMAIN_KEY[d]]=null
      }finally{
        st.attempted.add(d)
        st.inflight.delete(d)
      }
    })()
    st.inflight.set(d,p)
    wanted.push(p)
  }
  if(wanted.length)await Promise.all(wanted)
  linkPlacesAndBasics(st.loaded)
  return st.loaded
}

function probeKeysFromTokens(tokens){
  const out=new Set()
  const normList=[]
  for(const raw of (tokens??[])){
    const k=normKey(raw)
    if(!k||k.length>48)continue
    normList.push(k)
    out.add(k)
    if(k.endsWith('ies')&&k.length>4)out.add(k.slice(0,-3)+'y')
    else if(k.endsWith('s')&&k.length>3&&!k.endsWith('ss')&&!k.endsWith('us')&&!k.endsWith('is'))out.add(k.slice(0,-1))
    if(k.endsWith('es')&&k.length>4)out.add(k.slice(0,-2))
  }
  // Include adjacent bigrams for multi-word entity names ("Charles Darwin", "polar bear", "sea animal").
  for(let i=0;i+1<normList.length;i++){
    const pair=normList[i]+' '+normList[i+1]
    if(pair.length<=48)out.add(pair)
  }
  return [...out]
}

const BIO_NAMING_CUES=new Set(['called','named','titled','labelled','labeled'])

function midSentenceProperNames(tokens){
  const out=[]
  for(let i=1;i<(tokens?.length??0);i++){
    const raw=String(tokens[i]??'').trim()
    const prev=normKey(tokens[i-1]??'')
    if(BIO_NAMING_CUES.has(prev))continue
    if(raw.length>=3&&raw[0]!==raw[0].toLowerCase()&&raw[0]===raw[0].toUpperCase()){
      const k=normKey(raw)
      if(k&&!k.includes(' '))out.push(k)
    }
  }
  return [...new Set(out)]
}

async function detectDomainsForTokens(provider,tokens){
  const st=getProviderState(provider)
  const keys=probeKeysFromTokens(tokens)
  if(!keys.length)return []
  // Check indexed term tables cheaply (no full shard decompression into JS objects) for unloaded domains.
  const slice=keys.slice(0,120)
  for(const k of slice)st.probedTokens.add(k)
  const placeholders=slice.map(()=>'?').join(',')
  const sql='SELECT 1 AS hit FROM term WHERE key IN ('+placeholders+') LIMIT 1'
  const properNames=midSentenceProperNames(tokens)
  const needed=[]
  const checks=ALL_INDEX_DOMAINS.filter(d=>st.availableDomains.has(d)&&!st.attempted.has(d)).map(async d=>{
    // Basics is tiny (~10ms / 0.7MB) and carries comparatives, units, and durations used across queries.
    if(d==='basics'){needed.push(d);return}
    const rows=await safeQueryDomain(provider,d,sql,slice,DOMAIN_SHARD[d])
    if(rows.length){needed.push(d);return}
    // biography-0 indexes full names ("isaac newton"), not standalone surnames ("newton").
    // Only load biography lazily if a mid-sentence proper name (not preceded by a naming cue
    // and not already found in places) is present.
    if(d==='biography'&&properNames.length){
      const pPh=properNames.map(()=>'?').join(',')
      const pRows=await safeQueryDomain(provider,'places','SELECT DISTINCT key FROM term WHERE key IN ('+pPh+')',properNames,DOMAIN_SHARD.places)
      const inPlaces=new Set(pRows.map(r=>normKey(r.key)))
      const unmatched=properNames.filter(n=>!inPlaces.has(n))
      if(unmatched.length){
        // Fast check against biography-0 suffix using LIMIT 1 only for unmatched proper names.
        for(const nm of unmatched.slice(0,4)){
          const bioHit=await safeQueryDomain(provider,'biography','SELECT 1 AS hit FROM term WHERE key LIKE ? LIMIT 1',['% '+nm],DOMAIN_SHARD.biography)
          if(bioHit.length){needed.push(d);break}
        }
      }
    }
  })
  await Promise.all(checks)
  return needed
}

function buildKb({provider,indexes,commonsense,lemmaFn}){
  const stateRef=provider?getProviderState(provider):null
  const getIdx=()=>stateRef?stateRef.loaded:indexes
  const cur=getIdx()
  const comparatives=cur.basics?.comparatives??new Map()

  const makeView=()=>{
    const idx=getIdx()
    const entities=createEntityHelpers({
      places:idx.places,bio:idx.bio,general:idx.general,
      taxonomy:idx.taxonomy,basics:idx.basics,commonsense
    })
    const ancestorSet=(name,maxHops=3)=>{
      const start=normKey(name)
      const out=new Set(start?[start]:[])
      if(!start||!idx.taxonomy?.parents)return out
      const queue=[{k:start,d:0}]
      while(queue.length){
        const {k,d}=queue.shift()
        if(d>=maxHops)continue
        for(const p of (idx.taxonomy.parents.get(k)??[])){
          if(p.dimension&&p.dimension!=='kind')continue
          const pk=normKey(p.isA)
          if(!pk||out.has(pk))continue
          out.add(pk)
          queue.push({k:pk,d:d+1})
        }
      }
      return out
    }
    const lexical=createLexicalHelpers({
      provider,langCache:idx.langCache,general:idx.general,
      taxonomy:idx.taxonomy,basics:idx.basics,commonsense,lemmaFn,ancestorSet
    })
    const queries=createQueryHelpers({
      places:idx.places,bio:idx.bio,general:idx.general,
      taxonomy:idx.taxonomy,design:idx.design,commonsense,entities,lexical
    })
    return {idx,entities,lexical,queries}
  }

  let view=makeView()
  const loadedDomains=()=>stateRef
    ?ALL_INDEX_DOMAINS.filter(d=>stateRef.attempted.has(d)&&stateRef.loaded[DOMAIN_KEY[d]]!==null)
    :[]

  const available=Boolean(
    view.idx.places||view.idx.bio||view.idx.general||view.idx.taxonomy||view.idx.basics||view.idx.design||
    (Array.isArray(provider?.domains)&&provider.domains.length>0)
  )

  function probeKnowledgeFind(queryRaw,sourceId){
    const q=normKey(queryRaw)
    if(!q)return {known:true,hit:false,total:0}
    const rawSrc=String(sourceId??'')
    const domain=rawSrc.startsWith('knowledge.')?rawSrc.slice(10):rawSrc
    const idx=getIdx()
    const sk=view.lexical.singularOf(q)
    const countLoaded=()=>{
      if(domain==='places'){
        if(!idx.places)return null
        let n=0
        if(view.entities.lookupCountry(q))n++
        n+=view.entities.lookupCity(q).length
        n+=(idx.places.countries??[]).filter(c=>normKey(c.capital)===q).length
        for(const list of [idx.places.rivers,idx.places.islands,idx.places.mountains,idx.places.lakes,idx.places.seas,idx.places.deserts,idx.places.regions]){
          n+=(list??[]).filter(x=>normKey(x.name)===q).length
        }
        if(idx.places.continents?.has(q))n++
        if(idx.places.groups?.has(q))n++
        return n
      }
      if(domain==='general'){
        if(!idx.general)return null
        let n=0
        if(view.entities.lookupAnimal(q)||view.entities.lookupAnimal(sk))n++
        if(idx.general.foods?.has(q)||idx.general.foods?.has(sk))n++
        if(idx.general.wearables?.has(q)||idx.general.wearables?.has(sk))n++
        if(idx.general.things?.has(q)||idx.general.things?.has(sk))n++
        if(idx.general.roles?.has(q)||idx.general.roles?.has(sk))n++
        if(idx.general.givenNames?.has(q))n++
        n+=(idx.general.partsByName?.get(q)?.length??idx.general.partsByName?.get(sk)?.length??0)
        if(idx.general.livesIn?.has(q))n++
        if(n===0&&idx.general.animals){
          for(const a of idx.general.animals.values()){
            if(normKey(a.baby)===q||a.sound.some(s=>normKey(s)===q))n++
          }
        }
        return n
      }
      if(domain==='biography'){
        if(!idx.bio)return null
        return view.entities.lookupPerson(q,{allowSurname:true}).length
      }
      if(domain==='basics'){
        if(!idx.basics)return null
        let n=view.entities.lookupCurrency(q,'any').length
        if(idx.basics.colours?.has(q))n++
        if(idx.basics.comparatives?.has(q))n++
        n+=(idx.basics.stepsByName?.get(q)?.length??0)
        if(idx.basics.units?.has(q)||idx.basics.units?.has(sk))n++
        n+=(idx.basics.durations?.get(q)?.length??idx.basics.durations?.get(sk)?.length??0)
        return n
      }
      if(domain==='taxonomy'){
        if(!idx.taxonomy)return null
        return (idx.taxonomy.parents?.get(q)?.length??idx.taxonomy.parents?.get(sk)?.length??0)+
          (idx.taxonomy.relationsByKey?.get(q)?.length??0)+
          (idx.taxonomy.attributes?.has(q)?1:0)
      }
      if(domain==='language'){
        if(idx.langCache?.has(q)){
          const e=idx.langCache.get(q)
          return e?Math.max(1,e.senses?.length??1):0
        }
        return null
      }
      if(domain==='design'){
        if(!idx.design)return null
        return (idx.design.diagramKinds??[]).filter(d=>normKey(d.name)===q||normKey(d.name)===sk).length+
          (idx.design.chartRules??[]).filter(r=>normKey(r.kind)===q).length
      }
      return null
    }
    const loadedCount=countLoaded()
    if(loadedCount!==null){
      return {known:true,hit:loadedCount>0,total:loadedCount}
    }
    if(stateRef){
      if(!stateRef.availableDomains.has(domain))return {known:true,hit:false,total:0}
      if(stateRef.attempted.has(domain))return {known:true,hit:false,total:0}
      if(stateRef.probedTokens.has(q))return {known:true,hit:false,total:0}
    }
    return {known:false,hit:false,total:undefined}
  }

  return {
    available,
    hasProvider:Boolean(provider),
    probeKnowledgeFind,
    get places(){return getIdx().places},
    get bio(){return getIdx().bio},
    get general(){return getIdx().general},
    get taxonomy(){return getIdx().taxonomy},
    get basics(){return getIdx().basics},
    get design(){return getIdx().design},
    commonsense,
    get comparatives(){return getIdx().basics?.comparatives??comparatives},
    grammar,
    get loadedDomains(){return loadedDomains()},
    async ensureDomains(domains){
      if(!provider||!Array.isArray(domains)||!domains.length)return loadedDomains()
      await ensureProviderDomains(provider,domains)
      view=makeView()
      return loadedDomains()
    },
    async ensureDomainsForTokens(tokens){
      if(!provider||!Array.isArray(tokens)||!tokens.length)return loadedDomains()
      const detected=await detectDomainsForTokens(provider,tokens)
      if(detected.length){
        await ensureProviderDomains(provider,detected)
        view=makeView()
      }
      return loadedDomains()
    },
    // Lexical & measurement APIs
    prefetchTerms:(...args)=>view.lexical.prefetchTerms(...args),
    ensureLanguageWord:(...args)=>view.lexical.ensureLanguageWord(...args),
    wordInfo:(...args)=>view.lexical.wordInfo(...args),
    isPluralForm:(...args)=>view.lexical.isPluralForm(...args),
    singularOf:(...args)=>view.lexical.singularOf(...args),
    comparativeOf:(...args)=>view.lexical.comparativeOf(...args),
    measureOf:(...args)=>view.lexical.measureOf(...args),
    durationOf:(...args)=>view.lexical.durationOf(...args),
    relationsFor:(...args)=>view.lexical.relationsFor(...args),
    relationKeyFor:(...args)=>view.lexical.relationKeyFor(...args),
    isColourWord:(...args)=>view.lexical.isColourWord(...args),
    isVisualPropertyWord:(...args)=>view.lexical.isVisualPropertyWord(...args),
    isHabitatValue:(...args)=>view.lexical.isHabitatValue(...args),
    habitatAliases:(...args)=>view.lexical.habitatAliases(...args),
    scaleFor:(...args)=>view.lexical.scaleFor(...args),
    // Entity APIs
    resolveEntity:mention=>view.entities.resolveEntity(mention,{singularFn:view.lexical.singularOf}),
    lookupCountry:(...args)=>view.entities.lookupCountry(...args),
    lookupCity:(...args)=>view.entities.lookupCity(...args),
    lookupPerson:(...args)=>view.entities.lookupPerson(...args),
    lookupAnimal:(...args)=>view.entities.lookupAnimal(...args),
    lookupCurrency:(...args)=>view.entities.lookupCurrency(...args),
    factsOf:entityOrName=>view.entities.factsOf(entityOrName,{singularFn:view.lexical.singularOf}),
    // High-level query APIs
    queryEntities:(...args)=>view.queries.queryEntities(...args),
    isCollectionKind:(...args)=>view.queries.isCollectionKind(...args),
    countryProperty:(...args)=>view.queries.countryProperty(...args),
    ancestorSet:(...args)=>view.queries.ancestorSet(...args),
    isA:(...args)=>view.queries.isA(...args),
    isAStatus:(...args)=>view.queries.isAStatus(...args),
    canDo:(...args)=>view.queries.canDo(...args),
    hasHabitat:(...args)=>view.queries.hasHabitat(...args),
    habitatsOf:(...args)=>view.queries.habitatsOf(...args),
    checkPredicate:(...args)=>view.queries.checkPredicate(...args),
    oddOneOut:(...args)=>view.queries.oddOneOut(...args),
    synonymsAmong:(...args)=>view.queries.synonymsAmong(...args),
    diagramAdvice:(...args)=>view.queries.diagramAdvice(...args),
    knownTerm:(...args)=>view.queries.knownTerm(...args)
  }
}

export async function openKnowledgeBase(runtime,options={}){
  const commonsense=options.commonsense??runtime?.commonsense??await loadDefaultCommonsense().catch(()=>emptyCommonsense())
  const provider=options.provider??runtime?.lib?.knowledgeProvider??runtime?.knowledgeProvider??runtime?.host?.kbProvider??null
  const lemmaFn=options.lemmatiseWord??runtime?.lib?.lemmatiseWord??provider?.lemmatiseWord??null
  if(!provider||typeof provider.queryDomain!=='function'){
    const emptyIndexes={places:null,bio:null,general:null,taxonomy:null,basics:null,design:null,langCache:new Map()}
    return buildKb({provider:null,indexes:emptyIndexes,commonsense,lemmaFn})
  }
  if(Array.isArray(options.domains)){
    await ensureProviderDomains(provider,options.domains)
  }else if(options.lazy===true){
    if(Array.isArray(options.tokens)&&options.tokens.length){
      const needed=await detectDomainsForTokens(provider,options.tokens)
      if(needed.length)await ensureProviderDomains(provider,needed)
    }else{
      await ensureProviderDomains(provider,['basics'])
    }
  }else if(Array.isArray(options.tokens)&&options.tokens.length){
    const needed=await detectDomainsForTokens(provider,options.tokens)
    if(needed.length)await ensureProviderDomains(provider,needed)
  }else{
    await ensureProviderDomains(provider,ALL_INDEX_DOMAINS)
  }
  const indexes=getProviderState(provider).loaded
  const kb=buildKb({provider,indexes,commonsense,lemmaFn})
  activeKb=kb
  return kb
}

export const loadKbContext=openKnowledgeBase
