// Stage 2: kb-context loader querying lib.knowledgeProvider (SQLite shards via queryDomain)
// and commonsense graph, with per-provider WeakMap caching.
// Browser-bundleable: zero node: imports, zero regex literals.
import {parse,readValue} from '../parser.mjs'
import {normKey,parseNumberStr} from './schema.mjs'
import {loadDefaultCommonsense,emptyCommonsense} from '../../misc/reasoning/commonsense.mjs'

const PROVIDER_CACHE=new WeakMap()

const CONTINENT_CODES=Object.freeze({
  eu:'Europe',
  af:'Africa',
  as:'Asia',
  na:'North America',
  sa:'South America',
  oc:'Oceania',
  an:'Antarctica'
})

// Fallback relation->scale table used only when k.kinds.relation rows do not yet carry
// a `scale` slot (before wt-kb-repair-189 catalog shards are merged).
const FALLBACK_SCALES=Object.freeze({
  population:{scale:'size',unit:'people',way:'up'},
  area:{scale:'size',unit:'km²',way:'up'},
  area_about:{scale:'size',unit:'km²',way:'up'},
  length_about:{scale:'length',unit:'km',way:'up'},
  length:{scale:'length',unit:'km',way:'up'},
  elevation:{scale:'height',unit:'m',way:'up'},
  birth_year:{scale:'time',unit:'year',way:'up'},
  legs:{scale:'count',unit:'legs',way:'up'}
})

function parseSopRecord(sop){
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

function iso3FromBorderId(id){
  const prefix='k.geo.borders.'
  if(!id.startsWith(prefix))return null
  const tail=id.slice(prefix.length)
  return tail.length===3&&!tail.includes('.')?tail.toUpperCase():null
}

function iso2FromPsysId(id){
  const prefix='k.geo.psys2.country.'
  if(!id.startsWith(prefix))return null
  const tail=id.slice(prefix.length)
  return tail.length===2&&!tail.includes('.')?tail.toUpperCase():null
}

function addToIndex(map,key,val){
  const k=normKey(key)
  if(!k)return
  if(!map.has(k))map.set(k,[])
  map.get(k).push(val)
}

function mergeCountryFields(target,patch){
  for(const [k,v] of Object.entries(patch)){
    if(v===null||v===undefined||v==='')continue
    if(Array.isArray(v)){
      if(!target[k])target[k]=[]
      for(const item of v){
        if(item&&!target[k].some(x=>normKey(x)===normKey(item)))target[k].push(item)
      }
      continue
    }
    if(target[k]===null||target[k]===undefined||target[k]==='')target[k]=v
  }
}

async function loadPlacesIndex(provider){
  const rows=await provider.queryDomain('places','SELECT id, sop FROM fact',[],2)
  const countriesByIso3=new Map()
  const iso2ToIso3=new Map()
  const countryNameToIso3=new Map()
  const cities=[]
  const cityByName=new Map()
  const capitalsByCountry=new Map() // normCountry -> city record
  const rivers=[]
  const islands=[]
  const mountains=[]
  const lakes=[]
  const seas=[]
  const deserts=[]
  const regions=[]
  const continents=new Map()
  const groups=new Map() // normName -> {name, members:[]}

  const pendingPsys2=[]
  const ensureCountry=(iso3,name)=>{
    const key=iso3?iso3.toUpperCase():null
    if(key&&countriesByIso3.has(key))return countriesByIso3.get(key)
    const rec={
      iso3:key,iso2:null,name:name||'',formal:'',capital:'',capitals:[],
      continent:'',region:'',population:null,area:null,landlocked:null,
      independent:null,neighbours:[],languages:[],currencyCode:'',currencyName:'',
      source:'places-2'
    }
    if(key)countriesByIso3.set(key,rec)
    if(name)countryNameToIso3.set(normKey(name),key)
    return rec
  }

  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.geo.country'){
      const id=rec.id
      const code=rec.one('code')?.toUpperCase()??iso3FromBorderId(id)
      const code2=rec.one('code2')?.toUpperCase()??iso2FromPsysId(id)
      const name=rec.one('name')
      const patch={
        name,
        formal:rec.one('formal'),
        capital:rec.one('capital'),
        capitals:rec.one('capital')?[rec.one('capital')]:[],
        continent:rec.one('continent'),
        region:rec.one('region'),
        population:parseNumberStr(rec.one('population')),
        area:parseNumberStr(rec.one('area')),
        neighbours:rec.many('neighbour'),
        languages:rec.many('language'),
        landlocked:rec.one('landlocked')==='true'?true:rec.one('landlocked')==='false'?false:null,
        independent:rec.one('independent')==='true'?true:rec.one('independent')==='false'?false:null
      }
      if(code){
        const c=ensureCountry(code,name)
        if(code2){c.iso2=code2;iso2ToIso3.set(code2,code)}
        mergeCountryFields(c,patch)
        if(name)countryNameToIso3.set(normKey(name),code)
      }else if(code2){
        pendingPsys2.push({code2,name,patch})
      }
    }else if(rec.type==='k.city-records.country'){
      const iso3=rec.one('iso3_source')?.toUpperCase()??null
      const iso2=rec.one('country_code')?.toUpperCase()??null
      const name=rec.one('name')
      const contCode=normKey(rec.one('continent_source')??'')
      const continent=CONTINENT_CODES[contCode]||rec.one('continent_source')||''
      const langRaw=rec.one('languages_source')??''
      const languages=langRaw?langRaw.split(',').map(s=>s.trim()).filter(Boolean):[]
      const neighRaw=rec.one('neighbours_source')??''
      const neighbours=neighRaw?neighRaw.split(',').map(s=>s.trim()).filter(Boolean):[]
      if(iso3){
        const c=ensureCountry(iso3,name)
        if(iso2){c.iso2=iso2;iso2ToIso3.set(iso2,iso3)}
        mergeCountryFields(c,{
          name,
          capital:rec.one('capital_source'),
          capitals:rec.one('capital_source')?[rec.one('capital_source')]:[],
          continent,
          population:parseNumberStr(rec.one('population_source')),
          area:parseNumberStr(rec.one('area_source')),
          currencyCode:rec.one('currency_code_source'),
          currencyName:rec.one('currency_name_source'),
          languages,
          neighbours
        })
        if(name)countryNameToIso3.set(normKey(name),iso3)
      }
    }else if(rec.type==='k.geo.city'){
      const name=rec.one('name')
      const country=rec.one('country')
      if(!name)continue
      const cityRec={
        id:rec.id,name,country:country||'',
        population:parseNumberStr(rec.one('population')),
        capitalOf:rec.one('capital_of')||'',
        aliases:[],
        source:'places-2'
      }
      cities.push(cityRec)
      addToIndex(cityByName,name,cityRec)
      if(cityRec.capitalOf){
        const ck=normKey(cityRec.capitalOf)
        if(!capitalsByCountry.has(ck))capitalsByCountry.set(ck,cityRec)
      }
    }else if(rec.type==='k.geo.river'){
      const name=rec.one('name')
      if(!name)continue
      rivers.push({
        id:rec.id,name,continent:rec.one('continent')||'',
        countries:rec.many('country'),
        length:parseNumberStr(rec.one('length_about')??rec.one('length')),
        source:'places-2'
      })
    }else if(rec.type==='k.geo.island'){
      const name=rec.one('name')
      if(!name)continue
      islands.push({
        id:rec.id,name,country:rec.one('country')||'',
        archipelago:rec.one('archipelago')||'',
        area:parseNumberStr(rec.one('area')),
        source:'places-2'
      })
    }else if(rec.type==='k.geo.mountain'){
      const name=rec.one('name')
      if(!name)continue
      mountains.push({
        id:rec.id,name,continent:rec.one('continent')||'',
        country:rec.one('country')||'',
        elevation:parseNumberStr(rec.one('elevation')),
        source:'places-2'
      })
    }else if(rec.type==='k.geo.lake'){
      const name=rec.one('name')
      if(!name)continue
      lakes.push({
        id:rec.id,name,continent:rec.one('continent')||'',
        countries:rec.many('country'),
        area:parseNumberStr(rec.one('area_about')??rec.one('area')),
        source:'places-2'
      })
    }else if(rec.type==='k.geo.sea'){
      const name=rec.one('name')
      if(name)seas.push({id:rec.id,name,area:parseNumberStr(rec.one('area_about')),source:'places-2'})
    }else if(rec.type==='k.geo.desert'){
      const name=rec.one('name')
      if(name)deserts.push({id:rec.id,name,continent:rec.one('continent')||'',source:'places-2'})
    }else if(rec.type==='k.geo.region'){
      const name=rec.one('name')
      if(name)regions.push({id:rec.id,name,continent:rec.one('continent')||'',source:'places-2'})
    }else if(rec.type==='k.geo.continent'){
      const name=rec.one('name')
      if(name)continents.set(normKey(name),name)
    }else if(rec.type==='k.geo.group'){
      const name=rec.one('name')
      if(name)groups.set(normKey(name),{name,members:rec.many('member'),source:'places-2'})
    }
  }

  // Merge k.geo.psys2.country.<ISO2> into unified ISO3 country records.
  for(const item of pendingPsys2){
    const iso3=iso2ToIso3.get(item.code2)??(item.name?countryNameToIso3.get(normKey(item.name)):null)
    if(!iso3)continue
    const c=countriesByIso3.get(iso3)
    if(!c)continue
    if(!c.iso2)c.iso2=item.code2
    mergeCountryFields(c,item.patch)
  }

  // Unify city population records with derived capital_of records & country aliases.
  const capitalCities=[]
  const seenCap=new Set()
  for(const city of cities){
    if(city.population===null){
      const peers=cityByName.get(normKey(city.name))??[]
      const withPop=peers.find(p=>p.population!==null&&normKey(p.country)===normKey(city.country))
      if(withPop)city.population=withPop.population
    }
  }
  for(const c of countriesByIso3.values()){
    if(!c.name)continue
    const ck=normKey(c.name)
    const derived=capitalsByCountry.get(ck)
    const capName=derived?.name||c.capital
    if(!capName)continue
    const popCandidates=(cityByName.get(normKey(capName))??[]).filter(x=>normKey(x.country)===ck&&x.population!==null)
    const bestPop=popCandidates.sort((a,b)=>(b.population??0)-(a.population??0))[0]?.population??derived?.population??null
    const aliases=c.capitals.filter(a=>normKey(a)!==normKey(capName))
    const key=ck+'|'+normKey(capName)
    if(seenCap.has(key))continue
    seenCap.add(key)
    const entry={
      name:capName,
      aliases,
      country:c.name,
      iso3:c.iso3,
      continent:c.continent,
      region:c.region,
      population:bestPop,
      countryPopulation:c.population,
      source:'places-2'
    }
    capitalCities.push(entry)
    for(const alias of aliases){
      addToIndex(cityByName,alias,{...entry,name:alias,canonical:capName,capitalOf:c.name})
    }
  }

  const countries=[...countriesByIso3.values()]
  const countryByName=new Map()
  for(const c of countries){
    if(c.name)countryByName.set(normKey(c.name),c)
    if(c.formal)countryByName.set(normKey(c.formal),c)
    if(c.iso3)countryByName.set(normKey(c.iso3),c)
    if(c.iso2)countryByName.set(normKey(c.iso2),c)
  }

  return {
    countries,
    countriesByIso3,
    iso2ToIso3,
    countryByName,
    cities,
    cityByName,
    capitalCities,
    rivers,
    islands,
    mountains,
    lakes,
    seas,
    deserts,
    regions,
    continents,
    groups
  }
}

async function loadBioIndex(provider){
  const rows=await provider.queryDomain('biography','SELECT id, sop FROM fact',[],0)
  const byFull=new Map()
  const bySurname=new Map()
  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec||rec.type!=='k.biographies.person')continue
    const name=rec.one('name')
    if(!name)continue
    const birthYear=parseNumberStr(rec.one('birth_year_source')??rec.one('birth_year'))
    const popularity=parseNumberStr(rec.one('historical_popularity_index_source'))??0
    const views=parseNumberStr(rec.one('total_page_views_source'))??0
    const entry={
      id:rec.id,name,birthYear,
      birthplace:rec.one('birthplace')||rec.one('birth_city_source')||'',
      birthCountry:rec.one('birth_country_label_source')||'',
      continent:rec.one('continent_label_source')||'',
      occupation:rec.one('occupation')||'',
      domain:rec.one('domain')||'',
      popularity,views,
      source:'biography-0'
    }
    addToIndex(byFull,name,entry)
    const parts=normKey(name).split(' ').filter(Boolean)
    if(parts.length>=2){
      const surname=parts.at(-1)
      if(surname.length>=3)addToIndex(bySurname,surname,entry)
    }
  }
  const rank=(a,b)=>(b.popularity-a.popularity)||(b.views-a.views)
  for(const list of byFull.values())list.sort(rank)
  for(const list of bySurname.values())list.sort(rank)
  return {byFull,bySurname}
}

async function loadGeneralIndex(provider){
  const rows=await provider.queryDomain('general','SELECT id, sop FROM fact',[],0)
  const animals=new Map()
  const livesIn=new Map() // normHabitat -> Set<at>
  const partsByName=new Map()
  const foods=new Map()
  const wearables=new Map()
  const things=new Map()

  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.animals.animal'){
      const name=rec.one('name')
      if(!name)continue
      const k=normKey(name)
      let cur=animals.get(k)
      if(!cur){
        cur={name,animalClass:'',legs:null,habitat:[],diet:'',eats:[],can:[],cannot:[],sound:[],baby:'',group:'',covering:'',source:'general-0'}
        animals.set(k,cur)
      }
      if(rec.one('class')&&!cur.animalClass)cur.animalClass=rec.one('class')
      if(rec.one('legs')!==null&&cur.legs===null)cur.legs=parseNumberStr(rec.one('legs'))
      if(rec.one('diet')&&!cur.diet)cur.diet=rec.one('diet')
      if(rec.one('baby')&&!cur.baby)cur.baby=rec.one('baby')
      if(rec.one('group')&&!cur.group)cur.group=rec.one('group')
      if(rec.one('covering')&&!cur.covering)cur.covering=rec.one('covering')
      for(const h of rec.many('habitat'))if(!cur.habitat.includes(h))cur.habitat.push(h)
      for(const e of rec.many('eats'))if(!cur.eats.includes(e))cur.eats.push(e)
      for(const c of rec.many('can'))if(!cur.can.includes(c))cur.can.push(c)
      for(const c of rec.many('cannot'))if(!cur.cannot.includes(c))cur.cannot.push(c)
      for(const s of rec.many('sound'))if(!cur.sound.includes(s))cur.sound.push(s)
    }else if(rec.type==='k.commonsense.lives'){
      const loc=normKey(rec.one('in')??'')
      if(!loc)continue
      if(!livesIn.has(loc))livesIn.set(loc,new Set())
      for(const at of rec.many('at'))livesIn.get(loc).add(normKey(at))
    }else if(rec.type==='k.parts.whole'){
      const name=rec.one('name')
      if(name)addToIndex(partsByName,name,{name,gloss:rec.one('gloss')||'',has:rec.many('has'),source:'general-0'})
    }else if(rec.type==='k.food.food'){
      const name=rec.one('name')
      if(name)foods.set(normKey(name),{name,kind:rec.one('kind')||'',colour:rec.one('colour')||'',comesFrom:rec.one('comes_from')||'',source:'general-0'})
    }else if(rec.type==='k.wearables.wearable'){
      const name=rec.one('name')
      if(name)wearables.set(normKey(name),{name,kind:rec.one('kind')||'',wornOn:rec.one('worn_on')||'',source:'general-0'})
    }else if(rec.type==='k.commonsense.thing'){
      const name=rec.one('name')
      if(name)things.set(normKey(name),{name,at:rec.many('at'),source:'general-0'})
    }
  }
  return {animals,livesIn,partsByName,foods,wearables,things}
}

async function loadTaxonomyIndex(provider){
  const rows=await provider.queryDomain('taxonomy','SELECT id, sop FROM fact',[],0)
  const parents=new Map() // normName -> [{isA, dimension, source}]
  const relationScales=new Map() // key -> {type, key, scale}
  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.kinds.parent'){
      const name=rec.one('name')
      const isA=rec.one('is_a')
      if(!name||!isA)continue
      addToIndex(parents,name,{isA,dimension:rec.one('dimension')||'kind',source:'taxonomy-0'})
    }else if(rec.type==='k.kinds.relation'){
      const key=rec.one('key')
      const scale=rec.one('scale')
      if(key&&scale){
        relationScales.set(normKey(key),{type:rec.one('type')||'',key,scale:normKey(scale),source:'taxonomy-0'})
      }
    }
  }
  return {parents,relationScales}
}

async function loadBasicsIndex(provider){
  const rows=await provider.queryDomain('basics','SELECT id, sop FROM fact',[],0)
  const comparatives=new Map()
  const currenciesByIso2=new Map()
  const currenciesByCountry=new Map()
  const measures=new Map()
  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.values.comparative'){
      const label=rec.one('text')
      if(!label)continue
      comparatives.set(normKey(label),{
        label,
        scale:normKey(rec.one('scale')||''),
        way:normKey(rec.one('way')||'up'),
        degree:normKey(rec.one('degree')||'comparative'),
        source:'basics-0'
      })
    }else if(rec.type==='k.units.currency'){
      const code=rec.one('code')
      const name=rec.one('name')
      const unit=rec.one('unit')
      for(const country of rec.many('country')){
        const ck=normKey(country)
        if(!currenciesByCountry.has(ck))currenciesByCountry.set(ck,[])
        currenciesByCountry.get(ck).push({code,name,unit,source:'basics-0'})
      }
      if(code&&code.length===3){
        currenciesByIso2.set(code.slice(0,2).toUpperCase(),{code,name,unit,source:'basics-0'})
      }
    }else if(rec.type==='k.units.measure'){
      const key=rec.one('key')
      const counts=rec.one('counts')
      if(key&&counts)measures.set(normKey(key),counts)
    }
  }
  return {comparatives,currenciesByIso2,currenciesByCountry,measures}
}

async function loadDesignIndex(provider){
  const rows=await provider.queryDomain('design','SELECT id, sop FROM fact WHERE sop LIKE ? OR sop LIKE ? OR sop LIKE ?',['%k.charts.rule%','%k.diagrams.kind%','%k.expect.make%'],0)
  const chartRules=[]
  const diagramKinds=[]
  const expectMake=[]
  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.charts.rule'){
      chartRules.push({relationship:rec.one('relationship')||'',kind:rec.one('kind')||'',rank:parseNumberStr(rec.one('rank'))??1})
    }else if(rec.type==='k.diagrams.kind'){
      diagramKinds.push({name:rec.one('name')||'',about:rec.one('about')||''})
    }else if(rec.type==='k.expect.make'){
      expectMake.push({thing:rec.one('thing')||'',unit:rec.one('unit')||'',layout:rec.one('layout')||'',diagram:rec.one('diagram')||''})
    }
  }
  return {chartRules,diagramKinds,expectMake}
}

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
  // Attach basics-0 currency metadata onto unified country records when missing.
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
  cached={places,bio,general,taxonomy,basics,design}
  PROVIDER_CACHE.set(provider,cached)
  return cached
}

function emptyKb(commonsense){
  return {
    available:false,
    places:null,
    bio:null,
    general:null,
    taxonomy:null,
    basics:null,
    design:null,
    commonsense:commonsense??emptyCommonsense(),
    comparatives:new Map(),
    scaleFor(rel){
      return FALLBACK_SCALES[normKey(rel)]??null
    },
    isA(){return false},
    isAStatus(){return {status:'unknown',source:''}},
    canDo(){return {status:'unknown',source:''}},
    hasHabitat(){return {status:'unknown',source:''}},
    livesInWater(){return false},
    habitatsOf(){return []},
    lookupPerson(){return []},
    lookupCountry(){return null},
    lookupCity(){return []},
    lookupAnimal(){return null},
    knownTerm(){return false}
  }
}

export async function loadKbContext(runtime){
  const commonsense=runtime?.commonsense??await loadDefaultCommonsense().catch(()=>emptyCommonsense())
  const provider=runtime?.lib?.knowledgeProvider??runtime?.knowledgeProvider??runtime?.host?.kbProvider??null
  if(!provider||typeof provider.queryDomain!=='function'){
    return emptyKb(commonsense)
  }
  const idx=await getProviderIndexes(provider)
  const {places,bio,general,taxonomy,basics,design}=idx
  const comparatives=basics?.comparatives??new Map()

  function scaleFor(rel){
    const k=normKey(rel)
    const fromTax=taxonomy?.relationScales?.get(k)
    const fb=FALLBACK_SCALES[k]??null
    if(fromTax)return {scale:fromTax.scale,unit:fb?.unit??basics?.measures?.get(k)??'',way:fb?.way??'up',source:'taxonomy-0'}
    if(fb)return {...fb,source:'fallback'}
    return null
  }

  function ancestorSet(name,maxHops=3){
    const start=normKey(name)
    const out=new Set([start])
    if(!taxonomy?.parents)return out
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
    // A known entity with an explicit taxonomy parent or animal class that is disjoint from target is known negative.
    const taxParents=taxonomy?.parents?.get(nk)?.filter(p=>!p.dimension||p.dimension==='kind')??[]
    if(taxParents.length)return {status:'no',source:'taxonomy-0'}
    if(animal&&t!=='animal')return {status:'no',source:'general-0'}
    if(includeCommonsense&&commonsense?.lookup){
      const rows=commonsense.lookup(name,'is_a')
      if(rows.some(r=>r.polarity>0&&normKey(r.object)===t))return {status:'yes',source:'commonsense'}
      if(rows.some(r=>r.polarity<0&&normKey(r.object)===t))return {status:'no',source:'commonsense'}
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

  function hasHabitat(name,habitat){
    const nk=normKey(name)
    const hk=normKey(habitat)
    if(!nk||!hk)return {status:'unknown',source:''}
    const animal=general?.animals?.get(nk)
    if(!animal||!animal.habitat.length)return {status:'unknown',source:''}
    const habs=habitatsOf(nk)
    if(habs.includes(hk))return {status:'yes',source:'general-0'}
    return {status:'no',source:'general-0'}
  }

  function habitatsOf(name){
    const animal=general?.animals?.get(normKey(name))
    if(!animal)return []
    const out=new Set()
    for(const h of animal.habitat){
      const hk=normKey(h)
      out.add(hk)
      for(const at of (general?.livesIn?.get(hk)??[]))out.add(at)
    }
    return [...out]
  }

  function lookupPerson(nameOrSurname){
    const k=normKey(nameOrSurname)
    if(!k||!bio)return []
    const exact=bio.byFull.get(k)
    if(exact?.length)return exact
    return bio.bySurname.get(k)??[]
  }

  function lookupCountry(nameOrCode){
    return places?.countryByName?.get(normKey(nameOrCode))??null
  }

  function lookupCity(name){
    return places?.cityByName?.get(normKey(name))??[]
  }

  function lookupAnimal(name){
    return general?.animals?.get(normKey(name))??null
  }

  function knownTerm(term){
    const k=normKey(term)
    if(!k)return false
    if(places?.countryByName?.has(k)||places?.cityByName?.has(k)||places?.continents?.has(k)||places?.groups?.has(k))return true
    if(bio?.byFull?.has(k)||bio?.bySurname?.has(k))return true
    if(general?.animals?.has(k)||general?.foods?.has(k)||general?.wearables?.has(k)||general?.things?.has(k))return true
    if(taxonomy?.parents?.has(k))return true
    if(commonsense?.hasTerm?.(k))return true
    return false
  }

  return {
    available:Boolean(places||bio||general||taxonomy||basics||design),
    places,bio,general,taxonomy,basics,design,commonsense,comparatives,
    scaleFor,ancestorSet,isA,isAStatus,canDo,hasHabitat,habitatsOf,lookupPerson,lookupCountry,lookupCity,lookupAnimal,knownTerm
  }
}
