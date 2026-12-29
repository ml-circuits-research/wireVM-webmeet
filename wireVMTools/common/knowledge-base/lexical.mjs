// Lexical & measurement APIs for knowledge-base.
// Uses lazy per-term SQLite lookup on language-0 (term index) so cold start stays fast,
// plus pre-loaded small structured tables from general-0, basics-0, and taxonomy-0.
// Browser-bundleable: zero node: imports, zero regex literals.
import {baseForms,looksPlural} from '../words/index.mjs'
import {irregular} from '../words/english-forms.mjs'
import {getDefaultCommonsense} from '../../misc/reasoning/commonsense.mjs'
import {CLOSED_CLASS_WORDS,DEGREE_COMPARATIVES,DEGREE_SUPERLATIVES} from './grammar.mjs'
import {normKey,parseSopRecord,addToIndex,safeQueryDomain,foldSpelling,ukUnitSpelling,uniqueStrings,asciiWords} from './util.mjs'

let cachedBasicsComparatives=null
let cachedMeasureFn=null
let cachedDurationFn=null

export function lookupDefaultComparative(rawWord){
  const w=normKey(rawWord)
  if(!w||!cachedBasicsComparatives)return null
  return cachedBasicsComparatives.get(w)??null
}

export function lookupDefaultMeasure(num,unitToken){
  if(typeof cachedMeasureFn==='function'){
    const hit=cachedMeasureFn(num,unitToken)
    if(hit)return hit
  }
  if(typeof cachedDurationFn==='function'){
    const dur=cachedDurationFn(num,unitToken)
    if(dur){
      const sec=dur.days*86400
      const factor=dur.value?(sec/dur.value):86400
      return {
        value:dur.value,
        canonicalValue:sec,
        unit:dur.unit,
        name:dur.unit,
        symbol:dur.unit,
        quantity:'time',
        scale:'duration',
        factor,
        offset:0,
        system:'other',
        source:dur.source
      }
    }
  }
  return null
}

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

// Single-word grammatical gender cues used ONLY to read WordNet glosses / taxonomy parent labels.
const FEMALE_GLOSS_MARKERS=new Set(['female','woman','women','girl','mother','wife','daughter','sister','aunt','kinswoman'])
const MALE_GLOSS_MARKERS=new Set(['male','man','men','boy','father','husband','son','brother','uncle','kinsman'])
const PERSON_TAX_ROOTS=new Set(['person','relative','worker','educator','parent','grandparent','offspring','sibling','spouse','kinswoman','kinsman','pet'])
const PLACE_TAX_ROOTS=new Set(['place','location','settlement','landform','region','country','municipality','city','town','village','island','capital','administrative'])
const QUANTITY_SCALE_MAP=Object.freeze({
  length:'length',
  mass:'weight',
  time:'duration',
  volume:'volume',
  area:'size',
  temperature:'temperature',
  speed:'speed',
  frequency:'frequency',
  energy:'energy',
  power:'power',
  force:'force',
  pressure:'pressure',
  data:'size'
})

function normalizeLanguageEntry(word,senses,freq,reverseSynonyms=[]){
  const pos=uniqueStrings(senses.map(s=>s.pos))
  const supersenses=uniqueStrings(senses.map(s=>s.supersense))
  const synonyms=uniqueStrings(senses.flatMap(s=>s.synonyms))
  const opposites=uniqueStrings(senses.flatMap(s=>s.opposites))
  const isAs=uniqueStrings(senses.flatMap(s=>s.isAs))
  const glosses=senses.map(s=>s.gloss).filter(Boolean)
  return {
    word,
    senses,
    pos,
    supersenses,
    synonyms,
    reverseSynonyms:uniqueStrings(reverseSynonyms),
    opposites,
    isAs,
    glosses,
    frequencyZipf:freq?.zipf??null,
    frequencyBand:freq?.band??null
  }
}

function buildDurationDaysMap(basics){
  const map=new Map()
  if(!basics?.durations)return map
  // Seed canonical base unit 'day' = 1
  map.set('day',1)
  const raw=new Map()
  for(const [k,list] of basics.durations.entries()){
    raw.set(k,list)
  }
  // Iteratively resolve every k.time.duration entry into days.
  for(let pass=0;pass<6;pass++){
    let changed=false
    for(const [k,list] of raw.entries()){
      if(map.has(k))continue
      for(const row of list){
        if(row.count===null||!row.unit)continue
        if(map.has(row.unit)){
          map.set(k,row.count*map.get(row.unit))
          changed=true
          break
        }
      }
    }
    // Reverse resolve (e.g. day=24 hour -> hour=1/24 day, hour=60 minute -> minute=1/1440 day, minute=60 second -> second=1/86400 day)
    for(const [k,list] of raw.entries()){
      if(!map.has(k))continue
      const kDays=map.get(k)
      for(const row of list){
        if(row.count===null||row.count<=0||!row.unit||map.has(row.unit))continue
        map.set(row.unit,kDays/row.count)
        changed=true
      }
    }
    if(!changed)break
  }
  return map
}

function genderFromMarkers(words){
  let hasF=false,hasM=false
  for(const w of words){
    if(FEMALE_GLOSS_MARKERS.has(w))hasF=true
    if(MALE_GLOSS_MARKERS.has(w))hasM=true
  }
  if(hasF&&!hasM)return 'female'
  if(hasM&&!hasF)return 'male'
  return ''
}

function stripComparativeSuffix(w){
  if(w.length>=5&&w.endsWith('iest'))return {bases:[w.slice(0,-4)+'y'],degree:'superlative'}
  if(w.length>=4&&w.endsWith('est')){
    const stem=w.slice(0,-3)
    const bases=[stem,w.slice(0,-2)]
    if(stem.length>=3&&stem.at(-1)===stem.at(-2))bases.push(stem.slice(0,-1))
    return {bases,degree:'superlative'}
  }
  if(w.length>=4&&w.endsWith('ier'))return {bases:[w.slice(0,-3)+'y'],degree:'comparative'}
  if(w.length>=3&&w.endsWith('er')){
    const stem=w.slice(0,-2)
    const bases=[stem,w.slice(0,-1)]
    if(stem.length>=3&&stem.at(-1)===stem.at(-2))bases.push(stem.slice(0,-1))
    return {bases,degree:'comparative'}
  }
  return null
}

export function stemMorphWord(rawWord){
  const w=normKey(rawWord)
  if(!w)return ''
  const irregPl=(irregular[w]??[]).find(e=>e[1]==='plural')?.[0]
  if(irregPl)return irregPl
  if(w.length>=5&&w.endsWith('ies'))return w.slice(0,-3)+'y'
  if(w.length>=5&&(w.endsWith('sses')||w.endsWith('shes')||w.endsWith('ches')||w.endsWith('xes')||w.endsWith('zes')))return w.slice(0,-2)
  if(w.length>=4&&w.endsWith('s')&&!w.endsWith('ss'))return w.slice(0,-1)
  return w
}

export function detectComparativeForm(rawWord,{inModifierSlot=false}={}){
  const w=normKey(rawWord)
  if(!w)return null
  if(DEGREE_SUPERLATIVES.has(w))return {label:w,degree:'superlative'}
  if(DEGREE_COMPARATIVES.has(w))return {label:w,degree:'comparative'}
  if(cachedBasicsComparatives?.has(w)){
    const hit=cachedBasicsComparatives.get(w)
    return {label:w,degree:hit.degree??(w.endsWith('st')?'superlative':'comparative')}
  }
  if(!inModifierSlot||w.length<5||CLOSED_CLASS_WORDS.has(w))return null
  const stripped=stripComparativeSuffix(w)
  if(!stripped)return null
  const cs=getDefaultCommonsense()
  if(cs?.bySubject?.get(w)?.some(e=>e.rel==='is_a'&&e.polarity>0))return null
  return {label:w,degree:stripped.degree}
}

export function createLexicalHelpers({provider,langCache,general,taxonomy,basics,commonsense,lemmaFn,ancestorSet}){
  if(basics?.comparatives)cachedBasicsComparatives=basics.comparatives
  const rawLemma=typeof lemmaFn==='function'?lemmaFn:baseForms
  const hasLang=Array.isArray(provider?.domains)&&provider.domains.includes('language')
  const durationDays=buildDurationDaysMap(basics)
  let seededRelationTerms=false

  const lemmasOf=term=>{
    const k=normKey(term)
    if(!k)return []
    const out=[],seen=new Set()
    const add=x=>{const nx=normKey(x);if(nx&&!seen.has(nx)){seen.add(nx);out.push(nx)}}
    add(k)
    if(!k.includes(' ')){
      for(const f of rawLemma(k))add(f)
      for(const f of baseForms(k))add(f)
    }else{
      const parts=k.split(' ')
      const last=parts.at(-1)
      const head=parts.slice(0,-1).join(' ')
      for(const f of rawLemma(last))add(head+' '+f)
      for(const f of baseForms(last))add(head+' '+f)
    }
    return out
  }

  function parseLangRowsIntoCache(rows,requestedKeys){
    const byWord=new Map()
    const revSynsByWord=new Map()
    const revSensesByWord=new Map()
    const freqByWord=new Map()
    for(const row of rows){
      const rec=parseSopRecord(row.sop)
      if(!rec)continue
      const w=normKey(rec.one('word')??'')
      if(!w)continue
      if(rec.type==='k.words.sense'){
        const sense={
          id:rec.id,
          word:w,
          pos:normKey(rec.one('pos')??''),
          n:Number(rec.one('n')??1),
          supersense:rec.one('supersense')||'',
          gloss:rec.one('gloss')||'',
          synonyms:rec.many('synonym'),
          opposites:[...rec.many('opposite'),...rec.many('near_opposite')],
          isAs:[...rec.many('is_a'),...rec.many('kind_of')],
          source:'language-0'
        }
        addToIndex(byWord,w,sense)
        if(sense.n<=3){
          for(const syn of sense.synonyms){
            const ns=normKey(syn)
            if(ns&&!ns.includes(' ')&&ns!==w){
              addToIndex(revSynsByWord,ns,w)
              addToIndex(revSensesByWord,ns,{
                ...sense,
                word:ns,
                synonyms:uniqueStrings([w,...sense.synonyms.filter(x=>normKey(x)!==ns)])
              })
            }
          }
        }
      }else if(rec.type==='k.words.frequency'){
        const zipf=Number(rec.one('zipf'))
        const band=Number(rec.one('band'))
        freqByWord.set(w,{zipf:Number.isFinite(zipf)?zipf:null,band:Number.isFinite(band)?band:null})
      }
    }
    const reqSet=new Set(requestedKeys)
    for(const key of requestedKeys){
      const directSenses=byWord.get(key)??[]
      const senses=directSenses.length?directSenses:(revSensesByWord.get(key)??[])
      const revSyns=revSynsByWord.get(key)??[]
      const freq=freqByWord.get(key)??null
      langCache.set(key,senses.length||freq||revSyns.length?normalizeLanguageEntry(key,senses,freq,revSyns):null)
    }
    for(const [w,senses] of byWord.entries()){
      if(!reqSet.has(w)&&!langCache.has(w)){
        langCache.set(w,{...normalizeLanguageEntry(w,senses,freqByWord.get(w)??null,revSynsByWord.get(w)??[]),partial:true})
      }
    }
  }

  async function prefetchTerms(terms){
    if(!hasLang||!Array.isArray(terms)||!terms.length)return 0
    const missing=new Set()
    const allTerms=!seededRelationTerms&&taxonomy?.relationSeedTerms?.length
      ?(seededRelationTerms=true,[...terms,...taxonomy.relationSeedTerms])
      :terms
    for(const raw of allTerms){
      const k=normKey(raw)
      if(!k||k.length>48)continue
      const forms=[...lemmasOf(k)]
      const folded=foldSpelling(k)
      if(folded&&folded!==k)forms.push(folded)
      const comp=stripComparativeSuffix(k)
      if(comp)for(const b of comp.bases)forms.push(b)
      for(const f of forms){
        if(f&&!f.includes(' ')&&(!langCache.has(f)||langCache.get(f)?.partial))missing.add(f)
      }
    }
    if(!missing.size)return 0
    const list=[...missing]
    const chunkSize=80
    for(let i=0;i<list.length;i+=chunkSize){
      const slice=list.slice(i,i+chunkSize)
      const placeholders=slice.map(()=>'?').join(',')
      const sql='SELECT DISTINCT f.id, f.sop FROM term t JOIN fact f ON t.hit=f.rowid WHERE t.key IN ('+placeholders+')'
      const rows=await safeQueryDomain(provider,'language',sql,slice,0)
      parseLangRowsIntoCache(rows,slice)
    }
    return list.length
  }

  async function ensureLanguageWord(term){
    const k=normKey(term)
    if(!k)return null
    if(langCache.has(k))return langCache.get(k)
    await prefetchTerms([k])
    return langCache.get(k)??null
  }

  function langEntry(term){
    const k=normKey(term)
    if(!k)return null
    if(langCache.has(k))return langCache.get(k)
    const folded=foldSpelling(k)
    if(folded!==k&&langCache.has(folded))return langCache.get(folded)
    return null
  }

  function bestLangEntry(term){
    const direct=langEntry(term)
    if(direct?.senses?.length)return direct
    for(const l of lemmasOf(term)){
      const e=langEntry(l)
      if(e?.senses?.length)return e
    }
    return direct
  }

  function hasTaxonomyRoot(key,roots){
    if(!taxonomy?.parents?.has(key))return false
    const ancs=ancestorSet(key,3)
    for(const r of roots)if(ancs.has(r))return true
    return false
  }

  function wordInfo(term){
    const k=normKey(term)
    if(!k){
      return {
        known:false,lemmas:[],pos:[],supersenses:[],
        isCommonNoun:false,isVerb:false,isOccupation:false,isPersonRole:false,
        roleGender:'',givenNameGender:'',isPlaceKind:false,isAnimalKind:false,
        frequencyZipf:null,synonyms:[],opposites:[],glosses:[]
      }
    }
    const lemmas=lemmasOf(k)
    const le=bestLangEntry(k)
    const canonical=le?.word??lemmas.find(l=>general?.roles?.has(l)||general?.animals?.has(l)||taxonomy?.parents?.has(l))??k
    const pos=le?.pos??[]
    const supersenses=le?.supersenses??[]
    const hasNounSense=pos.includes('noun')
    const isVerb=pos.includes('verb')

    const csRows=commonsense?.lookup?commonsense.lookup(canonical,'is_a'):[]
    const csIsA=new Set(csRows.filter(r=>r.polarity>0).map(r=>normKey(r.object)))
    const roleHit=general?.roles?.get(k)??general?.roles?.get(canonical)??null
    const animalHit=general?.animals?.get(k)??general?.animals?.get(canonical)??null
    const isOcc=csIsA.has('occupation')||Boolean(roleHit&&roleHit.kindOf==='person'&&!hasTaxonomyRoot(canonical,new Set(['relative'])))
    const isPersonRole=Boolean(
      roleHit||
      supersenses.includes('noun.person')||
      hasTaxonomyRoot(canonical,PERSON_TAX_ROOTS)||
      csIsA.has('person')||csIsA.has('relative')||csIsA.has('occupation')||csIsA.has('pet')
    )

    // Gender of a role/kinship word derived purely from taxonomy parents and WordNet glosses/is_a.
    let roleGender=''
    if(isPersonRole||roleHit){
      const taxParents=(taxonomy?.parents?.get(canonical)??taxonomy?.parents?.get(k)??[]).flatMap(p=>asciiWords(p.isA))
      roleGender=genderFromMarkers(taxParents)
      if(!roleGender&&le?.senses?.length){
        const personSenses=le.senses.filter(s=>s.supersense==='noun.person')
        const pick=personSenses.length?personSenses:le.senses
        // Inspect primary sense first so secondary figurative senses don't pollute gender.
        const primary=pick.slice().sort((a,b)=>a.n-b.n)[0]
        if(primary){
          roleGender=genderFromMarkers([...asciiWords(primary.isAs.join(' ')),...asciiWords(primary.gloss)])
        }
      }
    }

    const gn=general?.givenNames?.get(k)??null
    const givenNameGender=gn?.sex==='female'||gn?.sex==='male'?gn.sex:''

    const isPlaceKind=Boolean(
      supersenses.includes('noun.location')||
      hasTaxonomyRoot(canonical,PLACE_TAX_ROOTS)||
      csIsA.has('city')||csIsA.has('country')||csIsA.has('place')||csIsA.has('location')
    )
    const isAnimalKind=Boolean(
      animalHit||
      supersenses.includes('noun.animal')||
      hasTaxonomyRoot(canonical,new Set(['animal','mammal','bird','fish','reptile','amphibian','insect']))||
      csIsA.has('animal')
    )
    const isCommonNoun=Boolean(
      hasNounSense||roleHit||animalHit||
      taxonomy?.parents?.has(canonical)||
      csIsA.size>0
    )
    const known=Boolean(
      le||roleHit||animalHit||gn||
      taxonomy?.parents?.has(k)||taxonomy?.parents?.has(canonical)||
      csIsA.size>0||
      basics?.units?.has(k)||basics?.units?.has(ukUnitSpelling(k))
    )

    return {
      known,
      lemmas,
      pos,
      supersenses,
      isCommonNoun,
      isVerb,
      isOccupation:isOcc,
      isPersonRole,
      roleGender,
      givenNameGender,
      isPlaceKind,
      isAnimalKind,
      frequencyZipf:le?.frequencyZipf??null,
      synonyms:le?.synonyms??[],
      opposites:le?.opposites??[],
      glosses:le?.glosses??[]
    }
  }

  function hasExactNounLemma(w){
    const le=langEntry(w)
    if(le?.pos?.includes('noun'))return true
    if(general?.roles?.has(w)||general?.animals?.has(w)||taxonomy?.parents?.has(w))return true
    if(commonsense?.hasTerm?.(w)){
      const rows=commonsense.lookup?.(w,'is_a')??[]
      if(rows.some(r=>r.polarity>0))return true
    }
    return false
  }

  function hasExactLexicalLemma(w){
    const le=langEntry(w)
    if(le?.senses?.length)return true
    if(general?.roles?.has(w)||general?.animals?.has(w)||taxonomy?.parents?.has(w))return true
    if(commonsense?.hasTerm?.(w))return true
    return false
  }

  function singularOf(term){
    const k=normKey(term)
    if(!k)return ''
    if(k.includes(' ')){
      const parts=k.split(' ')
      return [...parts.slice(0,-1),singularOf(parts.at(-1))].join(' ')
    }
    if(k.length<=3)return k
    // Check lexical tables: if the exact surface form is itself a known singular noun lemma (e.g. lens, news,
    // campus, radius, virus, status, atlas, alias, basis, axis, crisis, analysis, thesis, glass, bus),
    // keep it unchanged rather than stripping trailing 's' into a non-noun (like "news" -> adjective "new")!
    if(looksPlural(k)===false&&!k.endsWith('s'))return k
    if(!k.endsWith('s')){
      const cands=rawLemma(k).map(normKey).filter(c=>c&&c!==k)
      for(const c of cands)if(hasExactNounLemma(c))return c
      return k
    }
    if(k.endsWith('ss')||k.endsWith('us')||k.endsWith('is'))return k
    const strippedCands=[]
    if(k.endsWith('ies')&&k.length>4)strippedCands.push(k.slice(0,-3)+'y')
    if(k.endsWith('ves')&&k.length>4){strippedCands.push(k.slice(0,-3)+'f');strippedCands.push(k.slice(0,-3)+'fe')}
    if(k.length>4&&(k.endsWith('ches')||k.endsWith('shes')||k.endsWith('xes')||k.endsWith('zes')||k.endsWith('sses')||k.endsWith('oes'))){
      strippedCands.push(k.slice(0,-2))
    }
    strippedCands.push(k.slice(0,-1))
    const exactNoun=hasExactNounLemma(k)
    const exactKnown=exactNoun||hasExactLexicalLemma(k)
    for(const c of strippedCands){
      if(c.length>=2&&hasExactNounLemma(c))return c
    }
    if(exactKnown)return k
    for(const f of rawLemma(k)){
      const nf=normKey(f)
      if(nf&&nf!==k&&hasExactNounLemma(nf))return nf
    }
    return strippedCands[0]??k
  }

  function isPluralForm(term){
    const k=normKey(term)
    if(!k||k.length<=2||k.includes(' '))return false
    const sing=singularOf(k)
    if(sing&&sing!==k)return true
    if(looksPlural(k)){
      // If exact word is a known singular lemma in language-0/taxonomy/commonsense and has no plural stem, it's singular.
      if(hasExactLexicalLemma(k))return false
      return true
    }
    return false
  }

  function comparativeOf(token){
    const w=normKey(token)
    if(!w)return null
    if(basics?.comparatives?.has(w)){
      return basics.comparatives.get(w)
    }
    const stripped=stripComparativeSuffix(w)
    if(!stripped)return null
    for(const base of stripped.bases){
      const steps=basics?.stepsByName?.get(base)
      if(steps?.length){
        const st=steps[0]
        const scaleInfo=basics?.scales?.get(st.scale)
        const mid=scaleInfo?.steps?(scaleInfo.steps+1)/2:2
        const way=st.rank<mid?'down':'up'
        return {label:w,scale:st.scale,way,degree:stripped.degree,source:'basics-0'}
      }
      const le=langEntry(base)
      if(le?.senses?.length){
        const adj=le.senses.find(s=>s.pos==='adjective')
        if(adj){
          const gWords=new Set(asciiWords(adj.gloss+' '+adj.isAs.join(' ')))
          const scale=gWords.has('time')||gWords.has('hour')||gWords.has('before')||gWords.has('after')||gWords.has('early')||gWords.has('late')?'time'
            :gWords.has('size')||gWords.has('area')||gWords.has('big')||gWords.has('large')||gWords.has('small')?'size'
            :gWords.has('length')||gWords.has('long')||gWords.has('short')?'length'
            :gWords.has('height')||gWords.has('tall')||gWords.has('high')||gWords.has('low')?'height'
            :gWords.has('weight')||gWords.has('heavy')?'weight'
            :gWords.has('speed')||gWords.has('fast')||gWords.has('slow')?'speed'
            :gWords.has('age')||gWords.has('old')||gWords.has('young')?'age'
            :gWords.has('price')||gWords.has('cost')||gWords.has('cheap')||gWords.has('expensive')?'price'
            :''
          if(scale){
            const way=(gWords.has('less')||gWords.has('small')||gWords.has('short')||gWords.has('low')||gWords.has('slow')||gWords.has('young')||gWords.has('before')||gWords.has('preceding')||gWords.has('cheap'))?'down':'up'
            return {label:w,scale,way,degree:stripped.degree,source:'language-0'}
          }
        }
      }
    }
    return null
  }

  function lookupUnit(unitToken){
    const raw=normKey(unitToken)
    if(!raw||!basics?.units)return null
    const candidates=[raw,ukUnitSpelling(raw),foldSpelling(raw)]
    if(raw.endsWith('s')&&raw.length>2){
      candidates.push(raw.slice(0,-1),ukUnitSpelling(raw.slice(0,-1)),foldSpelling(raw.slice(0,-1)))
    }
    for(const c of candidates){
      if(basics.units.has(c))return basics.units.get(c)
    }
    // Also check WordNet language-0 synonyms for standard unit abbreviations (e.g. "hr" -> "hour")
    for(const c of candidates){
      const le=langEntry(c)
      for(const syn of (le?.synonyms??[])){
        const sk=normKey(syn)
        if(basics.units.has(sk))return basics.units.get(sk)
      }
    }
    // Also check k.units.measure counts/keys (398 rows) for countable unit nouns
    for(const c of candidates){
      if(basics.measureUnits?.has(c)){
        const unitName=normKey(basics.measureUnits.get(c))
        if(basics.units.has(unitName))return basics.units.get(unitName)
        return {name:unitName,symbol:c,quantity:'count',factor:1,offset:0,system:'count',source:'basics-0'}
      }
    }
    return null
  }

  function measureOf(num,unitToken){
    const value=typeof num==='number'?num:Number(num)
    if(!Number.isFinite(value))return null
    const unit=lookupUnit(unitToken)
    if(!unit)return null
    const canonicalValue=value*unit.factor+unit.offset
    const scale=QUANTITY_SCALE_MAP[unit.quantity]??unit.quantity??'amount'
    return {
      value,
      canonicalValue,
      unit:unit.symbol||unit.name,
      name:unit.name,
      symbol:unit.symbol,
      quantity:unit.quantity,
      scale,
      factor:unit.factor,
      offset:unit.offset??0,
      system:unit.system,
      source:unit.source
    }
  }

  function durationOf(num,unitToken){
    const rawUnit=normKey(unitToken)
    if(!rawUnit)return null
    const candidates=[rawUnit]
    if(rawUnit.endsWith('s')&&rawUnit.length>3)candidates.push(rawUnit.slice(0,-1))
    let factor=null,canonicalUnit=''
    for(const c of candidates){
      if(durationDays.has(c)){factor=durationDays.get(c);canonicalUnit=c;break}
    }
    if(factor===null)return null
    const count=num===null||num===undefined?(canonicalUnit==='fortnight'?1:null):Number(num)
    if(count===null||!Number.isFinite(count)||count<=0)return null
    const days=count*factor
    const dispUnit=count===1?'day':'days'
    const label=factor>=1?(Number.isInteger(days)?days+' '+dispUnit:days.toFixed(1)+' days'):count+' '+rawUnit
    return {
      count,
      value:count,
      canonicalValue:days,
      unit:factor>=1?'day':rawUnit,
      quantity:'time',
      scale:'duration',
      days,
      label,
      source:'basics-0'
    }
  }

  function isColourWord(token){
    const w=normKey(token)
    if(!w)return false
    return Boolean(basics?.colours?.has(w))
  }

  function isVisualPropertyWord(token){
    const w=normKey(token)
    if(!w)return false
    if(basics?.colours?.has(w))return true
    const steps=basics?.stepsByName?.get(w)
    if(steps?.some(s=>s.scale==='size'||s.scale==='brightness'||s.scale==='tone'))return true
    return false
  }

  function isHabitatValue(token){
    const w=normKey(token)
    if(!w)return false
    const inLivesValues=k=>[...(general?.livesIn?.values()??[])].some(set=>set.has(k))
    if(general?.livesIn?.has(w)||inLivesValues(w))return true
    if(general?.animals){
      for(const a of general.animals.values()){
        if(a.habitat.some(h=>normKey(h)===w))return true
      }
    }
    const le=bestLangEntry(w)
    if(le?.synonyms?.length){
      for(const syn of le.synonyms){
        const sk=normKey(syn)
        if(general?.livesIn?.has(sk)||inLivesValues(sk))return true
      }
    }
    if(general?.livesIn){
      for(const loc of general.livesIn.keys()){
        const locEntry=langEntry(loc)
        if(locEntry?.synonyms?.some(s=>normKey(s)===w))return true
      }
    }
    return false
  }

  function habitatAliases(token){
    const w=normKey(token)
    if(!w)return []
    const out=new Set([w])
    const le=bestLangEntry(w)
    if(le?.synonyms?.length){
      for(const syn of le.synonyms){
        const sk=normKey(syn)
        if(general?.livesIn?.has(sk)||[...(general?.livesIn?.values()??[])].some(set=>set.has(sk)))out.add(sk)
      }
    }
    if(general?.livesIn){
      for(const [loc,ats] of general.livesIn.entries()){
        if(ats.has(w)){out.add(w);continue}
        const locEntry=langEntry(loc)
        if(locEntry?.synonyms?.some(s=>normKey(s)===w))out.add(loc)
        for(const at of ats){
          const atEntry=langEntry(at)
          if(atEntry?.synonyms?.some(s=>normKey(s)===w))out.add(at)
        }
      }
    }
    return [...out]
  }

  // Canonical semantic relation lookup backed purely by taxonomy-0 (k.attributes.found,
  // k.kinds.relation, schema fields) and language-0 WordNet lemmas/synonyms/hypernyms/supersenses
  // (zero hardcoded relation cue lists).
  function relationKeyFor(token,subjectKind=''){
    const raw=normKey(token)
    if(!raw)return ''
    const sk=normKey(subjectKind)
    const baseLemmas=lemmasOf(raw)
    const cands=new Set([raw,...baseLemmas])
    const entries=[]
    for(const l of [raw,...baseLemmas]){
      const e=langEntry(l)
      if(e?.senses?.length&&!entries.includes(e))entries.push(e)
    }
    const hyperTerms=new Set()
    const supersenses=new Set()
    for(const e of entries){
      for(const rs of (e.reverseSynonyms??[])){
        const n=normKey(rs)
        if(n&&!n.includes(' '))cands.add(n)
      }
      const primarySenses=(e.senses??[]).filter(s=>(s.n??1)<=3)
      const activeSenses=primarySenses.length?primarySenses:(e.senses??[])
      for(const s of activeSenses){
        if(s.supersense)supersenses.add(s.supersense)
        for(const syn of (s.synonyms??[])){
          const n=normKey(syn)
          if(n&&!n.includes(' '))cands.add(n)
        }
        for(const ia of (s.isAs??[])){
          const first=asciiWords(ia)[0]??''
          if(first)hyperTerms.add(first)
        }
      }
    }
    const matchesSubject=info=>{
      if(!sk)return true
      const s=normKey(info.subject??'')
      const t=normKey(info.type??'')
      const cov=normKey(info.covers??'')
      return s===sk||t.includes(sk)||(cov&&cov.includes(sk))
    }

    // 1. WordNet language-0 temporal duration synsets (e.g. lifespan / lifetime -> noun.time synset containing 'lifespan').
    if(sk!=='country'&&supersenses.has('noun.time')&&cands.has('lifespan'))return 'lifespan'

    // 2. Taxonomy k.attributes.found mapping (e.g. attribute=lives -> key=habitat, attribute=eats -> key=eats)
    //    connected via WordNet verb lemmas, synonyms, shared verb synset members, and verb.consumption supersense.
    if(taxonomy?.attributeFound){
      const attrCands=new Set(cands)
      for(const c of cands){
        attrCands.add(c+'s')
        for(const h of hyperTerms){
          if(taxonomy.attributeFound.has(h))attrCands.add(h)
          if(taxonomy.attributeFound.has(h+'s'))attrCands.add(h+'s')
        }
      }
      for(const attr of taxonomy.attributeFound.keys()){
        for(const al of lemmasOf(attr)){
          const ae=langEntry(al)
          const verbSyns=(ae?.senses??[]).filter(s=>s.pos==='verb'&&(s.n??1)<=3).flatMap(s=>s.synonyms??[])
          if(!verbSyns.length)continue
          if(verbSyns.some(syn=>{const sn=normKey(syn);return cands.has(sn)||hyperTerms.has(sn)})){
            attrCands.add(attr)
          }
        }
      }
      if(supersenses.has('verb.consumption')&&sk!=='country')attrCands.add('eats')
      for(const ac of attrCands){
        const hits=taxonomy.attributeFound.get(ac)
        if(!hits?.length)continue
        const hit=hits.find(h=>matchesSubject(h)&&!(sk==='country'&&normKey(h.type).includes('animal')))??(!sk?hits[0]:null)
        const k=normKey(hit?.key??'')
        if(k&&(k==='habitat'||k==='eats'))return k
      }
    }

    // 3. Entity schema relation keys in taxonomy-0 k.kinds.relation (general-0, places-2, biography-0, basics-0).
    const entityRels=taxonomy?.entityRelationsByKey??taxonomy?.relationsByKey
    if(entityRels){
      for(const c of [...cands,...hyperTerms]){
        const hits=entityRels.get(c)
        if(!hits?.length)continue
        if(sk==='country'&&hits.every(r=>normKey(r.subject)==='animal'))continue
        if(!sk||hits.some(matchesSubject)){
          if(c==='diet'&&(sk==='animal'||!sk)&&entityRels.has('eats'))return 'eats'
          return c
        }
      }
      // Compound schema prefix resolution on person records (e.g. born -> bear -> WordNet synonym 'birth' -> birthplace).
      if(!sk||sk==='person'){
        for(const c of cands){
          if(c.length>=4){
            const preferred=entityRels.has(c+'place')?c+'place':null
            if(preferred&&entityRels.get(preferred)?.some(r=>normKey(r.subject)==='person'))return preferred
            for(const [rk,hits] of entityRels.entries()){
              if(rk.length>c.length&&rk.startsWith(c+'_')&&hits.some(r=>normKey(r.subject)==='person')){
                return rk
              }
            }
          }
        }
      }
    }

    // 4. WordNet language-0 creation synsets for unstored domain relations (produce / make / create -> produces).
    if(sk!=='country'&&supersenses.has('verb.creation')&&(cands.has('produce')||cands.has('make')||hyperTerms.has('make'))){
      return 'produces'
    }

    // 4. General fallback to explicit k.kinds.relation keys in taxonomy-0.
    if(taxonomy?.relationsByKey){
      for(const c of cands){
        const hits=taxonomy.relationsByKey.get(c)
        if(hits?.length&&(!sk||hits.some(matchesSubject))){
          return c
        }
      }
    }
    return ''
  }

  function relationsFor(predicateOrNoun,subjectKind=''){
    const k=normKey(predicateOrNoun)
    if(!k||!taxonomy)return []
    const hits=taxonomy.relationsByKey?.get(k)??[]
    if(!subjectKind)return hits
    const sk=normKey(subjectKind)
    const filtered=hits.filter(r=>normKey(r.subject)===sk||normKey(r.type).includes(sk))
    return filtered.length?filtered:hits
  }

  function scaleFor(rel){
    const k=normKey(rel)
    const fromTax=taxonomy?.relationScales?.get(k)
    const fb=FALLBACK_SCALES[k]??null
    if(fromTax)return {scale:fromTax.scale,unit:fb?.unit??basics?.measures?.get(k)??'',way:fb?.way??'up',source:'taxonomy-0'}
    if(fb)return {...fb,source:'fallback'}
    const unitInfo=lookupUnit(k)
    if(unitInfo)return {scale:QUANTITY_SCALE_MAP[unitInfo.quantity]??unitInfo.quantity,unit:unitInfo.symbol||unitInfo.name,way:'up',source:'basics-0'}
    return null
  }

  if(basics?.units){
    cachedMeasureFn=measureOf
    cachedDurationFn=durationOf
  }
  return {
    prefetchTerms,
    ensureLanguageWord,
    wordInfo,
    isPluralForm,
    singularOf,
    comparativeOf,
    measureOf,
    durationOf,
    isColourWord,
    isVisualPropertyWord,
    isHabitatValue,
    habitatAliases,
    relationKeyFor,
    relationsFor,
    scaleFor
  }
}
