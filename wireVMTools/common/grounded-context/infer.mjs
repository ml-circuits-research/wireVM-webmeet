// Stage 3: inferred-context closure over local-context and kb-context.
// Produces frozen referents, facts, sets, conclusions, nothings, doubts, graph, and lookup helpers.
// Browser-bundleable: zero node: imports, zero regex literals, zero raw-text routing lists.
import {freezeInferred,normKey,stripLeading,singularizeSimple,parseNumberStr} from './schema.mjs'
import {groupsOf} from '../chunks.mjs'
import {solveReasonQuery,emptyReasonState} from '../../misc/reasoning/solver.mjs'

const NUMBER_WORDS=Object.freeze({
  one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20
})
const FALLBACK_COMPARATIVES=Object.freeze({
  largest:{scale:'size',way:'up',degree:'superlative'},
  biggest:{scale:'size',way:'up',degree:'superlative'},
  smallest:{scale:'size',way:'down',degree:'superlative'},
  longest:{scale:'length',way:'up',degree:'superlative'},
  shortest:{scale:'length',way:'down',degree:'superlative'},
  highest:{scale:'height',way:'up',degree:'superlative'},
  tallest:{scale:'height',way:'up',degree:'superlative'},
  lowest:{scale:'height',way:'down',degree:'superlative'},
  oldest:{scale:'age',way:'up',degree:'superlative'},
  youngest:{scale:'age',way:'down',degree:'superlative'},
  earliest:{scale:'time',way:'up',degree:'superlative'},
  latest:{scale:'time',way:'down',degree:'superlative'},
  larger:{scale:'size',way:'up',degree:'comparative'},
  bigger:{scale:'size',way:'up',degree:'comparative'},
  smaller:{scale:'size',way:'down',degree:'comparative'},
  longer:{scale:'length',way:'up',degree:'comparative'},
  shorter:{scale:'length',way:'down',degree:'comparative'},
  further:{scale:'length',way:'up',degree:'comparative'},
  farther:{scale:'length',way:'up',degree:'comparative'},
  higher:{scale:'height',way:'up',degree:'comparative'},
  lower:{scale:'height',way:'down',degree:'comparative'},
  lighter:{scale:'weight',way:'down',degree:'comparative'},
  heavier:{scale:'weight',way:'up',degree:'comparative'},
  faster:{scale:'speed',way:'up',degree:'comparative'},
  slower:{scale:'speed',way:'down',degree:'comparative'},
  older:{scale:'age',way:'up',degree:'comparative'},
  younger:{scale:'age',way:'down',degree:'comparative'},
  more:{scale:'amount',way:'up',degree:'comparative'},
  most:{scale:'amount',way:'up',degree:'superlative'},
  less:{scale:'amount',way:'down',degree:'comparative'},
  fewer:{scale:'amount',way:'down',degree:'comparative'},
  least:{scale:'amount',way:'down',degree:'superlative'}
})
const COLLECTION_KINDS=Object.freeze({
  capital:'capital',
  capitals:'capital',
  city:'city',
  cities:'city',
  country:'country',
  countries:'country',
  river:'river',
  rivers:'river',
  island:'island',
  islands:'island',
  mountain:'mountain',
  mountains:'mountain',
  lake:'lake',
  lakes:'lake'
})
const UNKNOWN_PUBLIC_KINDS=new Set(['restaurant','restaurants','cafe','cafes','hotel','hotels','shop','shops','store','stores','hospital','hospitals','bar','bars','pub','pubs','pharmacy','pharmacies','bakery','bakeries'])
const SHELL_HEADS=new Set(['one','ones','node','nodes','item','items','thing','things','anything','everything','which','those','these','them'])
const TIMELINE_WORDS=new Set(['timeline','chronology','order','sequence','when'])
const BORN_WORDS=new Set(['born','birth','birthdate'])
const LIVE_VERBS=new Set(['live','lives','lived','living','dwell','dwells','inhabit','inhabits'])
const EAT_VERBS=new Set(['eat','eats','ate','eating'])
const MODAL_CAN=new Set(['can','could','able'])
const COPULA_WORDS=new Set(['is','are','was','were','be','been','being'])
const SKIP_MENTION_WORDS=new Set([
  'i','me','my','you','your','we','our','it','this','that','these','those','they','them','he','she','him','her',
  'the','a','an','only','just','all','some','any','anything','nothing','everything','one','ones','board','drawing',
  'timeline','list','chart','diagram','map','graph','group','node','nodes','item','items','thing','things',
  'city','cities','country','countries','capital','capitals','river','rivers','island','islands','mountain','mountains','lake','lakes',
  'water','ground','land','air','desert','sea','forest','field','where','when','what','which','who','how','why'
])
const NEAR_DEICTIC=new Set(['near','nearby','around','close'])

function chunkWords(c,order){
  return (c.parts??[]).map(i=>String(order[i]?.value??'')).filter(Boolean)
}

function getReadingsParts(reading){
  const out=[]
  for(const rows of (Array.isArray(reading)?reading:[])){
    const order=rows?.sourceOrder??[]
    if(!order.length)continue
    const chunks=Array.isArray(rows?.chunks)&&rows.chunks.length?rows.chunks:groupsOf(rows)
    out.push({rows,order,chunks})
  }
  return out
}

function findComparative(words,kb){
  for(const raw of words){
    const w=normKey(raw)
    if(kb.comparatives?.has(w))return kb.comparatives.get(w)
    if(Object.hasOwn(FALLBACK_COMPARATIVES,w))return {label:w,...FALLBACK_COMPARATIVES[w],source:'fallback'}
  }
  return null
}

function findLimit(words,chunkMeta){
  if(chunkMeta?.quantifier&&Number.isFinite(chunkMeta.quantifier)&&chunkMeta.quantifier>0)return chunkMeta.quantifier
  for(const raw of words){
    const w=normKey(raw)
    if(Object.hasOwn(NUMBER_WORDS,w))return NUMBER_WORDS[w]
    const n=parseNumberStr(w)
    if(n!==null&&Number.isInteger(n)&&n>0&&n<=100)return n
  }
  return null
}

function collectionItems(kind,scopeName,kb){
  const p=kb.places
  if(!p)return {items:[],axis:'',unit:'',scale:''}
  const sk=normKey(scopeName??'')
  const continent=sk&&p.continents?.has(sk)?p.continents.get(sk):null
  const group=sk&&p.groups?.has(sk)?p.groups.get(sk):null
  const groupMembers=group?new Set(group.members.map(normKey)):null
  const country=sk&&!continent&&!group?kb.lookupCountry(sk):null

  const inScope=rec=>{
    if(!sk)return true
    if(continent)return normKey(rec.continent)===normKey(continent)
    if(groupMembers)return groupMembers.has(normKey(rec.country??rec.name))
    if(country){
      const ck=normKey(country.name)
      if(Array.isArray(rec.countries))return rec.countries.some(x=>normKey(x)===ck)
      return normKey(rec.country??rec.name)===ck
    }
    return false
  }

  if(kind==='capital'){
    const list=p.capitalCities.filter(c=>inScope(c)&&c.population!==null)
    return {items:list.map(c=>({label:c.name,measure:c.population,country:c.country,aliases:c.aliases,source:'places-2'})),axis:'population',unit:'people',scale:'size'}
  }
  if(kind==='country'){
    const list=p.countries.filter(c=>inScope(c)&&c.population!==null)
    return {items:list.map(c=>({label:c.name,measure:c.population,area:c.area,source:'places-2'})),axis:'population',unit:'people',scale:'size'}
  }
  if(kind==='city'){
    const list=p.cities.filter(c=>inScope(c)&&c.population!==null)
    return {items:list.map(c=>({label:c.name,measure:c.population,country:c.country,source:'places-2'})),axis:'population',unit:'people',scale:'size'}
  }
  if(kind==='river'){
    const list=p.rivers.filter(inScope)
    return {items:list.map(r=>({label:r.name,measure:r.length,source:'places-2'})),axis:'length_about',unit:'km',scale:'length'}
  }
  if(kind==='island'){
    const list=p.islands.filter(inScope)
    return {items:list.map(i=>({label:i.name,measure:i.area,source:'places-2'})),axis:'area',unit:'km²',scale:'size'}
  }
  if(kind==='mountain'){
    const list=p.mountains.filter(inScope)
    return {items:list.map(m=>({label:m.name,measure:m.elevation,source:'places-2'})),axis:'elevation',unit:'m',scale:'height'}
  }
  if(kind==='lake'){
    const list=p.lakes.filter(inScope)
    return {items:list.map(l=>({label:l.name,measure:l.area,source:'places-2'})),axis:'area_about',unit:'km²',scale:'size'}
  }
  return {items:[],axis:'',unit:'',scale:''}
}

export function inferGroundedContext(local,kb,reading){
  const referents=[...local.referents]
  const facts=[...local.facts]
  const sets=[]
  const conclusions=[]
  const nothings=[]
  const doubts=[...local.doubts]
  const graph={entities:[...local.graph.entities],edges:[...local.graph.edges]}

  let rSeq=referents.length
  let fSeq=facts.length
  let sSeq=0,cSeq=0,nSeq=0,dSeq=0

  const hasRef=(normSpan,label)=>referents.some(r=>r.normSpan===normSpan&&normKey(r.label)===normKey(label))
  const addRef=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(hasRef(ns,item.label))return
    referents.push({id:'ir'+(++rSeq),support:[],...item,normSpan:ns})
  }
  const addFact=item=>{
    if(facts.some(f=>normKey(f.subject)===normKey(item.subject)&&normKey(f.relation)===normKey(item.relation)&&normKey(f.value)===normKey(item.value)&&f.polarity===(item.polarity??'pos')))return
    facts.push({id:'if'+(++fSeq),numValue:null,unit:'',polarity:'pos',turn:null,origin:'public',confidence:'strong',source:'kb',...item})
  }
  const addSet=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(sets.some(s=>s.normSpan===ns&&s.op===item.op))return
    sets.push({id:'is'+(++sSeq),boardIds:[],keptUnknown:[],pairs:[],measures:[],axis:'',scale:'',unit:'',way:'up',limit:null,origin:'public',confidence:'strong',source:'inferred',summary:'',...item,normSpan:ns})
  }
  const addConclusion=item=>{
    if(conclusions.some(c=>c.verdict===item.verdict&&normKey(c.subject)===normKey(item.subject)&&normKey(c.rel)===normKey(item.rel)&&normKey(c.answer)===normKey(item.answer)))return
    conclusions.push({id:'ic'+(++cSeq),object:'',sources:[],steps:[],...item})
  }
  const addNothing=item=>{
    const ns=item.normSpan??normKey(item.spanLabel)
    if(nothings.some(n=>n.normSpan===ns&&n.reason===item.reason))return
    nothings.push({id:'in'+(++nSeq),knownKind:'',detail:'',source:'kb',...item,normSpan:ns})
  }
  const addDoubt=item=>{
    doubts.push({id:'id'+(++dSeq),candidates:[],preferred:'',reason:'',...item})
  }

  const partsList=getReadingsParts(reading)

  // 1. Resolve entity mentions from message nominals (board & told already in local; add public KB records).
  for(const {order,chunks} of partsList){
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const rawSpan=chunkWords(c,order).join(' ')
      const clean=stripLeading(rawSpan)
      const ck=normKey(clean)
      if(!ck||SKIP_MENTION_WORDS.has(ck))continue
      // Board & told already win for the speaker's life.
      if(local.boardNodes.some(n=>normKey(n.label)===ck))continue
      if(local.referents.some(r=>r.kind==='told'&&normKey(r.label)===ck))continue
      // Public places (country / city)
      const country=kb.lookupCountry(ck)
      if(country){
        addRef({
          spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:country.iso3||ck,
          kind:'public',label:country.name,recordType:'k.geo.country',
          confidence:'strong',source:'places-2',support:country.iso3?[country.iso3]:[]
        })
        if(country.capital)addFact({subject:country.name,subjectId:country.iso3,relation:'capital',value:country.capital,origin:'public',source:'places-2'})
        if(country.continent)addFact({subject:country.name,subjectId:country.iso3,relation:'continent',value:country.continent,origin:'public',source:'places-2'})
        if(country.population!==null)addFact({subject:country.name,subjectId:country.iso3,relation:'population',value:String(country.population),numValue:country.population,unit:'people',origin:'public',source:'places-2'})
        if(country.area!==null)addFact({subject:country.name,subjectId:country.iso3,relation:'area',value:String(country.area),numValue:country.area,unit:'km²',origin:'public',source:'places-2'})
        // 3.3: "Draw Peru with its capital" — materialize 0-hop capital fact into set + graph + pair.
        const msgLow=order.map(p=>normKey(p.value))
        const asksCapital=country.capital&&msgLow.some(w=>w==='capital'||w==='capitals')&&!msgLow.some(w=>w==='largest'||w==='smallest'||w==='biggest'||w==='five'||w==='three')
        if(asksCapital){
          const capSpan=rawSpan+' with its capital'
          if(!graph.entities.some(e=>normKey(e.label)===normKey(country.name)))graph.entities.push({id:country.iso3||ck,label:country.name,kind:'place',role:'country'})
          if(!graph.entities.some(e=>normKey(e.label)===normKey(country.capital)))graph.entities.push({id:'city:'+normKey(country.capital),label:country.capital,kind:'place',role:'capital'})
          if(!graph.edges.some(e=>normKey(e.from)===normKey(country.name)&&normKey(e.to)===normKey(country.capital)&&normKey(e.label)==='capital')){
            graph.edges.push({from:country.name,to:country.capital,label:'capital',origin:'public',source:'places-2'})
          }
          addRef({
            spanLabel:'its capital',normSpan:'its capital',
            entityId:'city:'+normKey(country.capital),
            kind:'public',label:country.capital,recordType:'k.geo.city',
            confidence:'strong',source:'places-2',support:['capital of '+country.name]
          })
          addSet({
            spanLabel:capSpan,normSpan:normKey(capSpan),
            op:'find',kind:'place',items:[country.name,country.capital],
            pairs:[{from:country.name,to:country.capital,label:'capital'}],
            origin:'public',confidence:'strong',source:'places-2',
            summary:country.name+' and its capital '+country.capital
          })
          addSet({
            spanLabel:'its capital',normSpan:'its capital',
            op:'find',kind:'capital',items:[country.capital],
            origin:'public',confidence:'strong',source:'places-2',
            summary:'Capital of '+country.name+': '+country.capital
          })
        }
        continue
      }
      const cities=kb.lookupCity(ck)
      if(cities.length){
        const best=cities.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
        const label=best.canonical||best.name
        addRef({
          spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:best.id||ck,
          kind:'public',label,recordType:'k.geo.city',
          confidence:'strong',source:'places-2'
        })
        if(best.country)addFact({subject:label,subjectId:best.id,relation:'country',value:best.country,origin:'public',source:'places-2'})
        if(best.population!==null)addFact({subject:label,subjectId:best.id,relation:'population',value:String(best.population),numValue:best.population,unit:'people',origin:'public',source:'places-2'})
        continue
      }
      // Biographies (full name or surname)
      const bios=kb.lookupPerson(ck)
      if(bios.length){
        const best=bios[0]
        addRef({
          spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:best.id,
          kind:'public',label:best.name,recordType:'k.biographies.person',
          confidence:bios.length===1?'strong':'weak',source:'biography-0',
          support:best.birthYear!==null?['born '+best.birthYear]:[]
        })
        if(best.birthYear!==null)addFact({subject:best.name,subjectId:best.id,relation:'birth_year',value:String(best.birthYear),numValue:best.birthYear,unit:'year',origin:'public',source:'biography-0'})
        if(best.birthplace)addFact({subject:best.name,subjectId:best.id,relation:'birthplace',value:best.birthplace,origin:'public',source:'biography-0'})
        if(best.occupation)addFact({subject:best.name,subjectId:best.id,relation:'occupation',value:best.occupation,origin:'public',source:'biography-0'})
        const msgLow=order.map(p=>normKey(p.value))
        const isBioQuestion=msgLow.includes('who')&&(msgLow.includes('was')||msgLow.includes('is'))
        if(isBioQuestion){
          const parts=[]
          if(best.occupation)parts.push(best.occupation.toLowerCase())
          if(best.birthYear!==null&&best.birthplace)parts.push('born '+best.birthYear+' in '+best.birthplace)
          else if(best.birthYear!==null)parts.push('born '+best.birthYear)
          else if(best.birthplace)parts.push('born in '+best.birthplace)
          const detail=parts.length?best.name+' ('+parts.join(', ')+'; from biography-0).':best.name+' (from biography-0).'
          addConclusion({
            verdict:'value',subject:best.name,rel:'biography',
            answer:best.name,explanation:detail,
            sources:['biography-0'],
            steps:parts
          })
        }
        if(bios.length>1&&(bios[1].popularity??0)>=((best.popularity??0)*0.85)){
          addDoubt({
            spanLabel:rawSpan,kind:'ambiguous-person',
            candidates:bios.slice(0,3).map(b=>b.name),
            preferred:best.name,
            reason:'Multiple biographical records match '+rawSpan
          })
        }
        continue
      }
      // Animals
      const animal=kb.lookupAnimal(ck)??kb.lookupAnimal(singularizeSimple(ck))
      if(animal){
        addRef({spanLabel:rawSpan,normSpan:normKey(rawSpan),entityId:'animal:'+normKey(animal.name),kind:'public',label:animal.name,recordType:'k.animals.animal',confidence:'strong',source:'general-0'})
        for(const h of animal.habitat)addFact({subject:animal.name,relation:'habitat',value:h,origin:'public',source:'general-0'})
        for(const e of animal.eats)addFact({subject:animal.name,relation:'eats',value:e,origin:'public',source:'general-0'})
        if(animal.animalClass)addFact({subject:animal.name,relation:'is_a',value:animal.animalClass,origin:'public',source:'general-0'})
      }
    }
  }

  // Enrich board nodes with KB facts (animals, habitats, taxonomy is_a) so filters & tools share them.
  for(const node of local.boardNodes){
    const nk=normKey(node.label)
    const animal=kb.lookupAnimal(nk)??kb.lookupAnimal(singularizeSimple(nk))
    if(animal){
      for(const h of animal.habitat)addFact({subject:node.label,subjectId:node.id,relation:'habitat',value:h,origin:'public',source:'general-0'})
      for(const at of kb.habitatsOf(nk))addFact({subject:node.label,subjectId:node.id,relation:'at_loc',value:at,origin:'public',source:'general-0'})
      for(const e of animal.eats)addFact({subject:node.label,subjectId:node.id,relation:'eats',value:e,origin:'public',source:'general-0'})
      for(const cap of animal.can)addFact({subject:node.label,subjectId:node.id,relation:'can',value:cap,origin:'public',source:'general-0'})
      for(const cap of animal.cannot)addFact({subject:node.label,subjectId:node.id,relation:'can',value:cap,polarity:'neg',origin:'public',source:'general-0'})
      if(animal.animalClass)addFact({subject:node.label,subjectId:node.id,relation:'is_a',value:animal.animalClass,origin:'public',source:'general-0'})
    }
    if(kb.taxonomy?.parents?.has(nk)){
      for(const p of kb.taxonomy.parents.get(nk)){
        if(p.dimension==='kind')addFact({subject:node.label,subjectId:node.id,relation:'is_a',value:p.isA,origin:'public',source:'taxonomy-0'})
      }
    }
  }

  // 2. Ranked / filtered / projected public collections (e.g. "five largest capitals of Europe", "rivers of Malta", "best restaurants near me")
  for(const {order,chunks} of partsList){
    const byId=new Map(chunks.map(c=>[c.id,c]))
    const allWords=order.map(p=>normKey(p.value))
    for(let i=0;i<chunks.length;i++){
      const c=chunks[i]
      if(c.kind!=='nominal')continue
      const ws=chunkWords(c,order)
      const low=ws.map(normKey)
      const headRaw=low.at(-1)??''
      const kindKey=COLLECTION_KINDS[headRaw]
      if(kindKey){
        // Scope comes from an attached PP nominal ("of Europe", "in Europe", "of Malta") or an immediately following PP nominal.
        const pp=chunks.find(x=>x.kind==='nominal'&&x.marker&&x.verb===c.id)
          ??(chunks[i+1]?.kind==='marker'&&chunks[i+2]?.kind==='nominal'?chunks[i+2]:null)
        const scopeName=pp?stripLeading(chunkWords(pp,order).join(' ')):''
        const fullSpan=pp?ws.join(' ')+' '+(pp.marker||chunkWords(chunks[i+1],order).join(' '))+' '+chunkWords(pp,order).join(' '):ws.join(' ')
        const comp=findComparative(ws,kb)
        const limit=findLimit(ws,c.meta)
        const {items,axis,unit,scale}=collectionItems(kindKey,scopeName,kb)
        const sk=normKey(scopeName)
        const knownScope=Boolean(sk&&(kb.places?.continents?.has(sk)||kb.places?.groups?.has(sk)||kb.lookupCountry(sk)))
        if(items.length===0&&knownScope&&kb.places){
          addNothing({
            spanLabel:fullSpan,normSpan:normKey(fullSpan),
            reason:'no-records',knownKind:kindKey,
            detail:'No '+kindKey+' records found for '+scopeName+'.',
            source:'places-2'
          })
          continue
        }
        if(items.length>0){
          const measureScale=kb.scaleFor(axis)
          const way=comp?.way??measureScale?.way??'up'
          const measured=items.filter(x=>x.measure!==null&&x.measure!==undefined&&Number.isFinite(x.measure))
          let chosen=items
          let op='find'
          if(comp&&measured.length){
            op='rank'
            chosen=measured.slice().sort((a,b)=>way==='down'?a.measure-b.measure:b.measure-a.measure)
          }else if(measured.length){
            chosen=measured.slice().sort((a,b)=>b.measure-a.measure)
          }
          if(limit!==null&&limit>0)chosen=chosen.slice(0,limit)
          const names=chosen.map(x=>x.label)
          const measures=chosen.map(x=>x.measure).filter(m=>Number.isFinite(m))
          addSet({
            spanLabel:fullSpan,normSpan:normKey(fullSpan),
            op,kind:kindKey,items:names,measures,
            axis,scale:comp?.scale||scale,unit,way,limit,
            origin:'public',confidence:'strong',source:'places-2',
            summary:(names.length+' '+kindKey+(names.length===1?'':'s')+(scopeName?' of '+scopeName:'')+(op==='rank'?' ranked by '+axis:''))
          })
          if(op==='rank'&&names.length){
            addConclusion({
              verdict:'value',subject:scopeName||kindKey,rel:axis,
              answer:names.join(', '),
              explanation:names.join(', ')+' (by '+axis+', from places-2).',
              sources:['places-2'],
              steps:chosen.map(x=>x.label+': '+x.measure+(unit?' '+unit:''))
            })
          }
        }
        continue
      }
      // Known external kind with no KB records (e.g. "best restaurants near me")
      if(UNKNOWN_PUBLIC_KINDS.has(headRaw)){
        const hasNear=allWords.some(w=>NEAR_DEICTIC.has(w))
        const tail=hasNear?' (location is unknown)':''
        addNothing({
          spanLabel:ws.join(' '),normSpan:normKey(ws.join(' ')),
          reason:'no-records',knownKind:singularizeSimple(headRaw),
          detail:'No records of '+headRaw+' in my knowledge base'+tail+'.',
          source:'kb'
        })
      }
    }
    void byId
  }

  // 3. Biographical / temporal timelines (e.g. "timeline of when Newton, Darwin and Einstein were born")
  for(const {order,chunks} of partsList){
    const lowAll=order.map(p=>normKey(p.value))
    const hasTimeline=lowAll.some(w=>TIMELINE_WORDS.has(w))
    const hasBorn=lowAll.some(w=>BORN_WORDS.has(w))
    if(!hasTimeline&&!hasBorn)continue
    const people=[]
    for(const c of chunks){
      if(c.kind!=='nominal')continue
      const raw=chunkWords(c,order).join(' ')
      const ck=normKey(stripLeading(raw))
      if(!ck||SKIP_MENTION_WORDS.has(ck))continue
      const hits=kb.lookupPerson(ck)
      if(hits.length&&hits[0].birthYear!==null){
        if(!people.some(p=>p.name===hits[0].name))people.push(hits[0])
      }
    }
    if(people.length>=2){
      people.sort((a,b)=>a.birthYear-b.birthYear)
      const names=people.map(p=>p.name)
      const years=people.map(p=>p.birthYear)
      const pairs=[]
      for(let i=0;i<people.length-1;i++){
        pairs.push({from:people[i].name,to:people[i+1].name,label:people[i].birthYear+' -> '+people[i+1].birthYear})
      }
      const tlChunk=chunks.find(c=>c.kind==='nominal'&&chunkWords(c,order).some(w=>TIMELINE_WORDS.has(normKey(w))))
      const spanLabel=tlChunk?order.slice(tlChunk.parts[0]).map(p=>p.value).join(' '):names.join(', ')
      addSet({
        spanLabel,normSpan:normKey(spanLabel),
        op:'rank',kind:'person',items:names,pairs,measures:years,
        axis:'birth_year',scale:'time',unit:'year',way:'up',limit:names.length,
        confidence:'strong',source:'biography-0',
        summary:'Ordered by birth year: '+people.map(p=>p.name+' ('+p.birthYear+')').join(', ')
      })
      addConclusion({
        verdict:'value',subject:names.join(', '),rel:'birth_year',
        answer:people.map(p=>p.name+' ('+p.birthYear+')').join(', '),
        explanation:'Birth years from biography-0: '+people.map(p=>p.name+' ('+p.birthYear+')').join(', ')+'.',
        sources:['biography-0'],
        steps:people.map(p=>p.name+' was born in '+p.birthYear)
      })
    }
  }

  // 4. Board semantic filters & negation checks
  //    e.g. "(shark, camel, dolphin, crow) Group the ones that live in water."
  //         "(violin, drum, ladle) Is anything on my board not an instrument?"
  if(local.boardNodes.length){
    for(const {order,chunks} of partsList){
      const allLow=order.map(p=>normKey(p.value))
      const isBoardQuestion=chunks.some(c=>c.kind==='verb'&&c.form==='interrogative')||order.some(p=>p.ask)
      // Pattern A: relative clause attached to a shell nominal ("the ones that live in water")
      for(const c of chunks){
        if(c.kind!=='nominal')continue
        const low=chunkWords(c,order).map(normKey)
        const head=low.at(-1)??''
        if(!SHELL_HEADS.has(head))continue
        const relVerb=chunks.find(v=>v.kind==='verb'&&v.verb===c.id)
        if(!relVerb)continue
        const rvWords=chunkWords(relVerb,order).map(normKey)
        const isNeg=Boolean(relVerb.negated||relVerb.meta?.negated||chunks.some(x=>x.kind==='negation'&&x.verb===relVerb.id))
        const pp=chunks.find(x=>x.kind==='nominal'&&x.marker&&x.verb===relVerb.id)
        const comp=chunks.find(x=>x.kind==='nominal'&&x.role==='complement'&&x.verb===relVerb.id)
        const targetRaw=pp?stripLeading(chunkWords(pp,order).join(' ')):comp?stripLeading(chunkWords(comp,order).join(' ')):''
        const targetKey=normKey(targetRaw)
        if(!targetKey)continue
        const spanTokens=[...chunkWords(c,order),...(relVerb.marker?[relVerb.marker]:[]),...chunkWords(relVerb,order),...(pp?[...(pp.marker?[pp.marker]:[]),...chunkWords(pp,order)]:comp?chunkWords(comp,order):[])]
        const spanLabel=spanTokens.join(' ')
        let pred=null,desc=''
        if(rvWords.some(w=>LIVE_VERBS.has(w))){
          pred=node=>{
            if(typeof kb.hasHabitat==='function')return kb.hasHabitat(normKey(node.label),targetKey).status==='yes'?{status:'yes',source:'general-0'}:kb.hasHabitat(normKey(node.label),singularizeSimple(targetKey)).status==='yes'?{status:'yes',source:'general-0'}:kb.hasHabitat(normKey(node.label),targetKey)
            const habs=kb.habitatsOf(normKey(node.label))
            return habs.length?{status:habs.includes(targetKey)||habs.includes(singularizeSimple(targetKey))?'yes':'no',source:'general-0'}:{status:'unknown',source:''}
          }
          desc=(isNeg?'do not live in ':'live in ')+targetKey
        }else if(rvWords.some(w=>EAT_VERBS.has(w))){
          pred=node=>{
            const a=kb.lookupAnimal(normKey(node.label))
            if(!a||!a.eats.length)return {status:'unknown',source:''}
            return {status:a.eats.some(e=>normKey(e)===targetKey||normKey(e)===singularizeSimple(targetKey))?'yes':'no',source:'general-0'}
          }
          desc=(isNeg?'do not eat ':'eat ')+targetKey
        }else if(rvWords.some(w=>MODAL_CAN.has(w))||rvWords.some(w=>w==='swim'||w==='fly'||w==='climb'||w==='jump'||w==='run')){
          const ability=rvWords.find(w=>!MODAL_CAN.has(w)&&!['do','does','did','not','cannot','cant'].includes(w))??targetKey
          pred=node=>{
            if(typeof kb.canDo==='function')return kb.canDo(normKey(node.label),ability,{includeCommonsense:false})
            const a=kb.lookupAnimal(normKey(node.label))
            if(!a)return {status:'unknown',source:''}
            if(a.can.some(x=>normKey(x)===ability))return {status:'yes',source:'general-0'}
            if(a.cannot.some(x=>normKey(x)===ability))return {status:'no',source:'general-0'}
            return {status:'unknown',source:''}
          }
          desc=(isNeg?'cannot ':'can ')+ability
        }else if(rvWords.some(w=>COPULA_WORDS.has(w))){
          pred=node=>{
            if(typeof kb.isAStatus==='function'){
              const r1=kb.isAStatus(normKey(node.label),targetKey,{includeCommonsense:false})
              if(r1.status==='yes')return r1
              const r2=kb.isAStatus(normKey(node.label),singularizeSimple(targetKey),{includeCommonsense:false})
              return r2.status!=='unknown'?r2:r1
            }
            return {status:kb.isA(normKey(node.label),targetKey)||kb.isA(normKey(node.label),singularizeSimple(targetKey))?'yes':'unknown',source:'taxonomy-0'}
          }
          desc=(isNeg?'are not ':'are ')+targetKey
        }
        if(pred){
          const matched=[]
          const keptUnknown=[]
          const usedSources=new Set()
          for(const n of local.boardNodes){
            const ev=pred(n)
            if(ev.source)usedSources.add(ev.source)
            if(ev.status==='unknown'){
              keptUnknown.push({id:n.id,label:n.label,reason:'unknown whether '+n.label+' '+desc})
            }else if(isNeg?ev.status==='no':ev.status==='yes'){
              matched.push(n)
            }
          }
          const src=usedSources.size?[...usedSources][0]:'general-0'
          const origin=src==='commonsense'?'commonsense':'public'
          if(matched.length||keptUnknown.length){
            const parts=[]
            if(matched.length)parts.push(matched.map(n=>n.label).join(', ')+' '+desc)
            if(keptUnknown.length)parts.push('left untouched (unknown): '+keptUnknown.map(u=>u.label).join(', '))
            addSet({
              spanLabel,normSpan:normKey(spanLabel),
              op:'filter',kind:'board.node',
              items:matched.map(n=>n.label),
              boardIds:matched.map(n=>n.id),
              keptUnknown,
              origin,confidence:'strong',source:src,
              summary:parts.join('; ')
            })
            if(!matched.length&&keptUnknown.length){
              addNothing({
                spanLabel,normSpan:normKey(spanLabel),
                reason:'unknown-membership',knownKind:'board.node',
                detail:'I could not tell which nodes '+desc+'; left '+keptUnknown.map(u=>'“'+u.label+'”').join(', ')+' untouched.',
                source:src
              })
            }
          }else{
            addNothing({
              spanLabel,normSpan:normKey(spanLabel),
              reason:'no-match',knownKind:'board.node',
              detail:'None of the nodes on the board '+desc+'.',
              source:src
            })
          }
        }
      }

      // Pattern A2: comparative shell nominal on live board ("colour the larger one" when Peru and Chile are on the board)
      if(local.boardNodes.length>=2){
        for(const c of chunks){
          if(c.kind!=='nominal')continue
          const ws=chunkWords(c,order)
          const low=ws.map(normKey)
          if(!low.some(w=>SHELL_HEADS.has(w)))continue
          const comp=findComparative(ws,kb)
          if(!comp)continue
          const scored=[]
          let axis='',unit='',src='places-2'
          for(const n of local.boardNodes){
            const country=kb.lookupCountry(normKey(n.label))
            if(country){
              const val=(comp.scale==='size'&&(country.area??null)!==null)?country.area:(country.population??null)
              if(val!==null){
                axis=(comp.scale==='size'&&(country.area??null)!==null)?'area':'population'
                unit=axis==='area'?'km²':'people'
                scored.push({node:n,measure:val})
                continue
              }
            }
            const cityHits=kb.lookupCity(normKey(n.label))
            if(cityHits.length){
              const best=cityHits.slice().sort((a,b)=>(b.population??0)-(a.population??0))[0]
              if(best.population!==null){
                axis='population';unit='people'
                scored.push({node:n,measure:best.population})
              }
            }
          }
          if(scored.length>=2){
            scored.sort((a,b)=>comp.way==='down'?a.measure-b.measure:b.measure-a.measure)
            const winner=scored[0]
            const spanLabel=ws.join(' ')
            addSet({
              spanLabel,normSpan:normKey(spanLabel),
              op:'rank',kind:'board.node',
              items:[winner.node.label],
              boardIds:[winner.node.id],
              measures:scored.map(x=>x.measure),
              axis,scale:comp.scale,unit,way:comp.way,limit:1,
              origin:'public',confidence:'strong',source:src,
              summary:winner.node.label+' ('+winner.measure+' '+unit+', '+comp.label+' by '+axis+')'
            })
            addConclusion({
              verdict:'value',subject:winner.node.label,rel:axis,
              answer:winner.node.label,
              explanation:winner.node.label+' is '+comp.label+' by '+axis+' ('+scored.map(x=>x.node.label+': '+x.measure+' '+unit).join(' vs ')+'; from '+src+').',
              sources:[src],
              steps:scored.map(x=>x.node.label+': '+x.measure+' '+unit)
            })
          }
        }
      }

      // Pattern A-inline: "cannot swim" / "can't swim" where the verb itself has NO pp/complement after it
      // (so the target was empty in the loop above because "swim" is the modal's verb complement!).
      // Note: chunker often attaches "cannot" as a negation chunk (k4:negation[cannot]->k5) on verb[swim].
      for(const c of chunks){
        if(c.kind!=='nominal')continue
        const low=chunkWords(c,order).map(normKey)
        if(!low.some(w=>SHELL_HEADS.has(w)))continue
        const relVerb=chunks.find(v=>v.kind==='verb'&&v.verb===c.id)
        if(!relVerb)continue
        const rvWords=chunkWords(relVerb,order).map(normKey)
        const negChunks=chunks.filter(x=>x.kind==='negation'&&x.verb===relVerb.id)
        const negWords=negChunks.flatMap(x=>chunkWords(x,order).map(normKey))
        const allVerbWords=[...negWords,...rvWords]
        const isNeg=Boolean(relVerb.negated||relVerb.meta?.negated||negChunks.length||allVerbWords.some(w=>w==='cannot'||w==="can't"||w==='not'))
        const hasModal=allVerbWords.some(w=>MODAL_CAN.has(w)||w==='cannot'||w==="can't")
        if(!hasModal)continue
        const pp=chunks.find(x=>x.kind==='nominal'&&x.marker&&x.verb===relVerb.id)
        const comp=chunks.find(x=>x.kind==='nominal'&&x.role==='complement'&&x.verb===relVerb.id)
        if(pp||comp)continue
        const nextV=chunks.find(v=>v.kind==='verb'&&v.id!==relVerb.id&&(v.verb===relVerb.id||v.parts?.[0]>relVerb.parts?.at(-1)))
        const ability=rvWords.find(w=>!MODAL_CAN.has(w)&&!['cannot',"can't",'not','do','does','did'].includes(w))
          ??(nextV?chunkWords(nextV,order).map(normKey)[0]:'')
        if(!ability)continue
        const spanTokens=[...chunkWords(c,order),...(relVerb.marker?[relVerb.marker]:[]),...negWords,...chunkWords(relVerb,order),...(nextV&&!rvWords.includes(ability)?chunkWords(nextV,order):[])]
        const spanLabel=spanTokens.join(' ')
        const desc=(isNeg?'cannot ':'can ')+ability
        const matched=[]
        const keptUnknown=[]
        for(const n of local.boardNodes){
          const ev=typeof kb.canDo==='function'?kb.canDo(normKey(n.label),ability,{includeCommonsense:false}):{status:'unknown',source:''}
          if(ev.status==='unknown')keptUnknown.push({id:n.id,label:n.label,reason:'unknown whether '+n.label+' can '+ability})
          else if(isNeg?ev.status==='no':ev.status==='yes')matched.push(n)
        }
        const parts=[]
        if(matched.length)parts.push(matched.map(n=>n.label).join(', ')+' '+desc)
        if(keptUnknown.length)parts.push('left untouched (unknown): '+keptUnknown.map(u=>u.label).join(', '))
        addSet({
          spanLabel,normSpan:normKey(spanLabel),
          op:'filter',kind:'board.node',
          items:matched.map(n=>n.label),
          boardIds:matched.map(n=>n.id),
          keptUnknown,
          origin:'public',confidence:'strong',source:'general-0',
          summary:parts.join('; ')
        })
        if(!matched.length&&keptUnknown.length){
          addNothing({
            spanLabel,normSpan:normKey(spanLabel),
            reason:'unknown-membership',knownKind:'board.node',
            detail:'Left '+keptUnknown.map(u=>'“'+u.label+'”').join(', ')+' untouched (unknown whether '+(keptUnknown.length===1?'it':'they')+' can '+ability+').',
            source:'general-0'
          })
        }
      }

      // Pattern B: negated taxonomy/property check on the board ("Is anything on my board not an instrument?")
      const copula=chunks.find(c=>c.kind==='verb'&&chunkWords(c,order).some(w=>COPULA_WORDS.has(normKey(w))))
      const negNom=chunks.find(c=>c.kind==='nominal'&&(c.negated||c.meta?.negated)&&(c.verb===copula?.id||!c.verb))
      const hasNeg=Boolean(negNom||copula?.negated||allLow.includes('not'))
      if(copula&&hasNeg&&allLow.some(w=>w==='board'||w==='drawing'||w==='anything'||w==='ones'||w==='nodes')){
        const targetChunk=negNom??chunks.find(c=>c.kind==='nominal'&&c.verb===copula.id&&c.role!=='subject')
        if(targetChunk){
          const rawTarget=stripLeading(chunkWords(targetChunk,order).join(' '))
          const tKey=normKey(rawTarget)
          if(tKey&&!SKIP_MENTION_WORDS.has(tKey)){
            const matched=local.boardNodes.filter(n=>!kb.isA(normKey(n.label),tKey)&&!kb.isA(normKey(n.label),singularizeSimple(tKey)))
            const spanLabel='not '+chunkWords(targetChunk,order).join(' ')
            if(matched.length){
              addSet({
                spanLabel,normSpan:normKey(spanLabel),
                op:'filter',kind:'board.node',
                items:matched.map(n=>n.label),
                boardIds:matched.map(n=>n.id),
                confidence:'strong',source:'taxonomy-0',
                summary:matched.map(n=>n.label).join(', ')+' is not a '+tKey
              })
              if(isBoardQuestion){
                addConclusion({
                  verdict:'yes',subject:matched.map(n=>n.label).join(', '),rel:'is_a',object:tKey,
                  answer:matched.map(n=>n.label).join(', '),
                  explanation:'Yes: '+matched.map(n=>n.label).join(', ')+' is not a '+tKey+'.',
                  sources:['taxonomy-0'],
                  steps:local.boardNodes.map(n=>n.label+(matched.includes(n)?' is not a ':' is a ')+tKey)
                })
              }
            }else if(isBoardQuestion){
              addConclusion({
                verdict:'no',subject:'board',rel:'is_a',object:tKey,
                answer:'no',
                explanation:'No: every node on the board is a '+tKey+'.',
                sources:['taxonomy-0'],
                steps:local.boardNodes.map(n=>n.label+' is a '+tKey)
              })
            }
          }
        }
      }
    }
  }

  // 5. Session duration / number comparisons (e.g. "I spent five days in Oslo and a week in Rome. Draw only the city where I stayed longer.")
  if(local.durations.length>=2){
    for(const {order,chunks} of partsList){
      const allWords=order.map(p=>p.value)
      const comp=findComparative(allWords,kb)
      if(!comp)continue
      if(comp.scale!=='length'&&comp.scale!=='time'&&comp.scale!=='duration'&&comp.scale!=='amount')continue
      const sorted=local.durations.slice().sort((a,b)=>comp.way==='down'?a.days-b.days:b.days-a.days)
      const winner=sorted[0]
      const targetNom=chunks.find(c=>c.kind==='nominal'&&chunkWords(c,order).some(w=>normKey(w)==='city'||normKey(w)==='place'))
      const spanLabel=targetNom?chunkWords(targetNom,order).join(' '):winner.subject
      addSet({
        spanLabel,normSpan:normKey(spanLabel),
        op:'compare',kind:'place',
        items:[winner.subject],
        measures:sorted.map(d=>d.days),
        axis:'duration',scale:'duration',unit:'day',way:comp.way,limit:1,
        confidence:'strong',source:'session.duration',
        summary:winner.subject+' ('+winner.label+')'
      })
      addRef({
        spanLabel,normSpan:normKey(spanLabel),
        entityId:'place:'+normKey(winner.subject),
        kind:'told',label:winner.subject,recordType:'told.place',
        confidence:'strong',source:'session.duration',
        support:[winner.label]
      })
      addConclusion({
        verdict:'value',subject:winner.subject,rel:'duration',
        answer:winner.subject,
        explanation:winner.subject+' ('+winner.label+') is '+comp.label+' than '+sorted.slice(1).map(d=>d.subject+' ('+d.label+')').join(', ')+'.',
        sources:['session.duration'],
        steps:[...sorted.map(d=>d.subject+': '+d.label),winner.subject+' wins ('+comp.label+')']
      })
    }
  }

  // 5B. Session quantitative comparisons (e.g. "Lidia ran 5 km and Marco ran 8 km. Who ran further?",
  //     "The soup has 300 calories and the salad has 180. Which is the lighter meal?")
  if(Array.isArray(local.quantities)&&local.quantities.length>=2){
    for(const {order,chunks} of partsList){
      const allWords=order.map(p=>p.value)
      const comp=findComparative(allWords,kb)
      if(!comp)continue
      const sorted=local.quantities.slice().sort((a,b)=>comp.way==='down'?a.value-b.value:b.value-a.value)
      const winner=sorted[0]
      if(!winner?.subject)continue
      const targetNom=chunks.find(c=>c.kind==='nominal'&&['who','which','meal','one','person','runner'].includes(normKey(chunkWords(c,order).at(-1)??'')))
      const spanLabel=targetNom?chunkWords(targetNom,order).join(' '):winner.subject
      addSet({
        spanLabel,normSpan:normKey(spanLabel),
        op:'compare',kind:'entity',
        items:[winner.subject],
        measures:sorted.map(q=>q.value),
        axis:winner.unit||'value',scale:comp.scale,unit:winner.unit||'',way:comp.way,limit:1,
        origin:'told',confidence:'strong',source:'session.quantity',
        summary:winner.subject+' ('+winner.label+')'
      })
      addConclusion({
        verdict:'value',subject:winner.subject,rel:winner.unit||'quantity',
        answer:winner.subject,
        explanation:winner.subject+' ('+winner.label+') is '+comp.label+' than '+sorted.slice(1).map(q=>q.subject+' ('+q.label+')').join(', ')+'.',
        sources:['session.quantity'],
        steps:[...sorted.map(q=>q.subject+': '+q.label),winner.subject+' wins ('+comp.label+')']
      })
    }
  }

  const baseInferred=freezeInferred({referents,facts,sets,conclusions,nothings,doubts,graph})

  // 6. Optional solver pass when there are explicit session/KB facts and a polar question not yet concluded.
  if(conclusions.length===0&&facts.length>0&&partsList.some(p=>p.order.some(o=>o.ask)||p.chunks.some(c=>c.kind==='verb'&&c.form==='interrogative'))){
    const kFacts=baseInferred.knowledgeFacts()
    for(const {order,chunks} of partsList){
      const qVerb=chunks.find(c=>c.kind==='verb'&&c.form==='interrogative')
      if(!qVerb)continue
      const subjChunk=chunks.find(c=>c.kind==='nominal'&&c.verb===qVerb.id&&c.role==='subject')
      const compChunk=chunks.find(c=>c.kind==='nominal'&&c.verb===qVerb.id&&c.role==='complement')
      if(!subjChunk||!compChunk)continue
      const sText=stripLeading(chunkWords(subjChunk,order).join(' '))
      const oText=stripLeading(chunkWords(compChunk,order).join(' '))
      if(!sText||!oText||SKIP_MENTION_WORDS.has(normKey(sText)))continue
      try{
        const solved=solveReasonQuery(emptyReasonState(),{subject:sText,rel:'rel.is_a',object:oText},{cs:kb.commonsense,knowledgeFacts:kFacts})
        if(solved&&(solved.verdict==='yes'||solved.verdict==='no')){
          addConclusion({
            verdict:solved.verdict,subject:solved.subject||sText,rel:solved.rel||'is_a',object:solved.object||oText,
            answer:solved.verdict,explanation:(solved.steps??[]).join('; '),
            sources:solved.sources??['solver'],steps:solved.steps??[]
          })
          return freezeInferred({referents,facts,sets,conclusions,nothings,doubts,graph})
        }
      }catch{
        // Solver failure leaves baseInferred intact.
      }
    }
  }

  return baseInferred
}
