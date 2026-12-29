// Concise, intelligible explanations & optional proof_graph draw call emitter.
// Emits ordinary tool.draw-node / tool.draw-arrow calls ONLY when mentionsBoardNode==='no'.

// Grammatical closed-class function words (used by knowledge-find guard and proof validation).
export const CLOSED_CLASS_WORDS=new Set([
  // Articles & determiners
  'a','an','the','this','that','these','those','some','any','each','every',
  'either','neither','both','no','none','all','another','other',
  // Pronouns
  'i','me','my','mine','myself','you','your','yours','yourself','yourselves',
  'he','him','his','himself','she','her','hers','herself','it','its','itself',
  'we','us','our','ours','ourselves','they','them','their','theirs','themselves',
  'one','ones','someone','somebody','something','anyone','anybody','anything',
  'everyone','everybody','everything','nobody','nothing',
  // Auxiliaries & modals
  'be','am','is','are','was','were','been','being',
  'do','does','did','done','doing',
  'have','has','had','having',
  'can','could','will','would','shall','should','may','might','must',
  // Wh-question words
  'who','whom','whose','what','which','where','when','why','how',
  // Prepositions, conjunctions & particles
  'in','on','at','to','for','of','with','by','from','as','into','about','over',
  'under','after','before','between','through','during','without','against',
  'within','along','around','than','and','or','but','if','then','else','nor',
  'so','yet','because','although','though','while','unless','until','not',
  'very','just','also','too','there','here','now','yes','ok','okay','please',
  // Light reporting / deictic verbs
  'say','said','says','saying','tell','told','take','took','taken',
  'get','got','go','went','come','came','make','made','know','knew'
])

export const PLURAL_KNOWLEDGE_REFS=new Set(['they','them','their','theirs','themselves'])

const ANAPHOR_WORDS=new Set([
  'it','its','itself','this','that','these','those','there',
  'they','them','their','theirs','themselves','one','ones','he','she','him','her','his'
])

const LOW_ST=w=>String(w??'').toLowerCase().replace(/\u2019/g,"'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,'')

const stemWord=w=>{
  const s=LOW_ST(w)
  if(s.length>=5&&s.endsWith('ies'))return s.slice(0,-3)+'y'
  if(s.length>=5&&(s.endsWith('sses')||s.endsWith('shes')||s.endsWith('ches')||s.endsWith('xes')||s.endsWith('zes')))return s.slice(0,-2)
  if(s.length>=4&&s.endsWith('ed')&&!s.endsWith('eed'))return s.slice(0,-2)
  if(s.length>=4&&s.endsWith('es')&&!s.endsWith('ees'))return s.slice(0,-1)
  if(s.length>=4&&s.endsWith('s')&&!s.endsWith('ss')&&!s.endsWith('us')&&!s.endsWith('is'))return s.slice(0,-1)
  return s
}

const phraseMatchesStems=(target,stemsSet,rawSet)=>{
  const parts=String(target??'').trim().toLowerCase().split(/\s+/u).map(LOW_ST).filter(Boolean)
  if(!parts.length)return false
  return parts.every(p=>rawSet.has(p)||stemsSet.has(stemWord(p)))
}

const phraseInText=(phrase,haystack)=>{
  const parts=String(phrase??'').trim().toLowerCase().split(/\s+/u).map(LOW_ST).filter(Boolean)
  if(!parts.length)return false
  const hWords=String(haystack??'').toLowerCase().split(/[^a-z0-9']+/u).filter(Boolean)
  const hRaw=new Set(hWords),hStems=new Set(hWords.map(stemWord))
  return parts.every(p=>hRaw.has(p)||hStems.has(stemWord(p)))
}

export function isFunctionWordQuery(term){
  const parts=String(term??'').trim().toLowerCase().replace(/\u2019/g,"'").split(/\s+/u).map(LOW_ST).filter(Boolean)
  if(!parts.length)return true
  return parts.every(p=>CLOSED_CLASS_WORDS.has(p))
}

function targetQuestionSentence(reading){
  if(!Array.isArray(reading)||!reading.length)return null
  const sents=[]
  for(const rows of reading){
    const order=rows?.sourceOrder??[]
    const chunks=Array.isArray(rows?.chunks)?rows.chunks:[]
    if(!order.length)continue
    const bySent=new Map()
    for(let i=0;i<order.length;i++){
      const p=order[i]
      const s=p?.sent??0
      if(!bySent.has(s))bySent.set(s,{tokens:[],chunks:[],ask:false,idxMap:new Map()})
      const b=bySent.get(s)
      b.idxMap.set(i,b.tokens.length)
      b.tokens.push(p)
      if(p?.ask||p?.value==='?')b.ask=true
    }
    for(const c of chunks){
      const first=(c?.parts??[])[0]
      const s=first!=null&&order[first]?order[first]?.sent??0:0
      const b=bySent.get(s)
      if(!b)continue
      b.chunks.push(c)
      if(c?.kind==='verb'&&c.form==='interrogative')b.ask=true
    }
    for(const b of bySent.values())sents.push(b)
  }
  if(!sents.length)return null
  return sents.findLast(s=>s.ask)??sents.at(-1)
}

export function isEntitySelectionQuestion(reading){
  const sent=targetQuestionSentence(reading)
  if(!sent)return false
  const words=sent.tokens.filter(t=>!t?.literal).map(t=>LOW_ST(t?.value)).filter(Boolean)
  if(!words.length)return false
  // Explicit quantity questions allow numeric answers
  for(let i=0;i<words.length-1;i++){
    if(words[i]==='how'&&(words[i+1]==='many'||words[i+1]==='much'))return false
  }
  return words.includes('who')||words.includes('which')
}

const REL_FRAME_VERBS=Object.freeze({
  used_for:new Set(['use','used','serve','served','meant']),
  made_of:new Set(['make','made','build','built','compose','composed','consist']),
  at_loc:new Set(['find','found','locate','located','live','lived','stay','stayed','keep','kept','put','sit','stand']),
  causes:new Set(['cause','caused','lead','led','trigger']),
  requires:new Set(['require','required','need','needed']),
  same_as:new Set(['mean','means','call','called']),
  antonym_of:new Set(['mean','means','oppose','opposed'])
})

const REPORT_VERBS=new Set(['say','said','says','tell','told','think','thought','believe','know','knew','mean','means','remember','recall','ask','asked'])

// Validate that a yes/no/openQuery proof actually establishes the queried subject AND relation/object.
// Pure structural validation against the proof steps and soplang-nlu syntactic-chunk wires.
export function proofMatchesQuestion(res,reading=null){
  if(!res||!['yes','no'].includes(res.verdict))return true
  const op=String(res.op??'check').replace(/^rop\./,'')
  if(!['check','why','alethic'].includes(op))return true

  // 1) Proof-internal validity: non-open yes/no check must mention its own target object in its proof steps.
  const steps=Array.isArray(res.steps)?res.steps.filter(Boolean):[]
  const joinedSteps=steps.join(' | ')
  if(!res.openQuery&&steps.length>0&&res.object){
    if(!phraseInText(res.object,joinedSteps))return false
  }

  // 2) Question-grounding validation against syntactic-chunk reading (when provided).
  const sent=targetQuestionSentence(reading)
  if(!sent)return true
  const rawWords=[],contentRaw=[],contentStems=[]
  let hasPronounRef=false
  for(const tok of sent.tokens){
    if(tok?.literal)continue
    const w=LOW_ST(tok?.value)
    if(!w)continue
    rawWords.push(w)
    if(ANAPHOR_WORDS.has(w))hasPronounRef=true
    if(!CLOSED_CLASS_WORDS.has(w)){
      contentRaw.push(w)
      contentStems.push(stemWord(w))
    }
  }
  const contentRawSet=new Set(contentRaw),contentStemSet=new Set(contentStems)
  const verbStems=new Set(),nominalStems=new Set()
  const allOrder=Array.isArray(reading)?reading.flatMap(r=>r?.sourceOrder??[]):[]
  for(const c of sent.chunks){
    const parts=(c?.parts??[]).map(i=>LOW_ST(allOrder[i]?.value??sent.tokens[i]?.value??'')).filter(Boolean)
    if(!parts.length)continue
    if(c.kind==='verb'){
      for(const p of parts){
        if(!CLOSED_CLASS_WORDS.has(p))verbStems.add(stemWord(p))
      }
    }else if(c.kind==='nominal'){
      for(const p of parts){
        if(!CLOSED_CLASS_WORDS.has(p))nominalStems.add(stemWord(p))
      }
    }
  }

  const hasWhSelect=isEntitySelectionQuestion(reading)
  if(res.openQuery){
    // An open fact dump (e.g. "A close has note.") cannot answer a "Which"/"Who" selection question.
    if(hasWhSelect)return false
    // Subject must be grounded in the question (or via anaphor), and not purely a verb form (e.g. "closes").
    if(res.subject&&!hasPronounRef&&!phraseMatchesStems(res.subject,contentStemSet,contentRawSet))return false
    if(res.subject){
      const sStem=stemWord(String(res.subject).split(/\s+/u).at(-1)??'')
      if(sStem&&verbStems.has(sStem)&&!nominalStems.has(sStem))return false
    }
    return true
  }

  // Non-open yes/no rop.check:
  // Subject must match the question (or anaphor).
  if(res.subject&&!hasPronounRef&&!phraseMatchesStems(res.subject,contentStemSet,contentRawSet))return false
  // Object must match the question (unless object itself is a pronoun/comparative or empty).
  if(res.object&&!phraseMatchesStems(res.object,contentStemSet,contentRawSet)){
    const objParts=String(res.object).trim().toLowerCase().split(/\s+/u).map(LOW_ST).filter(Boolean)
    if(!(objParts.length&&objParts.every(p=>ANAPHOR_WORDS.has(p))))return false
  }
  // A commonsense noun-part edge (has_part: "door has lock") cannot answer a verb predicate ("Do the doors lock?").
  if(res.rel==='has_part'&&res.object){
    const oStem=stemWord(String(res.object).split(/\s+/u).at(-1)??'')
    if(oStem&&verbStems.has(oStem)&&!nominalStems.has(oStem))return false
  }
  // A static attribute/taxonomy verdict (has_prop/is_a: "key is red") cannot answer an active-verb question ("Does it open the cellar?").
  if((res.rel==='has_prop'||res.rel==='is_a')&&verbStems.size>0){
    const oStem=stemWord(String(res.object??'').split(/\s+/u).at(-1)??'')
    const sStem=stemWord(String(res.subject??'').split(/\s+/u).at(-1)??'')
    const framing=REL_FRAME_VERBS[res.rel]
    const unmatchedVerb=[...verbStems].some(v=>!REPORT_VERBS.has(v)&&!(framing?.has(v))&&v!==oStem&&v!==sStem)
    if(unmatchedVerb&&!phraseInText([...verbStems][0],joinedSteps))return false
  }
  return true
}

const cap=s=>s?s[0].toUpperCase()+s.slice(1):''

const titlePlace=(name,withThe=false)=>{
  const raw=String(name??'').trim()
  if(!raw)return ''
  const titled=raw.split(/\s+/u).map(w=>['of','and'].includes(w.toLowerCase())?w.toLowerCase():w.charAt(0).toUpperCase()+w.slice(1)).join(' ')
  if(!withThe)return titled
  const low=titled.toLowerCase()
  if(/^(?:united\s+(?:kingdom|states|arab emirates)|netherlands|philippines|czech republic|central african republic|dominican republic|democratic republic)/u.test(low))return 'the '+titled
  return titled
}

const article=word=>{
  const w=String(word??'').trim()
  if(!w)return ''
  if(/^(?:a|an|the)\s+/i.test(w))return w
  return (/^[aeiou]/i.test(w)?'an ':'a ')+w
}

const articleThe=word=>{
  const w=String(word??'').trim()
  if(!w)return ''
  const low=w.toLowerCase()
  if(low==='it'||low==='you'||low.startsWith('the ')||low.startsWith('a ')||low.startsWith('an ')||low.startsWith('my ')||low.startsWith('your ')||low.startsWith('his ')||low.startsWith('her ')||low.startsWith('its ')||low.startsWith('our ')||low.startsWith('their ')||low.startsWith('this ')||low.startsWith('that '))return w
  return 'the '+w
}

const stripTag=step=>String(step??'')
  .replace(/\s*\[[^\]]+\]\s*/g,' ')
  .replaceAll(' is disjoint from ',' cannot be ')
  .replace(/\ba ([aeiou])/gi,'an $1')
  .replace(/\s+/g,' ')
  .trim()

const isNegStep=s=>/\b(?:cannot|not|lacks|disjoint|excludes|no)\b/i.test(s)

function summarizeSteps(steps,{maxSteps=3}={}){
  const clean=[]
  const seen=new Set()
  for(const raw of (steps??[])){
    const s=stripTag(raw)
    if(!s||seen.has(s.toLowerCase()))continue
    seen.add(s.toLowerCase())
    clean.push(s)
  }
  const picked=clean.slice(0,maxSteps)
  if(!picked.length)return ''
  if(picked.length===1)return picked[0]
  const parts=[picked[0]]
  for(let i=1;i<picked.length;i++){
    const prev=picked[i-1],cur=picked[i]
    const contrast=isNegStep(prev)!==isNegStep(cur)
    parts.push((contrast?', but ':', and ')+cur)
  }
  return parts.join('')
}

function summarizeOverridden(res){
  const steps=(res.steps??[]).map(stripTag).filter(Boolean)
  const over=(res.overridden??[]).map(stripTag).filter(Boolean)
  if(!steps.length||!over.length)return null
  const primary=steps.find(s=>!/\bexcludes\b/i.test(s))??steps[0]
  const superEdge=over.find(s=>/\bis (?:a|an)\b/i.test(s))
  const m=superEdge?.match(/\bis (?:a|an)\s+(.+)$/i)
  if(m&&primary){
    const cls=m[1].trim()
    const plural=cls.endsWith('s')?cls:(cls.endsWith('y')&&!/[aeiou]y$/i.test(cls)?cls.slice(0,-1)+'ies':cls+'s')
    return `${primary}, unlike most ${plural}`
  }
  return null
}

function verdictSentence(res){
  const s=res.subject||'it'
  const o=res.object||''
  const steps=(res.steps??[]).filter(Boolean)
  const reason=summarizeSteps(steps)

  if(res.op==='belief'){
    if(res.verdict==='unknown')return 'I don’t know.'
    const note=res.falseBelief&&res.worldLocation?` (though it is actually in ${res.worldLocation})`:''
    return `${cap(s)} believes ${o} is at ${res.believedLocation}${note}.`
  }

  if(res.op==='temporal'){
    if(res.verdict==='contradiction'){
      const cyc=Array.isArray(res.cycle)&&res.cycle.length?res.cycle.join(' before '):reason
      return `That contradicts what you said earlier: ${cyc}.`
    }
    if(res.location&&(!o||(res.isWhQuestion&&res.verdict==='yes')))return `${cap(s)} is at ${res.location}.`
    if(res.verdict==='yes'&&res.location)return `Yes — ${s} is at ${res.location}.`
    if(res.verdict==='no'&&res.location)return `No — ${s} is at ${res.location}, not ${o}.`
    if(res.verdict==='unknown'&&Array.isArray(res.knownValues)&&res.knownValues.length){
      const subj=articleThe(s)
      if(res.knownRel==='at_loc')return `I don’t know — you told me ${subj} is in ${res.knownValues.join(' and ')}.`
      if(res.knownRel==='made_of')return `I don’t know — you told me ${subj} is made of ${res.knownValues.join(' and ')}.`
    }
    if(res.verdict==='yes')return reason?`Yes — ${reason}.`:`Yes — ${s} is ${res.rel} ${o}.`
    if(res.verdict==='no')return reason?`No — ${reason}.`:`No — ${s} is not ${res.rel} ${o}.`
    return 'I don’t know.'
  }

  if(res.op==='deontic'){
    if(res.verdict==='conflict')return reason?`Those rules conflict: ${reason}.`:`Those rules conflict about ${s} and ${o}.`
    if(res.verdict==='yes')return `Yes — ${s} ${res.deontic==='must'?'must':'may'} ${o}.`
    if(res.verdict==='no')return `No — ${s} must not ${o}.`
    return 'I don’t know.'
  }

  if(res.op==='prob'){
    if(res.missingBaseRate)return `I don’t know — there is no base rate for ${o}.`
    if(res.probability==null)return 'I don’t know.'
    const pct=Math.round(res.probability*100)
    const bounds=res.frechetBounds?` (between ${Math.round(res.frechetBounds.lower*100)}% and ${Math.round(res.frechetBounds.upper*100)}%)`:''
    return `${cap(res.verdict)} — about ${pct}%${bounds}.`
  }

  if(res.verdict==='contradiction'){
    const conflictSteps=(res.conflicts??[]).flat().map(stripTag).filter(Boolean)
    const brief=conflictSteps.length?summarizeSteps(conflictSteps,{maxSteps:3}):reason
    return brief?`That contradicts what you said earlier: ${brief}.`:`That contradicts what you said earlier.`
  }
  if(res.verdict==='conflict'){
    const conflictSteps=(res.conflicts??[]).flat().map(stripTag).filter(Boolean)
    const brief=conflictSteps.length?summarizeSteps(conflictSteps,{maxSteps:3}):reason
    return brief?`I can’t tell — ${brief}.`:'I don’t know.'
  }
  if(res.verdict==='unknown'){
    if(Array.isArray(res.knownValues)&&res.knownValues.length){
      const subj=articleThe(s)
      if(res.knownRel==='made_of')return `I don’t know — you told me ${subj} is made of ${res.knownValues.join(' and ')}.`
      if(res.knownRel==='at_loc')return `I don’t know — you told me ${subj} is in ${res.knownValues.join(' and ')}.`
    }
    if(res.partial&&reason)return `Not necessarily — ${reason}.`
    return 'I don’t know.'
  }
  if(res.verdict==='yes'){
    const lead=res.counterfactual?'Yes, in your scenario':res.probable?'Yes, probably':'Yes'
    if(res.openQuery&&Array.isArray(res.values)&&res.values.length){
      if(res.isGeoPlace){
        if(res.rel==='at_loc'){
          const fromSession=Array.isArray(res.sources)&&res.sources.includes('session')&&!res.sources.includes('commonsense')&&!res.sources.includes('places-2')
          if(fromSession)return `${titlePlace(s,false)} is in ${res.values.map(v=>titlePlace(v,true)).join(', ')} (from what you told me).`
          if(res.capitalOf)return `${titlePlace(s,false)} is the capital of ${titlePlace(res.capitalOf,true)}.`
          return `${titlePlace(s,false)} is in ${res.values.map(v=>titlePlace(v,true)).join(', ')}.`
        }
        if(res.rel==='is_a'){
          if(res.capitalOf)return `${titlePlace(s,false)} is the capital of ${titlePlace(res.capitalOf,true)}.`
          if(res.geoCountry)return `${titlePlace(s,false)} is ${article(res.values[0])} in ${titlePlace(res.geoCountry,true)}.`
          return `${titlePlace(s,false)} is ${res.values.map(article).join(', ')}.`
        }
      }
      if(res.rel==='is_a')return `${cap(s)} is ${res.values.map(article).join(', ')}.`
      if(res.rel==='used_for')return `${cap(article(s))} is used for ${res.values.join(', ')}.`
      if(res.rel==='at_loc'){
        if(res.sources?.includes('session'))return `${cap(article(s))} is in ${res.values.join(', ')}.`
        return `You can typically find ${article(s)} in ${res.values.join(' or ')}.`
      }
      if(res.rel==='made_of')return `${cap(article(s))} is made of ${res.values.join(', ')}.`
      if(res.rel==='has_prop')return `${cap(article(s))} is ${res.values.join(', ')}.`
      if(res.rel==='capable_of')return `${cap(article(s))} can ${res.values.join(', ')}.`
      if(res.rel==='has_part')return `${cap(article(s))} has ${res.values.join(', ')}.`
      return `${cap(s)}: ${res.values.join(', ')}.`
    }
    if(reason)return `${lead} — ${reason}.`
    if(res.rel==='capable_of')return `${lead} — ${s} can ${o}.`
    if(res.rel==='is_a')return `${lead} — ${s} is ${article(o)}.`
    if(res.rel==='has_prop')return `${lead} — ${s} is ${o}.`
    if(res.rel==='more_than'||res.rel==='less_than'){
      const w=res.prop?`${res.prop} than`:(res.rel==='less_than'?'less than':'more than')
      return `${lead} — ${s} is ${w} ${o}.`
    }
    return `${lead} — ${s} ${res.rel} ${o}.`
  }
  if(res.verdict==='no'){
    const lead=res.counterfactual?'No, in your scenario':'No'
    const exceptionNote=summarizeOverridden(res)
    if(exceptionNote)return `${lead} — ${exceptionNote}.`
    if(reason)return `${lead} — ${reason}.`
    if(res.rel==='capable_of')return `${lead} — ${s} cannot ${o}.`
    if(res.rel==='is_a')return `${lead} — ${s} is not ${article(o)}.`
    if(res.rel==='has_prop')return `${lead} — ${s} is not ${o}.`
    if(res.rel==='more_than'||res.rel==='less_than'){
      const w=res.prop?`${res.prop} than`:(res.rel==='less_than'?'less than':'more than')
      return `${lead} — ${s} is not ${w} ${o}.`
    }
    return `${lead} — ${s} does not ${res.rel} ${o}.`
  }
  return 'I don’t know.'
}

export function renderReasoning(res,formatArg='rout.explain',{mentionsBoardNode='no',sceneEmpty=false,reading=null}={}){
  const fmt=String(formatArg??'rout.explain').replace(/^rout\./,'')
  if(!res)return {text:'',format:fmt,drawCalls:[]}
  const checked=proofMatchesQuestion(res,reading)?res:{...res,verdict:'unknown',openQuery:false,values:undefined}
  const text=verdictSentence(checked)
  const drawCalls=[]
  if(checked.verdict!=='unknown'&&fmt==='proof_graph'&&mentionsBoardNode==='no'&&sceneEmpty===true){
    const nodes=[],seen=new Set()
    const addNode=label=>{
      const clean=String(label??'').trim()
      if(!clean||seen.has(clean))return null
      seen.add(clean)
      const id='pg.'+(nodes.length+1)
      nodes.push({id,label:clean})
      drawCalls.push({type:'tool.draw-node',args:{label:clean},id,origin:'smallTalk'})
      return id
    }
    const sId=addNode(checked.subject)
    const oId=addNode(checked.object||checked.believedLocation||checked.location||checked.verdict)
    if(sId&&oId&&sId!==oId){
      drawCalls.push({
        type:'tool.draw-arrow',
        args:{from:checked.subject,to:checked.object||checked.believedLocation||checked.location||checked.verdict,label:`${checked.rel}:${checked.verdict}`},
        origin:'smallTalk'
      })
    }
  }
  return {text,format:fmt,drawCalls}
}
