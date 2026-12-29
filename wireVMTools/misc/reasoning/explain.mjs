// Concise, intelligible explanations & optional proof_graph draw call emitter.
// Emits ordinary tool.draw-node / tool.draw-arrow calls ONLY when mentionsBoardNode==='no'.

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

export function renderReasoning(res,formatArg='rout.explain',{mentionsBoardNode='no',sceneEmpty=false}={}){
  const fmt=String(formatArg??'rout.explain').replace(/^rout\./,'')
  if(!res)return {text:'',format:fmt,drawCalls:[]}
  const text=verdictSentence(res)
  const drawCalls=[]
  if(fmt==='proof_graph'&&mentionsBoardNode==='no'&&sceneEmpty===true){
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
    const sId=addNode(res.subject)
    const oId=addNode(res.object||res.believedLocation||res.location||res.verdict)
    if(sId&&oId&&sId!==oId){
      drawCalls.push({
        type:'tool.draw-arrow',
        args:{from:res.subject,to:res.object||res.believedLocation||res.location||res.verdict,label:`${res.rel}:${res.verdict}`},
        origin:'smallTalk'
      })
    }
  }
  return {text,format:fmt,drawCalls}
}
