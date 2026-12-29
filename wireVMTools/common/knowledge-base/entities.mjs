// Entity index loaders and lookup APIs for knowledge-base.
// Covers places, biography, general (animals, foods, wearables, parts, roles, given names),
// taxonomy (parents, relations), basics (comparatives, steps, units, durations, currencies), and design.
// Browser-bundleable: zero node: imports, zero regex literals.
import {normKey,parseNumberStr,parseSopRecord,addToIndex,safeQueryDomain} from './util.mjs'

const CONTINENT_CODES=Object.freeze({
  eu:'Europe',
  af:'Africa',
  as:'Asia',
  na:'North America',
  sa:'South America',
  oc:'Oceania',
  an:'Antarctica'
})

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

export async function loadPlacesIndex(provider){
  const rows=await safeQueryDomain(provider,'places','SELECT id, sop FROM fact',[],2)
  if(!rows.length)return null
  const countriesByIso3=new Map()
  const iso2ToIso3=new Map()
  const countryNameToIso3=new Map()
  const cities=[]
  const cityByName=new Map()
  const capitalsByCountry=new Map()
  const rivers=[]
  const islands=[]
  const mountains=[]
  const lakes=[]
  const seas=[]
  const deserts=[]
  const regions=[]
  const continents=new Map()
  const groups=new Map()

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

  for(const item of pendingPsys2){
    const iso3=iso2ToIso3.get(item.code2)??(item.name?countryNameToIso3.get(normKey(item.name)):null)
    if(!iso3)continue
    const c=countriesByIso3.get(iso3)
    if(!c)continue
    if(!c.iso2)c.iso2=item.code2
    mergeCountryFields(c,item.patch)
  }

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
    countries,countriesByIso3,iso2ToIso3,countryByName,
    cities,cityByName,capitalCities,
    rivers,islands,mountains,lakes,seas,deserts,regions,continents,groups
  }
}

export async function loadBioIndex(provider){
  const rows=await safeQueryDomain(provider,'biography','SELECT id, sop FROM fact',[],0)
  if(!rows.length)return null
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

export async function loadGeneralIndex(provider){
  const rows=await safeQueryDomain(provider,'general','SELECT id, sop FROM fact',[],0)
  if(!rows.length)return null
  const animals=new Map()
  const livesIn=new Map()
  const partsByName=new Map()
  const foods=new Map()
  const wearables=new Map()
  const things=new Map()
  const roles=new Map()
  const givenNames=new Map()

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
    }else if(rec.type==='k.people.role'){
      const name=rec.one('name')
      if(name)roles.set(normKey(name),{name,kindOf:rec.one('kind_of')||'person',source:'general-0'})
    }else if(rec.type==='k.people.given_name'){
      const name=rec.one('name')
      const sex=normKey(rec.one('sex')??'')
      if(!name||!sex)continue
      const k=normKey(name)
      const holders=parseNumberStr(rec.one('holders'))??0
      const prev=givenNames.get(k)
      if(!prev||holders>prev.holders){
        givenNames.set(k,{name,sex,holders,band:rec.one('band')||'',source:'general-0'})
      }
    }
  }
  return {animals,livesIn,partsByName,foods,wearables,things,roles,givenNames}
}

function stripSourceSuffix(k){
  for(const suf of ['_code_source','_name_source','_label_source','_source']){
    if(k.length>suf.length&&k.endsWith(suf))return k.slice(0,-suf.length)
  }
  return k
}

function isMachineryRelationType(type){
  const t=normKey(type)
  for(const p of ['k.attributes.','k.kinds.','k.words.','k.actions.','k.scenes.','k.faces.','k.objects.part']){
    if(t.startsWith(p))return true
  }
  return false
}

export async function loadTaxonomyIndex(provider){
  const rows=await safeQueryDomain(provider,'taxonomy','SELECT id, sop FROM fact',[],0)
  if(!rows.length)return null
  const parents=new Map()
  const relationScales=new Map()
  const relationsByKey=new Map()
  const relationsByType=new Map()
  const entityRelationsByKey=new Map()
  const attributeFound=new Map()
  const attributes=new Map()
  const seedSet=new Set()
  const addSeed=w=>{
    const nw=normKey(w)
    if(nw&&!nw.includes(' ')&&!nw.includes('_')&&nw.length>=3)seedSet.add(nw)
  }
  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.kinds.parent'){
      const name=rec.one('name')
      const isA=rec.one('is_a')
      if(!name||!isA)continue
      addToIndex(parents,name,{isA,dimension:rec.one('dimension')||'kind',source:'taxonomy-0'})
    }else if(rec.type==='k.attributes.found'){
      const attribute=rec.one('attribute')||''
      const key=rec.one('key')||''
      const type=rec.one('type')||''
      if(!attribute||!key)continue
      addToIndex(attributeFound,attribute,{
        attribute,
        key,
        type,
        world:rec.one('world')||'',
        covers:rec.one('covers')||'',
        source:'taxonomy-0'
      })
      addSeed(attribute)
      addSeed(key)
    }else if(rec.type==='k.attributes.attribute'){
      const name=rec.one('name')||''
      if(!name)continue
      attributes.set(normKey(name),{
        name,
        holds:rec.one('holds')||'',
        aspect:rec.one('aspect')||'',
        about:rec.one('about')||'',
        source:'taxonomy-0'
      })
      addSeed(name)
    }else if(rec.type==='k.kinds.relation'){
      const type=rec.one('type')||''
      const key=rec.one('key')||''
      const scale=normKey(rec.one('scale')??'')
      const info={
        type,key,
        subject:rec.one('subject')||'',
        object:rec.one('object')||'',
        objectType:rec.one('object_type')||'',
        scale,
        found:rec.one('found')||'',
        source:'taxonomy-0'
      }
      if(key)addToIndex(relationsByKey,key,info)
      if(type)addToIndex(relationsByType,type,info)
      if(key&&scale)relationScales.set(normKey(key),{type,key,scale,source:'taxonomy-0'})
      if(key&&!isMachineryRelationType(type)){
        const nk=normKey(key)
        const baseKey=stripSourceSuffix(nk)
        if(baseKey===nk){
          addToIndex(entityRelationsByKey,nk,info)
          addSeed(nk)
        }else{
          addToIndex(entityRelationsByKey,baseKey,{...info,key:baseKey})
          addSeed(baseKey)
        }
        if(normKey(type)==='k.units.currency'&&nk==='country'){
          addToIndex(entityRelationsByKey,'currency',{...info,key:'currency',subject:'country'})
          addSeed('currency')
        }
      }
    }
  }
  return {
    parents,relationScales,relationsByKey,relationsByType,
    entityRelationsByKey,attributeFound,attributes,
    relationSeedTerms:[...seedSet]
  }
}

export async function loadBasicsIndex(provider){
  const rows=await safeQueryDomain(provider,'basics','SELECT id, sop FROM fact',[],0)
  if(!rows.length)return null
  const comparatives=new Map()
  const comparativeSenses=new Map()
  const stepsByName=new Map()
  const scales=new Map()
  const currenciesByIso2=new Map()
  const currenciesByCode=new Map()
  const currenciesByCountry=new Map()
  const measures=new Map()
  const measureUnits=new Map()
  const units=new Map()
  const unitList=[]
  const durations=new Map()
  const colours=new Set()

  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.colours.colour'){
      const name=normKey(rec.one('name')??'')
      if(name)colours.add(name)
      const family=normKey(rec.one('family')??'')
      if(family)colours.add(family)
    }else if(rec.type==='k.values.comparative'){
      const label=rec.one('text')
      if(!label)continue
      const k=normKey(label)
      const entry={
        label,
        scale:normKey(rec.one('scale')||''),
        way:normKey(rec.one('way')||'up'),
        degree:normKey(rec.one('degree')||'comparative'),
        source:'basics-0'
      }
      addToIndex(comparativeSenses,k,entry)
      // Keep the later entry when a word has multiple scales (matching historical weight over brightness for "lighter").
      comparatives.set(k,entry)
    }else if(rec.type==='k.values.step'){
      const name=rec.one('name')
      const scale=normKey(rec.one('scale')??'')
      const rank=parseNumberStr(rec.one('rank'))
      if(name&&scale&&rank!==null){
        addToIndex(stepsByName,name,{name,scale,rank,source:'basics-0'})
      }
    }else if(rec.type==='k.values.scale'){
      const name=rec.one('name')
      if(name)scales.set(normKey(name),{name,about:rec.one('about')||'',steps:parseNumberStr(rec.one('steps')),source:'basics-0'})
    }else if(rec.type==='k.units.currency'){
      const code=rec.one('code')?.toUpperCase()??''
      const name=rec.one('name')||''
      const namePlural=rec.one('name_plural')||''
      const unit=rec.one('unit')||''
      const unitPlural=rec.one('unit_plural')||''
      const entry={code,name,namePlural,unit,unitPlural,countries:rec.many('country'),source:'basics-0'}
      if(code)currenciesByCode.set(code,entry)
      if(code&&code.length===3)currenciesByIso2.set(code.slice(0,2).toUpperCase(),entry)
      for(const country of entry.countries){
        addToIndex(currenciesByCountry,country,entry)
      }
    }else if(rec.type==='k.units.measure'){
      const key=rec.one('key')
      const counts=rec.one('counts')
      const unit=rec.one('unit')
      if(key&&counts)measures.set(normKey(key),counts)
      if(key&&unit)measureUnits.set(normKey(key),unit)
      if(counts)measureUnits.set(normKey(counts),counts)
    }else if(rec.type==='k.units.unit'){
      const name=rec.one('name')
      const symbol=rec.one('symbol')||''
      const quantity=normKey(rec.one('quantity')||'')
      const factor=parseNumberStr(rec.one('factor'))
      const offset=parseNumberStr(rec.one('offset'))
      if(!name||factor===null)continue
      const entry={name,symbol,quantity,factor,offset:offset??0,system:rec.one('system')||'',source:'basics-0'}
      unitList.push(entry)
      units.set(normKey(name),entry)
      if(symbol){
        const sk=normKey(symbol)
        if(!units.has(sk))units.set(sk,entry)
        // Preserve case-sensitive symbols like 'K' vs 'k' by exact lowercase when unambiguous.
      }
    }else if(rec.type==='k.time.duration'){
      const name=rec.one('name')
      const count=parseNumberStr(rec.one('count')??rec.one('count_about'))
      const unit=normKey(rec.one('unit')??'')
      if(!name)continue
      const k=normKey(name)
      const list=durations.get(k)??[]
      list.push({name,count,unit,source:'basics-0'})
      durations.set(k,list)
    }
  }
  return {
    comparatives,comparativeSenses,stepsByName,scales,
    currenciesByIso2,currenciesByCode,currenciesByCountry,
    measures,measureUnits,units,unitList,durations,colours
  }
}

export async function loadDesignIndex(provider){
  const rows=await safeQueryDomain(provider,'design','SELECT id, sop FROM fact WHERE sop LIKE ? OR sop LIKE ? OR sop LIKE ?',['%k.charts.rule%','%k.diagrams.kind%','%k.expect.make%'],0)
  if(!rows.length)return null
  const chartRules=[]
  const diagramKinds=[]
  const expectMake=[]
  for(const row of rows){
    const rec=parseSopRecord(row.sop)
    if(!rec)continue
    if(rec.type==='k.charts.rule'){
      chartRules.push({
        relationship:rec.one('relationship')||'',
        kind:rec.one('kind')||'',
        rank:parseNumberStr(rec.one('rank'))??1,
        pointsMin:parseNumberStr(rec.one('points_min')),
        categoriesMax:parseNumberStr(rec.one('categories_max')),
        series:rec.one('series')||'',
        about:rec.one('about')||'',
        source:'design-0'
      })
    }else if(rec.type==='k.diagrams.kind'){
      diagramKinds.push({
        name:rec.one('name')||'',
        form:rec.one('form')||'',
        about:rec.one('about')||'',
        structure:rec.many('structure'),
        layout:rec.many('layout'),
        arranged:rec.many('arranged'),
        edges:rec.one('edges')||'',
        roles:rec.many('role'),
        groups:rec.one('groups')||'',
        usualFor:rec.many('usual_for'),
        source:'design-0'
      })
    }else if(rec.type==='k.expect.make'){
      expectMake.push({
        thing:rec.one('thing')||'',
        unit:rec.one('unit')||'',
        min:parseNumberStr(rec.one('min')),
        max:parseNumberStr(rec.one('max')),
        typical:parseNumberStr(rec.one('typical')),
        layout:rec.one('layout')||'',
        diagram:rec.one('diagram')||'',
        about:rec.one('about')||'',
        source:'design-0'
      })
    }
  }
  return {chartRules,diagramKinds,expectMake}
}

export function createEntityHelpers({places,bio,general,taxonomy,basics,commonsense}){
  function lookupCountry(nameOrCode){
    const k=normKey(nameOrCode)
    if(!k||!places)return null
    return places.countryByName.get(k)??null
  }

  function lookupCity(name){
    const k=normKey(name)
    if(!k||!places)return []
    return places.cityByName.get(k)??[]
  }

  function lookupPerson(nameOrSurname,{allowSurname=true}={}){
    const k=normKey(nameOrSurname)
    if(!k||!bio)return []
    const exact=bio.byFull.get(k)
    if(exact?.length)return exact
    if(!allowSurname||k.includes(' '))return []
    return bio.bySurname.get(k)??[]
  }

  function lookupAnimal(name){
    const k=normKey(name)
    if(!k||!general)return null
    return general.animals.get(k)??null
  }

  function lookupCurrency(query,dir='any'){
    const q=normKey(query)
    if(!q||!basics)return []
    const out=[],seen=new Set()
    const push=c=>{
      if(!c||seen.has(c.code))return
      seen.add(c.code)
      out.push(c)
    }
    if(dir!=='in'){
      const byCode=basics.currenciesByCode.get(q.toUpperCase())
      if(byCode)push(byCode)
      const byCountry=basics.currenciesByCountry.get(q)
      if(byCountry)for(const c of byCountry)push(c)
      const country=lookupCountry(q)
      if(country){
        const bc=basics.currenciesByCountry.get(normKey(country.name))
        if(bc)for(const c of bc)push(c)
        if(country.iso2)push(basics.currenciesByIso2.get(country.iso2))
      }
    }
    if(dir!=='out'){
      for(const c of basics.currenciesByCode.values()){
        if(normKey(c.name)===q||normKey(c.namePlural)===q||normKey(c.unit)===q||normKey(c.unitPlural)===q||normKey(c.code)===q){
          push(c)
        }
      }
    }
    return out
  }

  function resolveEntity(mention,{singularFn=null}={}){
    const raw=String(mention??'').trim()
    const k=normKey(raw)
    if(!k)return null
    const country=lookupCountry(k)
    if(country)return {kind:'country',id:country.iso3||k,label:country.name,record:country,source:'places-2'}
    const cities=lookupCity(k)
    if(cities.length){
      const best=cities.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
      return {kind:'city',id:best.id||k,label:best.canonical||best.name,record:best,source:'places-2'}
    }
    const people=lookupPerson(k)
    if(people.length){
      const best=people[0]
      return {kind:'person',id:best.id,label:best.name,record:best,candidates:people,source:'biography-0'}
    }
    const sk=typeof singularFn==='function'?normKey(singularFn(k)):k
    const animal=lookupAnimal(k)??lookupAnimal(sk)
    if(animal)return {kind:'animal',id:'animal:'+normKey(animal.name),label:animal.name,record:animal,source:'general-0'}
    const food=general?.foods?.get(k)??general?.foods?.get(sk)
    if(food)return {kind:'food',id:'food:'+normKey(food.name),label:food.name,record:food,source:'general-0'}
    const wear=general?.wearables?.get(k)??general?.wearables?.get(sk)
    if(wear)return {kind:'wearable',id:'wearable:'+normKey(wear.name),label:wear.name,record:wear,source:'general-0'}
    return null
  }

  function factsOf(entityOrName,{singularFn=null}={}){
    const name=typeof entityOrName==='string'?entityOrName:(entityOrName?.label??entityOrName?.name??'')
    const k=normKey(name)
    if(!k)return []
    const out=[]
    const push=(relation,value,source,extra={})=>{
      if(value===null||value===undefined||value==='')return
      out.push({subject:name,relation,value:String(value),source,...extra})
    }
    const country=lookupCountry(k)
    if(country){
      if(country.capital)push('capital',country.capital,'places-2')
      if(country.continent)push('continent',country.continent,'places-2')
      if(country.population!==null)push('population',country.population,'places-2',{numValue:country.population,unit:'people'})
      if(country.area!==null)push('area',country.area,'places-2',{numValue:country.area,unit:'km²'})
      if(country.currencyCode)push('currency',country.currencyCode,'places-2')
    }
    const cities=lookupCity(k)
    if(cities.length){
      const best=cities.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
      if(best.country)push('country',best.country,'places-2')
      if(best.capitalOf)push('capital_of',best.capitalOf,'places-2')
      if(best.population!==null)push('population',best.population,'places-2',{numValue:best.population,unit:'people'})
    }
    const people=lookupPerson(k)
    if(people.length){
      const best=people[0]
      if(best.birthYear!==null)push('birth_year',best.birthYear,'biography-0',{numValue:best.birthYear,unit:'year'})
      if(best.birthplace)push('birthplace',best.birthplace,'biography-0')
      if(best.occupation)push('occupation',best.occupation,'biography-0')
    }
    const sk=typeof singularFn==='function'?normKey(singularFn(k)):k
    const animal=lookupAnimal(k)??lookupAnimal(sk)
    if(animal){
      if(animal.animalClass)push('is_a',animal.animalClass,'general-0')
      if(animal.legs!==null)push('legs',animal.legs,'general-0',{numValue:animal.legs,unit:'legs'})
      for(const h of animal.habitat)push('habitat',h,'general-0')
      for(const e of animal.eats)push('eats',e,'general-0')
      for(const c of animal.can)push('can',c,'general-0')
      for(const c of animal.cannot)push('can',c,'general-0',{polarity:'neg'})
    }
    for(const p of (taxonomy?.parents?.get(k)??taxonomy?.parents?.get(sk)??[])){
      if(!p.dimension||p.dimension==='kind')push('is_a',p.isA,'taxonomy-0')
    }
    if(commonsense?.lookup){
      for(const r of commonsense.lookup(name,'is_a')){
        push('is_a',r.object,'commonsense',{polarity:r.polarity<0?'neg':'pos'})
      }
    }
    return out
  }

  return {lookupCountry,lookupCity,lookupPerson,lookupAnimal,lookupCurrency,resolveEntity,factsOf}
}
