// Unified KnowledgeBase (`kb`) component hiding all storage/parsing/SQLite/SOP details
// behind clean semantic business APIs. Cached per knowledge provider via WeakMap.
// Browser-bundleable: zero node: imports, zero regex literals.
import {loadDefaultCommonsense,emptyCommonsense} from '../../misc/reasoning/commonsense.mjs'
import {normKey} from './util.mjs'
import {
  loadPlacesIndex,loadBioIndex,loadGeneralIndex,loadTaxonomyIndex,loadBasicsIndex,loadDesignIndex,
  createEntityHelpers
} from './entities.mjs'
import {createLexicalHelpers} from './lexical.mjs'
import {createQueryHelpers} from './queries.mjs'
import * as grammar from './grammar.mjs'

export {grammar}

const PROVIDER_CACHE=new WeakMap()

async function getProviderIndexes(provider){
  let cached=PROVIDER_CACHE.get(provider)
  if(cached)return cached
  const domains=new Set(provider.domains??[])
  const safe=async(cond,fn,fallback)=>{
    if(!cond)return fallback
    try{return await fn()}catch{return fallback}
  }
  const [places,bio,general,taxonomy,basics,design]=await Promise.all([
    safe(domains.has('places'),()=>loadPlacesIndex(provider),null),
    safe(domains.has('biography'),()=>loadBioIndex(provider),null),
    safe(domains.has('general'),()=>loadGeneralIndex(provider),null),
    safe(domains.has('taxonomy'),()=>loadTaxonomyIndex(provider),null),
    safe(domains.has('basics'),()=>loadBasicsIndex(provider),null),
    safe(domains.has('design'),()=>loadDesignIndex(provider),null)
  ])
  if(places&&basics){
    for(const c of places.countries){
      if(!c.currencyCode){
        const byName=basics.currenciesByCountry.get(normKey(c.name))?.[0]
        const byIso2=c.iso2?basics.currenciesByIso2.get(c.iso2):null
        const hit=byName??byIso2
        if(hit){
          c.currencyCode=hit.code||c.currencyCode
          c.currencyName=hit.name||c.currencyName
        }
      }
    }
  }
  const langCache=new Map()
  cached={places,bio,general,taxonomy,basics,design,langCache}
  PROVIDER_CACHE.set(provider,cached)
  return cached
}

function buildKb({provider,indexes,commonsense,lemmaFn}){
  const {places,bio,general,taxonomy,basics,design,langCache}=indexes
  const comparatives=basics?.comparatives??new Map()
  const entities=createEntityHelpers({places,bio,general,taxonomy,basics,commonsense})

  // Shared ancestor traversal used by both lexical and query helpers.
  const ancestorSet=(name,maxHops=3)=>{
    const start=normKey(name)
    const out=new Set(start?[start]:[])
    if(!start||!taxonomy?.parents)return out
    const queue=[{k:start,d:0}]
    while(queue.length){
      const {k,d}=queue.shift()
      if(d>=maxHops)continue
      for(const p of (taxonomy.parents.get(k)??[])){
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
    provider,langCache,general,taxonomy,basics,commonsense,lemmaFn,ancestorSet
  })

  const queries=createQueryHelpers({
    places,bio,general,taxonomy,design,commonsense,entities,lexical
  })

  const available=Boolean(
    places||bio||general||taxonomy||basics||design||
    (Array.isArray(provider?.domains)&&provider.domains.includes('language'))
  )

  return {
    available,
    places,bio,general,taxonomy,basics,design,commonsense,comparatives,
    grammar,
    // Lexical & measurement APIs
    prefetchTerms:lexical.prefetchTerms,
    ensureLanguageWord:lexical.ensureLanguageWord,
    wordInfo:lexical.wordInfo,
    isPluralForm:lexical.isPluralForm,
    singularOf:lexical.singularOf,
    comparativeOf:lexical.comparativeOf,
    measureOf:lexical.measureOf,
    durationOf:lexical.durationOf,
    relationsFor:lexical.relationsFor,
    scaleFor:lexical.scaleFor,
    // Entity APIs
    resolveEntity:mention=>entities.resolveEntity(mention,{singularFn:lexical.singularOf}),
    lookupCountry:entities.lookupCountry,
    lookupCity:entities.lookupCity,
    lookupPerson:entities.lookupPerson,
    lookupAnimal:entities.lookupAnimal,
    lookupCurrency:entities.lookupCurrency,
    factsOf:entityOrName=>entities.factsOf(entityOrName,{singularFn:lexical.singularOf}),
    // High-level query APIs
    queryEntities:queries.queryEntities,
    ancestorSet:queries.ancestorSet,
    isA:queries.isA,
    isAStatus:queries.isAStatus,
    canDo:queries.canDo,
    hasHabitat:queries.hasHabitat,
    habitatsOf:queries.habitatsOf,
    checkPredicate:queries.checkPredicate,
    oddOneOut:queries.oddOneOut,
    synonymsAmong:queries.synonymsAmong,
    diagramAdvice:queries.diagramAdvice,
    knownTerm:queries.knownTerm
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
  const indexes=await getProviderIndexes(provider)
  return buildKb({provider,indexes,commonsense,lemmaFn})
}

export const loadKbContext=openKnowledgeBase
