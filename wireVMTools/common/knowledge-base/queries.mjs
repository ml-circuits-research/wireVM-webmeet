// High-level semantic queries for knowledge-base:
//   queryEntities, isAStatus/isA, canDo, hasHabitat/habitatsOf, checkPredicate,
//   oddOneOut, synonymsAmong, diagramAdvice, knownTerm.
// Eliminates hardcoded open-class entity-kind lists (e.g. UNKNOWN_PUBLIC_KINDS).
// Browser-bundleable: zero node: imports, zero regex literals.
import {normKey,asciiWords} from './util.mjs'

const PLACE_COLLECTION_SINGULAR=Object.freeze({
  capital:'capital',
  city:'city',
  country:'country',
  river:'river',
  island:'island',
  mountain:'mountain',
  lake:'lake',
  sea:'sea',
  ocean:'sea',
  desert:'desert',
  region:'region'
})

function normalizeKindKey(raw,singularOf){
  const k=normKey(raw)
  if(!k)return ''
  if(Object.hasOwn(PLACE_COLLECTION_SINGULAR,k))return PLACE_COLLECTION_SINGULAR[k]
  const sing=typeof singularOf==='function'?normKey(singularOf(k)):k
  if(Object.hasOwn(PLACE_COLLECTION_SINGULAR,sing))return PLACE_COLLECTION_SINGULAR[sing]
  return sing||k
}

export function createQueryHelpers({places,bio,general,taxonomy,design,commonsense,entities,lexical}){
  const {lookupCountry,lookupAnimal}=entities

  function ancestorSet(name,maxHops=3){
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

  function isAStatus(name,target,{includeCommonsense=true}={}){
    const nk=normKey(name)
    const t=normKey(target)
    if(!nk||!t)return {status:'unknown',source:''}
    const ancs=ancestorSet(nk,3)
    if(ancs.has(t))return {status:'yes',source:'taxonomy-0'}
    const animal=general?.animals?.get(nk)
    if(animal&&(normKey(animal.animalClass)===t||t==='animal'))return {status:'yes',source:'general-0'}
    if(commonsense?.lookup){
      const rows=commonsense.lookup(name,'is_a')
      if(includeCommonsense&&rows.some(r=>r.polarity>0&&normKey(r.object)===t))return {status:'yes',source:'commonsense'}
      if(rows.some(r=>r.polarity<0&&normKey(r.object)===t))return {status:'no',source:'commonsense'}
      // Explicit disjointness only: never assume "not in parent list" means "no" (Astra #1).
      if(typeof commonsense.areDisjoint==='function'){
        for(const a of ancs){
          if(commonsense.areDisjoint(a,t))return {status:'no',source:'commonsense'}
        }
        if(animal?.animalClass&&commonsense.areDisjoint(normKey(animal.animalClass),t))return {status:'no',source:'commonsense'}
        if(animal&&commonsense.areDisjoint('animal',t))return {status:'no',source:'commonsense'}
      }
    }
    return {status:'unknown',source:''}
  }

  function isA(name,target,opts){
    return isAStatus(name,target,opts).status==='yes'
  }

  function canDo(name,ability,{includeCommonsense=true}={}){
    const nk=normKey(name)
    const ab=normKey(ability)
    if(!nk||!ab)return {status:'unknown',source:''}
    const animal=general?.animals?.get(nk)
    if(animal){
      if(animal.can.some(x=>normKey(x)===ab))return {status:'yes',source:'general-0'}
      if(animal.cannot.some(x=>normKey(x)===ab))return {status:'no',source:'general-0'}
    }
    if(includeCommonsense&&commonsense?.lookup){
      const rows=[...commonsense.lookup(name,'capable_of'),...commonsense.lookup(name,'can')]
      if(rows.some(r=>r.polarity>0&&normKey(r.object)===ab))return {status:'yes',source:'commonsense'}
      if(rows.some(r=>r.polarity<0&&normKey(r.object)===ab))return {status:'no',source:'commonsense'}
    }
    return {status:'unknown',source:''}
  }

  function isCollectionKind(raw){
    const k=normKey(raw)
    if(!k)return false
    const kindKey=normalizeKindKey(k,lexical.singularOf)
    if(!kindKey)return false
    if(places&&Object.hasOwn(PLACE_COLLECTION_SINGULAR,kindKey))return true
    return false
  }

  function countryProperty(country,propKey){
    if(!country)return null
    const rel=lexical.relationKeyFor(propKey,'country')||normalizeKindKey(propKey,lexical.singularOf)
    if(rel==='capital'&&country.capital)return {label:country.capital,rel:'capital',kind:'city',id:'city:'+normKey(country.capital)}
    if(rel==='continent'&&country.continent)return {label:country.continent,rel:'continent',kind:'continent',id:'continent:'+normKey(country.continent)}
    if(rel==='currency'&&(country.currencyName||country.currencyCode)){
      const v=country.currencyName||country.currencyCode
      return {label:v,rel:'currency',kind:'currency',id:'currency:'+normKey(v)}
    }
    return null
  }

  function habitatsOf(name){
    const animal=lookupAnimal(name)
    if(!animal)return []
    const out=new Set()
    for(const h of animal.habitat){
      const hk=normKey(h)
      out.add(hk)
      for(const at of (general?.livesIn?.get(hk)??[]))out.add(at)
    }
    return [...out]
  }

  function hasHabitat(name,habitat){
    const nk=normKey(name)
    const hk=normKey(habitat)
    if(!nk||!hk)return {status:'unknown',source:''}
    const animal=lookupAnimal(nk)
    if(!animal||!animal.habitat.length)return {status:'unknown',source:''}
    const habs=habitatsOf(nk)
    const targetAliases=typeof lexical.habitatAliases==='function'?lexical.habitatAliases(hk):[hk]
    for(const alias of targetAliases){
      if(habs.includes(alias))return {status:'yes',source:'general-0'}
    }
    // Astra #1: a missing entry in a habitat list does NOT establish "no" unless explicitly negated
    // or declared disjoint; return 'unknown' so uncertain nodes are never deleted on missing data.
    if(commonsense?.lookup){
      const rows=commonsense.lookup(name,'at_loc')
      for(const alias of targetAliases){
        if(rows.some(r=>r.polarity<0&&normKey(r.object)===alias))return {status:'no',source:'commonsense'}
      }
      if(typeof commonsense.areDisjoint==='function'){
        for(const h of habs){
          for(const alias of targetAliases){
            if(commonsense.areDisjoint(h,alias))return {status:'no',source:'commonsense'}
          }
        }
      }
    }
    return {status:'unknown',source:''}
  }

  function checkPredicate(name,rel,val,opts={}){
    const nk=normKey(name)
    const rk=normKey(rel)
    const vk=normKey(val)
    if(!nk||!rk||!vk)return {status:'unknown',source:''}
    if(rk==='is_a'||rk==='kind'||rk==='class')return isAStatus(nk,vk,opts)
    if(rk==='can'||rk==='capable_of')return canDo(nk,vk,opts)
    if(rk==='habitat'||rk==='lives_in'||rk==='at_loc')return hasHabitat(nk,vk)
    if(rk==='eats'){
      const a=lookupAnimal(nk)
      if(!a||!a.eats.length)return {status:'unknown',source:''}
      const sing=lexical.singularOf(vk)
      if(a.eats.some(e=>normKey(e)===vk||normKey(e)===sing))return {status:'yes',source:'general-0'}
      // Astra #1: missing item in eats list returns 'unknown' unless explicitly incompatible.
      if(commonsense?.lookup){
        const rows=commonsense.lookup(name,'eats')
        if(rows.some(r=>r.polarity<0&&(normKey(r.object)===vk||normKey(r.object)===sing)))return {status:'no',source:'commonsense'}
      }
      return {status:'unknown',source:''}
    }
    if(commonsense?.lookup&&opts.includeCommonsense!==false){
      const rows=commonsense.lookup(name,rk)
      if(rows.some(r=>r.polarity>0&&normKey(r.object)===vk))return {status:'yes',source:'commonsense'}
      if(rows.some(r=>r.polarity<0&&normKey(r.object)===vk))return {status:'no',source:'commonsense'}
    }
    return {status:'unknown',source:''}
  }

  function queryEntities({kind,scopeName='',filters=null,orderByScale='',way='',limit=null}={}){
    const kindKey=normalizeKindKey(kind,lexical.singularOf)
    if(!kindKey){
      return {status:'unknown-kind',kind:'',knownKind:false,items:[],measures:[],axis:'',scale:'',unit:'',way:'up',source:''}
    }

    const sk=normKey(scopeName??'')
    const continent=sk&&places?.continents?.has(sk)?places.continents.get(sk):null
    const group=sk&&places?.groups?.has(sk)?places.groups.get(sk):null
    const groupMembers=group?new Set(group.members.map(normKey)):null
    const country=sk&&!continent&&!group?lookupCountry(sk):null

    const inScope=rec=>{
      if(!sk)return true
      if(continent){
        if(rec.continent)return normKey(rec.continent)===normKey(continent)
        if(rec.country){
          const rc=lookupCountry(rec.country)
          if(rc?.continent)return normKey(rc.continent)===normKey(continent)
        }
        return false
      }
      if(groupMembers)return groupMembers.has(normKey(rec.country??rec.name))
      if(country){
        const ck=normKey(country.name)
        if(Array.isArray(rec.countries))return rec.countries.some(x=>normKey(x)===ck)
        return normKey(rec.country??rec.name)===ck
      }
      return false
    }

    let rawItems=null,axis='',unit='',scale='',source='places-2'
    if(places){
      if(kindKey==='capital'){
        rawItems=places.capitalCities.filter(c=>inScope(c)&&c.population!==null)
          .map(c=>({label:c.name,measure:c.population,country:c.country,aliases:c.aliases,source:'places-2'}))
        axis='population';unit='people';scale='size'
      }else if(kindKey==='country'){
        // Astra #4: distinguish area (scale=size) vs population (scale=amount) using k.kinds.relation.scale.
        const wantArea=orderByScale==='size'||orderByScale==='area'
        if(wantArea){
          rawItems=places.countries.filter(c=>inScope(c)&&c.area!==null)
            .map(c=>({label:c.name,measure:c.area,population:c.population,area:c.area,continent:c.continent,source:'places-2'}))
          axis='area';unit='km²';scale='size'
        }else{
          rawItems=places.countries.filter(c=>inScope(c)&&c.population!==null)
            .map(c=>({label:c.name,measure:c.population,population:c.population,area:c.area,continent:c.continent,source:'places-2'}))
          axis='population';unit='people';scale='amount'
        }
      }else if(kindKey==='city'){
        rawItems=places.cities.filter(c=>inScope(c)&&c.population!==null)
          .map(c=>({label:c.name,measure:c.population,country:c.country,source:'places-2'}))
        axis='population';unit='people';scale='size'
      }else if(kindKey==='river'){
        rawItems=places.rivers.filter(inScope).map(r=>({label:r.name,measure:r.length,source:'places-2'}))
        axis='length_about';unit='km';scale='length'
      }else if(kindKey==='island'){
        rawItems=places.islands.filter(inScope).map(i=>({label:i.name,measure:i.area,source:'places-2'}))
        axis='area';unit='km²';scale='size'
      }else if(kindKey==='mountain'){
        rawItems=places.mountains.filter(inScope).map(m=>({label:m.name,measure:m.elevation,source:'places-2'}))
        axis='elevation';unit='m';scale='height'
      }else if(kindKey==='lake'){
        rawItems=places.lakes.filter(inScope).map(l=>({label:l.name,measure:l.area,source:'places-2'}))
        axis='area_about';unit='km²';scale='size'
      }else if(kindKey==='sea'){
        // Sea records carry no country/continent membership in places-2:
        // NEVER ignore an explicit scopeName and return the unfiltered global list (Opus #9 §4b Gap 3).
        if(sk){
          return {
            status:'no-records',
            reason:'scope-not-applicable',
            kind:kindKey,
            knownKind:true,
            items:[],
            measures:[],
            axis:'area_about',
            scale:'size',
            unit:'km²',
            way:way||'up',
            source:'places-2'
          }
        }
        rawItems=places.seas.map(s=>({label:s.name,measure:s.area,source:'places-2'}))
        axis='area_about';unit='km²';scale='size'
      }else if(kindKey==='desert'){
        rawItems=places.deserts.filter(inScope).map(d=>({label:d.name,measure:null,source:'places-2'}))
        axis='';unit='';scale=''
      }else if(kindKey==='region'){
        rawItems=places.regions.filter(inScope).map(r=>({label:r.name,measure:null,source:'places-2'}))
        axis='';unit='';scale=''
      }
    }
    if(rawItems===null&&general){
      if(kindKey==='animal'){
        rawItems=[...general.animals.values()].map(a=>({label:a.name,measure:a.legs,animalClass:a.animalClass,habitat:a.habitat,source:'general-0'}))
        axis='legs';unit='legs';scale='count';source='general-0'
      }else if(kindKey==='food'){
        rawItems=[...general.foods.values()].map(f=>({label:f.name,measure:null,kind:f.kind,colour:f.colour,source:'general-0'}))
        axis='';unit='';scale='';source='general-0'
      }else if(kindKey==='wearable'){
        rawItems=[...general.wearables.values()].map(w=>({label:w.name,measure:null,kind:w.kind,wornOn:w.wornOn,source:'general-0'}))
        axis='';unit='';scale='';source='general-0'
      }
    }

    if(rawItems===null){
      // Not a stored entity table: ask language-0 / taxonomy / commonsense whether it is a real common noun!
      const info=lexical.wordInfo(kindKey)
      const rawInfo=info.isCommonNoun?info:lexical.wordInfo(kind)
      if(rawInfo.isCommonNoun){
        return {
          status:'no-records',
          kind:kindKey,
          knownKind:true,
          items:[],
          measures:[],
          axis:'',scale:'',unit:'',way:'up',
          source:rawInfo.pos.includes('noun')?'language-0':'kb'
        }
      }
      return {
        status:'unknown-kind',
        kind:kindKey,
        knownKind:false,
        items:[],
        measures:[],
        axis:'',scale:'',unit:'',way:'up',
        source:''
      }
    }

    if(filters&&typeof filters==='object'){
      rawItems=rawItems.filter(item=>{
        for(const [fk,fv] of Object.entries(filters)){
          if(fv===undefined||fv===null||fv==='')continue
          const actual=item[fk]
          if(Array.isArray(actual)){
            if(!actual.some(x=>normKey(x)===normKey(fv)))return false
          }else if(normKey(actual)!==normKey(fv))return false
        }
        return true
      })
    }

    if(!rawItems.length){
      return {status:'no-records',kind:kindKey,knownKind:true,items:[],measures:[],axis,scale,unit,way:way||'up',source}
    }

    const measureScale=axis?lexical.scaleFor(axis):null
    const dir=way||measureScale?.way||'up'
    const effScale=orderByScale||scale
    const measured=rawItems.filter(x=>x.measure!==null&&x.measure!==undefined&&Number.isFinite(x.measure))
    let chosen=rawItems
    if(measured.length){
      chosen=measured.slice().sort((a,b)=>dir==='down'?a.measure-b.measure:b.measure-a.measure)
    }
    if(limit!==null&&limit!==undefined&&Number.isFinite(limit)&&limit>0){
      chosen=chosen.slice(0,limit)
    }
    const measures=chosen.map(x=>x.measure).filter(m=>Number.isFinite(m))
    return {
      status:'found',
      kind:kindKey,
      knownKind:true,
      items:chosen,
      measures,
      axis,
      scale:effScale,
      unit,
      way:dir,
      source
    }
  }

  function semanticFeatures(term){
    const raw=normKey(term)
    const sing=lexical.singularOf(raw)||raw
    const feats=new Map()
    const add=(key,weight)=>{
      const k=normKey(key)
      if(!k)return
      feats.set(k,Math.max(feats.get(k)??0,weight))
    }
    const ancs=ancestorSet(sing,3)
    for(const a of ancs)if(a!==sing)add('tax:'+a,2.0)
    const animal=lookupAnimal(sing)??lookupAnimal(raw)
    if(animal){
      add('tax:animal',2.0)
      if(animal.animalClass)add('class:'+animal.animalClass,2.5)
      for(const h of animal.habitat)add('hab:'+h,1.0)
    }
    const food=general?.foods?.get(sing)??general?.foods?.get(raw)
    if(food){
      add('tax:food',2.0)
      if(food.kind)add('foodkind:'+food.kind,2.0)
    }
    const wear=general?.wearables?.get(sing)??general?.wearables?.get(raw)
    if(wear){
      add('tax:wearable',2.0)
      if(wear.kind)add('wearkind:'+wear.kind,2.0)
    }
    const info=lexical.wordInfo(sing)
    for(const ss of info.supersenses)add('ss:'+ss,1.5)
    for(const syn of info.synonyms)add('syn:'+syn,1.2)
    if(commonsense?.lookup){
      for(const r of commonsense.lookup(sing,'is_a')){
        if(r.polarity>0)add('cs:'+r.object,1.0)
      }
    }
    return feats
  }

  function oddOneOut(terms){
    if(!Array.isArray(terms)||terms.length<3)return {odd:null,common:[],scores:[],source:''}
    const profiles=terms.map(t=>({term:t,feats:semanticFeatures(t)}))
    const scores=profiles.map((a,i)=>{
      let total=0
      for(let j=0;j<profiles.length;j++){
        if(i===j)continue
        const b=profiles[j].feats
        let sim=0
        for(const [k,w] of a.feats.entries()){
          if(b.has(k))sim+=Math.min(w,b.get(k))
        }
        total+=sim
      }
      return {term:a.term,score:total}
    })
    const sorted=scores.slice().sort((a,b)=>a.score-b.score)
    const odd=sorted[0].score<sorted[1].score?sorted[0].term:null
    // Identify shared features among the non-odd majority.
    const rest=profiles.filter(p=>p.term!==odd)
    const counts=new Map()
    for(const p of rest){
      for(const k of p.feats.keys())counts.set(k,(counts.get(k)??0)+1)
    }
    const common=[...counts.entries()]
      .filter(([,c])=>c===rest.length)
      .map(([k])=>k.split(':').slice(1).join(':'))
    return {odd,common,scores,source:'kb'}
  }

  function synonymsAmong(target,candidates){
    if(!target||!Array.isArray(candidates)||!candidates.length)return {match:null,matches:[],source:''}
    const tk=lexical.singularOf(target)||normKey(target)
    const tInfo=lexical.wordInfo(tk)
    const tSyns=new Set(tInfo.synonyms.map(normKey))
    const tGloss=new Set(tInfo.glosses.flatMap(asciiWords).filter(w=>w.length>=4))
    const tSs=new Set(tInfo.supersenses)
    const matches=[]
    for(const cand of candidates){
      const ck=lexical.singularOf(cand)||normKey(cand)
      const cInfo=lexical.wordInfo(ck)
      const cSyns=new Set(cInfo.synonyms.map(normKey))
      let score=0,basis=''
      if(tSyns.has(ck)||cSyns.has(tk)){score=1.0;basis='synonym'}
      else{
        let sharedSyn=0
        for(const s of tSyns)if(cSyns.has(s))sharedSyn++
        if(sharedSyn>0){score=0.7;basis='shared-synonym'}
        else{
          const cGloss=cInfo.glosses.flatMap(asciiWords).filter(w=>w.length>=4)
          const overlap=cGloss.filter(w=>tGloss.has(w)).length
          const sameSs=cInfo.supersenses.some(ss=>tSs.has(ss))
          if(overlap>0&&sameSs){score=Math.min(0.6,0.2+overlap*0.1);basis='supersense+gloss'}
          else if(sameSs){score=0.2;basis='supersense'}
        }
      }
      if(score>0)matches.push({candidate:cand,score,basis})
    }
    matches.sort((a,b)=>b.score-a.score)
    return {match:matches[0]?.candidate??null,matches,source:'language-0'}
  }

  function diagramAdvice({relationship='',count=null,kind='',series=''}={}){
    if(!design)return {chartRules:[],diagramKind:null,expectMake:null,source:''}
    const rk=normKey(relationship)
    const kk=normKey(kind)
    const sk=normKey(series)
    const chartRules=(design.chartRules??[])
      .filter(r=>!rk||normKey(r.relationship)===rk||normKey(r.relationship).includes(rk))
      .filter(r=>!sk||!r.series||normKey(r.series)===sk)
      .filter(r=>count===null||count===undefined||(r.pointsMin===null||count>=r.pointsMin)&&(r.categoriesMax===null||count<=r.categoriesMax))
      .slice()
      .sort((a,b)=>a.rank-b.rank)
    const diagramKind=kk?(design.diagramKinds??[]).find(d=>normKey(d.name)===kk||normKey(d.form)===kk)??null:null
    const expectMake=kk?(design.expectMake??[]).find(e=>normKey(e.thing)===kk||normKey(e.diagram)===kk)??null:null
    return {chartRules,diagramKind,expectMake,source:'design-0'}
  }

  function knownTerm(term){
    const k=normKey(term)
    if(!k)return false
    if(places?.countryByName?.has(k)||places?.cityByName?.has(k)||places?.continents?.has(k)||places?.groups?.has(k))return true
    if(bio?.byFull?.has(k)||bio?.bySurname?.has(k))return true
    if(general?.animals?.has(k)||general?.foods?.has(k)||general?.wearables?.has(k)||general?.things?.has(k)||general?.roles?.has(k))return true
    if(taxonomy?.parents?.has(k))return true
    if(commonsense?.hasTerm?.(k))return true
    if(lexical.wordInfo(k).known)return true
    return false
  }

  return {
    ancestorSet,isA,isAStatus,canDo,hasHabitat,habitatsOf,checkPredicate,
    isCollectionKind,countryProperty,
    queryEntities,oddOneOut,synonymsAmong,diagramAdvice,knownTerm
  }
}
