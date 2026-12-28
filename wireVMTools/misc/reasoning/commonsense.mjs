// Compact commonsense & taxonomic graph loader (Node + browser via DecompressionStream('gzip')).
import {lemmatiseWord} from '../../../../soplang-nlu/strategies/z3/src/lattice/morph.mjs'

export const REASON_RELS=Object.freeze([
  'is_a','has_prop','has_part','capable_of','at_loc','made_of','used_for',
  'causes','same_as','antonym_of','implies','before','after','during',
  'until','moves_to','holds_at','sees','told','requires'
])

export function normalizeTerm(value){
  const raw=String(value??'').normalize('NFKC').trim().toLowerCase()
    .replace(/\u2019/gu,"'")
    .replace(/[.,!?;:"()]+$/gu,'')
    .replace(/^[.,!?;:"()]+/gu,'')
    .replace(/_/gu,' ')
    .replace(/\s+/gu,' ')
    .trim()
  return raw
}

const IRREGULAR_FALLBACK=Object.freeze({
  men:'man',mans:'man',women:'woman',womans:'woman',children:'child',
  people:'person',mice:'mouse',geese:'goose',feet:'foot',teeth:'tooth',
  wolves:'wolf',knives:'knife',leaves:'leaf',lives:'life',
  pigs:'pig',dogs:'dog',cats:'cat',birds:'bird',bats:'bat',whales:'whale',
  penguins:'penguin',ostriches:'ostrich',terriers:'terrier',mortals:'mortal',
  humans:'human',mammals:'mammal',metals:'metal',plants:'plant',animals:'animal',
  machines:'machine',fishes:'fish',rocks:'rock',trees:'tree',flowers:'flower',
  flies:'fly',flying:'fly',flew:'fly',flown:'fly',
  swims:'swim',swimming:'swim',swam:'swim',swum:'swim',
  rusts:'rust',rusting:'rust',rusted:'rust',
  photosynthesizes:'photosynthesize',photosynthesizing:'photosynthesize',
  breathes:'breathe',breathing:'breathe'
})

// Generate canonical candidate lemmas using soplang-nlu lemmatiseWord + regular plural fallback.
export function termForms(value,lemmaFn=lemmatiseWord){
  const base=normalizeTerm(value)
  if(!base)return []
  const out=[],seen=new Set()
  const add=x=>{if(x&&!seen.has(x)){seen.add(x);out.push(x)}}
  add(base)
  if(IRREGULAR_FALLBACK[base])add(IRREGULAR_FALLBACK[base])
  if(!base.includes(' ')){
    if(typeof lemmaFn==='function'){
      for(const f of lemmaFn(base))add(f)
    }
    if(base.endsWith('s')&&base.length>3&&!base.endsWith('ss')&&!base.endsWith('us')&&!base.endsWith('is')){
      add(base.slice(0,-1))
    }
    if(base.endsWith('es')&&base.length>4)add(base.slice(0,-2))
    if(base.endsWith('ies')&&base.length>4)add(base.slice(0,-3)+'y')
    if(base.endsWith('ss')&&base.length>4)add(base.slice(0,-1))
  }else{
    const parts=base.split(' ')
    const last=parts.at(-1)
    const lastForms=termForms(last,lemmaFn)
    for(const lf of lastForms){
      if(lf!==last)add([...parts.slice(0,-1),lf].join(' '))
    }
    add(base.replace(/\s+/gu,'_'))
  }
  return out
}

export function canonicalTerm(value,knownTerms,lemmaFn=lemmatiseWord){
  const forms=termForms(value,lemmaFn)
  if(!forms.length)return ''
  const base=forms[0]
  // Prefer singular lemma when available (e.g. "Pigs" -> "pig", "Mans" -> "man", "mortals" -> "mortal").
  const singular=IRREGULAR_FALLBACK[base]??(
    forms.length>1&&!base.includes(' ')&&base.endsWith('s')&&!base.endsWith('ss')&&!base.endsWith('us')&&!base.endsWith('is')
      ?forms.find(f=>f===base.slice(0,-1)||f===base.slice(0,-2)||f===base.slice(0,-3)+'y')
      :null
  )
  if(knownTerms){
    if(singular&&knownTerms.has(singular))return singular
    for(const f of forms)if(knownTerms.has(f))return f
  }
  return singular??base
}

async function gunzipBytes(bytes){
  const u8=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes)
  // Plain JSON fallback if caller already decompressed bytes.
  if(u8.length>=2&&u8[0]===0x7b){
    return new TextDecoder().decode(u8)
  }
  const stream=new Response(u8).body.pipeThrough(new DecompressionStream('gzip'))
  return new TextDecoder().decode(await new Response(stream).arrayBuffer())
}

export function buildCommonsenseIndex(data){
  if(!data||data.version!==1||!Array.isArray(data.triples))throw Error('Invalid commonsense graph format')
  const rels=data.rels??REASON_RELS
  const sources=data.sources??[]
  const bySubject=new Map()
  const byObject=new Map()
  const byRel=new Map()
  const terms=new Set()
  const disjoint=new Map()
  const addDisjoint=(a,b)=>{
    if(!disjoint.has(a))disjoint.set(a,new Set())
    disjoint.get(a).add(b)
  }
  for(const [a,b] of (data.disjoint??[])){
    const ca=normalizeTerm(a),cb=normalizeTerm(b)
    addDisjoint(ca,cb);addDisjoint(cb,ca)
    terms.add(ca);terms.add(cb)
  }
  const push=(map,key,rec)=>{
    let list=map.get(key)
    if(!list){list=[];map.set(key,list)}
    list.push(rec)
  }
  for(const row of data.triples){
    const [s,ri,o,pol,wt,si,isDef]=row
    const rec={
      subject:s,
      rel:rels[ri],
      object:o,
      polarity:pol,
      weight:wt,
      source:sources[si]??'commonsense',
      isDefault:Boolean(isDef),
      origin:'commonsense'
    }
    terms.add(s);terms.add(o)
    push(bySubject,s,rec)
    push(byObject,o,rec)
    push(byRel,rec.rel,rec)
  }
  return {
    version:data.version,
    size:data.triples.length,
    rels,
    sources,
    terms,
    disjoint,
    bySubject,
    byObject,
    byRel,
    areDisjoint(a,b){
      return Boolean(disjoint.get(a)?.has(b))
    },
    prerequisitesOf(target){
      const out=[]
      for(const f of termForms(target)){
        for(const r of (bySubject.get(f)??[])){
          if(r.rel==='requires'&&r.polarity>0)out.push(r)
        }
      }
      return out
    },
    antonymsOf(target){
      const out=new Set()
      for(const f of termForms(target)){
        for(const r of (bySubject.get(f)??[]))if(r.rel==='antonym_of')out.add(r.object)
        for(const r of (byObject.get(f)??[]))if(r.rel==='antonym_of')out.add(r.subject)
      }
      return [...out]
    },
    lookup(subject,rel=null){
      const seen=new Set(),out=[]
      for(const f of termForms(subject)){
        for(const r of (bySubject.get(f)??[])){
          if(rel&&r.rel!==rel)continue
          const k=r.subject+'|'+r.rel+'|'+r.object+'|'+r.polarity
          if(!seen.has(k)){seen.add(k);out.push(r)}
        }
      }
      return out
    },
    hasTerm(term){
      return termForms(term).some(f=>terms.has(f))
    }
  }
}

export async function loadCommonsense(bytesOrData){
  if(bytesOrData&&typeof bytesOrData==='object'&&!(bytesOrData instanceof Uint8Array)&&!(bytesOrData instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytesOrData)){
    return buildCommonsenseIndex(bytesOrData)
  }
  const text=await gunzipBytes(bytesOrData)
  return buildCommonsenseIndex(JSON.parse(text))
}

let cachedDefault=null
export function emptyCommonsense(){
  return buildCommonsenseIndex({version:1,rels:[...REASON_RELS],sources:['commonsense-core'],disjoint:[],triples:[]})
}

export function setDefaultCommonsense(index){
  cachedDefault=index
  return cachedDefault
}

export async function loadDefaultCommonsense(url){
  if(!url&&cachedDefault)return cachedDefault
  const res=await fetch(url??'./commonsense.json.gz')
  if(!res.ok)throw Error('Failed to load commonsense graph: '+res.status)
  const idx=await loadCommonsense(new Uint8Array(await res.arrayBuffer()))
  if(!url)cachedDefault=idx
  return idx
}
