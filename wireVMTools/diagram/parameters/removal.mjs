// One rule for deletions: a node goes only where the message holds a sign that something is to go. A deletion cannot be
// put right by drawing again, so the choice of the policy alone is not enough for it (review of 26 December, 14:40).
// The signs, any one of them, anywhere in the message:
//   a word of removing: "delete", "drop", "lose", "axe" (book.removeWord), or of going: "every star should go",
//     "take Kiln off", "out with Kiln" (book.goingWord). Not "off" or "out of" that leads to a node: "Ward
//     hangs off Kiln", "comes out of Kiln" ask for a link, hundreds of times in the written requests (27 December).
//     "Take off Kiln", with nothing before the word that could hang there, still asks for Kiln to go;
//   a denial of needing, wanting or staying: "no more Kiln", "we can do without Kiln", "we do not need Kiln", "nothing
//     should remain" (book.denialWord). A denial of something else is no sign: "Kiln is not blue", "I did not mean Kiln".
//     No taught deletion rests on one, and 208 of 3,393 taught messages that ask for no deletion hold one (26 December);
//   a word of keeping or staying with "only" or "just": "keep only Kiln", "only Kiln stays" ask for the others to go.
// It took the place of three rules, each of which began at the same absence: a layout beside which no node is named, a
// told sentence that only mentions the node, and all of a kind without a word of removing. "Every star should go." was
// refused by the third. What it does not read is a request that leans on the message before, "Kiln too": the policy is
// not shown that message and cannot know that a deletion was meant, so the node stays and the reply says how to ask.
import book from './book.mjs'
import {objectMentions,requestScope} from './scope.mjs'
import {classesOf,formAmong} from '../../common/words/index.mjs'

export const repeatSingleCues=['same','too','also','ditto','likewise','repeat']
export const repeatPairCues=['as well','do that','same deal','same thing','same treatment','same for','same again']

export function findRepeatCue(parts){
  const words=(parts??[]).filter(p=>!p.literal&&!p.symbol)
  for(let i=0;i<words.length;i++){
    const p=words[i],q=words[i+1]
    if(q&&q.sentence===p.sentence&&q.index===p.index+1&&repeatPairCues.includes(p.key+' '+q.key))return p.key+' '+q.key
    if(repeatSingleCues.includes(p.key))return p.key
  }
  return null
}

export function hasRepeatCue(parts){
  return findRepeatCue(parts)!==null
}

// Closed-class grammatical/phrasal guards for goingWord particles ("out", "away", "off"):
// particles only authorize deletion when syntactically tied to a removal action on the target,
// never as adverbial/idiomatic modifiers ("right away", "came out nicely", "turned out great").
const removalParticleVerbs=[
  'take','throw','wipe','clear','cut','cross','knock','strike','pull','rip','rub','sweep','strip',
  'toss','cast','kick','get','put','pluck','yank','brush','scrub','rinse','wash','peel','lift',
  'boot','chuck','drop','do','hack','chop','trim','weed','phase','leave'
]
const modalWords=['should','must','ought','need','needs','needed','better','have','has']
const copulaBe=['be','been','being','is','are','was','were']
const adverbBeforeAway=new Set(['right','straight','far','miles','blocks','steps','years','days','hours','minutes','long','way','too','further','farther','well'])
const adverbBeforeOff=new Set(['right','straight','far','miles','way','too','well','just','better','worse'])
const idiomVerbBeforeOut=new Set([
  'come','came','comes','coming','turn','turned','turns','turning','work','worked','works','working',
  'pan','panned','pans','panning','find','found','finds','finding','figure','figured','figures','figuring',
  'point','pointed','points','pointing','check','checked','checks','checking','carry','carried','carries','carrying',
  'lay','laid','lays','laying','spread','spreads','spreading','stand','stood','stands','standing',
  'watch','watched','watches','watching','sort','sorted','sorts','sorting','hang','hung','hangs','hanging',
  'run','ran','runs','running','fill','filled','fills','filling','read','reads','write','wrote','writes',
  'hand','handed','hands','break','broke','breaks','start','started','starts','set','sets',
  'print','printed','prints','spell','spelled','spells','try','tried','tries','help','helped','helps',
  'give','gave','gives','reach','reached','reaches','call','called','calls','hold','held','holds',
  'stay','stays','stayed','keep','keeps','kept','go','goes','went','gone','look','looks','looked'
])
const evalAfterParticle=new Set([
  'nicely','great','well','fine','good','clean','cleanly','wrong','right','bad','badly','better','best',
  'weird','odd','strange','smoothly','loud','loudly','softly','quietly','neatly','easily','quickly',
  'slowly','horribly','wonderfully','perfectly','okay','ok','brilliantly','poorly','early','late','fast','soon'
])
const directionPreps=new Set([
  'to','into','onto','from','through','across','toward','towards','around','over','under','along','down','up','between','beside','behind','near','past'
])
const anaphorOrUniversal=new Set([
  'it','that','this','them','those','these','one','ones','all','every','each','everything','both','same','other','others'
])

function tokenWords(p){
  return String(p?.key??'').split(' ').filter(Boolean)
}

function sameClause(a,b){
  if(a.sentence!==b.sentence)return false
  if(a.segment!==undefined&&b.segment!==undefined)return a.segment===b.segment
  return true
}

function buildClauseOwners(allParts,sent){
  const sentParts=allParts.filter(p=>p.sentence===sent)
  const order=[...new Set(sentParts.filter(p=>p.segment!==undefined).map(p=>p.segment))]
  const owners=new Map()
  if(!order.length)return owners
  const hasFiniteVerb=seg=>sentParts.some(p=>p.segment===seg&&p.kind==='verb'&&p.chunk?.form!=='nonfinite')
  const hasAnyVerb=seg=>sentParts.some(p=>p.segment===seg&&p.kind==='verb')
  const useFinite=order.some(hasFiniteVerb)
  const hasVerb=useFinite?hasFiniteVerb:hasAnyVerb
  const isNegSeg=seg=>sentParts.some(p=>p.segment===seg&&!p.literal&&!p.symbol&&
    (p.kind==='negation'||classesOf(p.key).includes('negation')||book.exceptWord.includes(p.key)||p.chunk?.negated))
  const hasCoord=seg=>sentParts.some(p=>p.segment===seg&&!p.literal&&!p.symbol&&
    (p.kind==='conjunction'||book.listJoin.includes(p.key)))
  for(let at=0;at<order.length;at++){
    const seg=order[at]
    if(hasVerb(seg)){
      owners.set(seg,seg)
      continue
    }
    const isNonfinite=hasAnyVerb(seg)&&!hasFiniteVerb(seg)
    if(!isNonfinite&&isNegSeg(seg)){
      owners.set(seg,seg)
      continue
    }
    let i=at-1
    while(i>=0&&!hasVerb(order[i]))i--
    if(i>=0){
      owners.set(seg,order[i])
      continue
    }
    if(!isNonfinite){
      i=at+1
      while(i<order.length&&!hasVerb(order[i]))i++
      if(i<order.length){
        let coordinated=false
        for(let k=at+1;k<=i;k++)if(hasCoord(order[k])){coordinated=true;break}
        if(coordinated){
          owners.set(seg,order[i])
          continue
        }
      }
    }
    owners.set(seg,seg)
  }
  return owners
}

function compatibleScopes(whole,allParts,scene,targetItem){
  const ownersBySent=new Map()
  for(const sent of new Set(allParts.map(p=>p.sentence))){
    ownersBySent.set(sent,buildClauseOwners(allParts,sent))
  }
  const allMentions=scene?objectMentions(allParts,scene):[]
  if(!targetItem||!allMentions.length){
    return {allMentions,sentences:null,segments:null,named:new Set(allMentions.map(m=>m.span[0])),ownersBySent}
  }
  const targetMentions=allMentions.filter(m=>m.id===targetItem.id)
  if(!targetMentions.length){
    return {allMentions,sentences:null,segments:null,named:new Set(allMentions.map(m=>m.span[0])),ownersBySent}
  }
  const targetSentences=new Set(targetMentions.map(m=>m.span[0].sentence))
  const minTargetSent=Math.min(...targetSentences)
  const targetSegments=new Set(targetMentions.map(m=>m.span[0].segment).filter(s=>s!==undefined))
  const refSegs=new Set(
    (whole.parts??[]).filter(p=>(allMentions.some(m=>m.id===targetItem.id&&m.span.includes(p)))).map(p=>p.segment).filter(s=>s!==undefined)
  )
  const sentences=new Set(targetSentences)
  const segments=new Set([...targetSegments,...refSegs])
  // Verbless coordinated target segments and linked nonfinite verb segments share their governing verb segment.
  for(const sent of targetSentences){
    const owners=ownersBySent.get(sent)
    if(!owners?.size)continue
    const targetOwners=new Set()
    for(const seg of segments){
      if(owners.has(seg))targetOwners.add(owners.get(seg))
    }
    for(const [seg,owner] of owners.entries()){
      if(targetOwners.has(owner))segments.add(seg)
    }
  }
  // Allow a follow-up sentence referring back to the target via pronoun/anaphor ("Kiln. Delete it.").
  const allSents=new Set(allParts.map(p=>p.sentence))
  for(const sent of allSents){
    if(sent<=minTargetSent||sentences.has(sent))continue
    const sentParts=allParts.filter(p=>p.sentence===sent&&!p.literal&&!p.symbol)
    if(sentParts.some(p=>anaphorOrUniversal.has(p.key)||book.thirdPerson.includes(p.key))){
      sentences.add(sent)
      for(const p of sentParts)if(p.segment!==undefined)segments.add(p.segment)
    }
  }
  // If another segment in the same sentence uses an anaphor referring back to the target ("Delete Kiln? Actually take it out."), allow it.
  for(const p of allParts){
    if(!p.literal&&!p.symbol&&targetSentences.has(p.sentence)&&p.segment!==undefined){
      if(anaphorOrUniversal.has(p.key)||book.thirdPerson.includes(p.key))segments.add(p.segment)
    }
  }
  return {allMentions,sentences,segments,named:new Set(allMentions.map(m=>m.span[0])),ownersBySent}
}

export function explainRemoval(context,scene,targetItem){
  const whole=context.completeReading?requestScope(context.completeReading):context
  const allParts=whole.parts??[]
  const parts=allParts.filter(p=>!p.literal&&!p.symbol)
  // "Kiln you must not erase": the verb of a denied clause is no sign. In a question it is, "why don't you delete Kiln?"
  const denied=p=>p.kind==='verb'&&p.chunk?.negated&&p.chunk?.form!=='interrogative'
  const {allMentions,sentences,segments,named,ownersBySent}=compatibleScopes(whole,allParts,scene,targetItem)
  const sameLinkedClause=(a,b)=>{
    if(a.sentence!==b.sentence)return false
    if(a.segment===undefined||b.segment===undefined)return true
    if(a.segment===b.segment)return true
    const owners=ownersBySent.get(a.sentence)
    if(!owners)return false
    const oa=owners.get(a.segment),ob=owners.get(b.segment)
    return oa!==undefined&&oa===ob
  }

  const inTargetScope=p=>{
    if(sentences&&!sentences.has(p.sentence))return false
    if(segments&&segments.size>0&&p.segment!==undefined&&!segments.has(p.segment)){
      const owner=ownersBySent.get(p.sentence)?.get(p.segment)??p.segment
      // Ignore another segment in the same sentence if that segment (or its governing matrix segment) mentions a different target node.
      const otherMentions=allMentions.filter(m=>m.span[0].sentence===p.sentence&&(m.span[0].segment===p.segment||m.span[0].segment===owner)&&m.id!==targetItem?.id)
      const sameTargetMention=allMentions.filter(m=>m.span[0].sentence===p.sentence&&(m.span[0].segment===p.segment||m.span[0].segment===owner)&&m.id===targetItem?.id)
      if(otherMentions.length&&!sameTargetMention.length)return false
      // Also ignore a segment with NO target/anaphor/removal-clause connection when a different segment explicitly names targetItem.
      if(!sameTargetMention.length){
        const segParts=parts.filter(q=>sameClause(q,p))
        const hasRef=segParts.some(q=>anaphorOrUniversal.has(q.key)||book.thirdPerson.includes(q.key))
        const hasNamed=allMentions.some(m=>m.span[0].sentence===p.sentence&&(m.span[0].segment===p.segment||m.span[0].segment===owner))
        const isNonfiniteSubclause=segParts.some(q=>q.chunk?.form==='nonfinite')
        if(!hasRef&&!hasNamed&&!isNonfiniteSubclause)return false
      }
    }
    return true
  }

  const repeatCue=context.lastEdit?.op==='delete'&&named.size>0?findRepeatCue(parts):null
  if(repeatCue){
    return {allowed:true,cue:repeatCue,link:'repeat-after-delete',reason:'repeat cue after a previous deletion with a named board target'}
  }

  const leads=p=>{
    const near=allParts.filter(q=>q.segment===p.segment),at=near.indexOf(p),before=near[at-1]
    // "goes off Kiln": the verb leads where its particle leads.
    if(p.kind==='verb')return !!near[at+1]&&formAmong(tokenWords(near[at+1])[0],book.goingWord)&&leads(near[at+1])
    const to=near[at+1],verb=before?.kind==='verb'
    if(!to||to.boundary||!formAmong(tokenWords(p)[0],book.goingWord))return false
    // "Take off Kiln": a verb with nobody before it, or with the one who is asked.
    const asked=near.slice(0,at).filter(q=>q.kind==='nominal'&&!book.speaker.includes(q.key))
    if(verb&&!before.chunk?.under?.some(c=>c.role==='subject')||!asked.length)return false
    return named.has(to)||verb&&book.thirdPerson.includes(to.key)
  }

  const stated=parts.filter(p=>!denied(p)&&inTargetScope(p))

  // 1. Explicit removal word (e.g. "delete", "remove", "erase", "drop", "lose", "axe", "rid", "gone")
  for(const p of stated){
    const ws=tokenWords(p)
    const hit=ws.find(word=>formAmong(word,book.removeWord))
    if(!hit)continue
    // Guard "gone" used inside a non-deletion idiom remark (not in target sentence handled above)
    return {allowed:true,cue:hit,link:'remove-word',reason:`explicit removal word "${hit}" in a clause compatible with the target`}
  }

  // 2. Syntactically linked goingWord ("go", "out", "away", "off")
  const hasClauseTarget=p=>{
    const segAll=allParts.filter(q=>sameLinkedClause(q,p))
    if(!scene||!allMentions.length){
      return segAll.some(q=>q.literal||q.kind==='nominal'||book.thirdPerson.includes(q.key)||anaphorOrUniversal.has(q.key))
    }
    return segAll.some(q=>named.has(q)||allMentions.some(m=>m.span.includes(q))||
      (!q.literal&&!q.symbol&&(book.thirdPerson.includes(q.key)||anaphorOrUniversal.has(q.key)||book.universal.includes(q.key))))
  }

  for(const p of stated){
    if(leads(p))continue
    const ws=tokenWords(p)
    const particle=ws.find(w=>formAmong(w,book.goingWord))
    if(!particle)continue
    const idxAll=allParts.indexOf(p)
    const prev=idxAll>0?allParts[idxAll-1]:null
    const next=idxAll+1<allParts.length?allParts[idxAll+1]:null
    const sameSentPrev=prev&&prev.sentence===p.sentence&&!prev.symbol&&!prev.literal?prev:null
    const sameSentNext=next&&next.sentence===p.sentence&&!next.symbol&&!next.literal?next:null
    const prevWord=sameSentPrev?tokenWords(sameSentPrev).at(-1):null
    const nextWord=sameSentNext?tokenWords(sameSentNext)[0]:null
    const isGo=formAmong(particle,['go'])
    const isOut=particle==='out'
    const isAway=particle==='away'
    const isOff=particle==='off'

    // Never allow particle in an idiom or adverbial modifier ("right away", "came out nicely", "turned out great").
    if(ws.length===1){
      if(isAway&&prevWord&&adverbBeforeAway.has(prevWord))continue
      if(isOff&&prevWord&&adverbBeforeOff.has(prevWord))continue
      if(isOut&&prevWord&&idiomVerbBeforeOut.has(prevWord))continue
    }

    // 2a. Prepositional imperative: "out with Kiln", "away with Kiln", "off with Kiln"
    if((isOut||isAway||isOff)&&nextWord==='with'){
      const afterWith=allParts[idxAll+2]
      if(afterWith&&afterWith.sentence===p.sentence&&!afterWith.symbol&&hasClauseTarget(p)){
        return {allowed:true,cue:particle,link:'prepositional-imperative',reason:`prepositional imperative "${particle} with" governing a target`}
      }
    }

    // 2b. Merged verb+particle token ("take away", "cut out") or particle verb in same clause ("Take Kiln out", "Throw Kiln away", "Take off Kiln")
    if(isOut||isAway||isOff){
      const clauseAll=allParts.filter(q=>sameLinkedClause(q,p))
      const clauseWords=clauseAll.filter(q=>!q.literal&&!q.symbol)
      // Merged token like "take away"
      if(ws.length>1&&formAmong(ws[0],removalParticleVerbs)&&!denied(p)){
        return {allowed:true,cue:p.key,link:'verb-particle',reason:`removal verb with particle "${p.key}" in the target clause`}
      }
      // Merged "out of" preceded by removal verb ("get Kiln out of there")
      const posInClause=clauseAll.indexOf(p)
      const beforeInClause=clauseAll.slice(0,posInClause).filter(q=>!q.literal&&!q.symbol)
      const clauseVerb=beforeInClause.findLast(q=>q.kind==='verb'&&!denied(q))
      const removalVerb=clauseVerb??beforeInClause.findLast(q=>!denied(q)&&formAmong(tokenWords(q)[0],removalParticleVerbs))
      if(removalVerb&&formAmong(tokenWords(removalVerb)[0],removalParticleVerbs)){
        // Exclude pure evaluative tail when no removal link holds ("came out nicely" already rejected above).
        if(hasClauseTarget(p)){
          return {allowed:true,cue:`${tokenWords(removalVerb)[0]} ${particle}`,link:'verb-particle',
            reason:`particle "${particle}" linked to removal verb "${tokenWords(removalVerb)[0]}" in the target clause`}
        }
      }
      // Modal + be + off ("Kiln should be off", "Kiln must be off")
      if(isOff&&prevWord&&copulaBe.includes(prevWord)&&clauseWords.some(q=>modalWords.includes(q.key))&&hasClauseTarget(p)){
        return {allowed:true,cue:`be ${particle}`,link:'modal-going',reason:`modal "${particle}" predicate applied to the target`}
      }
      // "Ward comes off the board / canvas / drawing / page / diagram"
      if(isOff&&prevWord&&formAmong(prevWord,['come'])&&nextWord&&['board','canvas','drawing','page','diagram'].includes(nextWord)&&hasClauseTarget(p)){
        return {allowed:true,cue:`${prevWord} ${particle}`,link:'verb-particle-board',
          reason:`"${prevWord} ${particle} ${nextWord}" asks to remove the target from the drawing`}
      }
      // Skip bare unlinked particle ("right away", "out nicely", "turned out great").
      if(nextWord&&evalAfterParticle.has(nextWord))continue
      continue
    }

    // 2c. Verb "go" ("every star should go", "Kiln goes", "Kiln must go")
    if(isGo){
      // "goes to / into / from / through ..." describes a link/movement, not deletion.
      if(nextWord&&directionPreps.has(nextWord))continue
      if(hasClauseTarget(p)){
        const clauseWords=parts.filter(q=>sameLinkedClause(q,p))
        const hasModal=clauseWords.some(q=>modalWords.includes(q.key))
        return {allowed:true,cue:particle,link:hasModal?'modal-go':'verb-go',
          reason:hasModal?`modal "${particle}" predicate applied to the target`:`verb "${particle}" applied to the target`}
      }
    }
  }

  // 3. Denial of needing/wanting/staying ("no more Kiln", "we can do without Kiln", "we don't need Kiln", "nothing should remain")
  const denialTarget=parts.filter(p=>inTargetScope(p))
  const denialHit=denialTarget.find(p=>tokenWords(p).some(w=>formAmong(w,book.denialWord)))
  const negHit=denialHit?denialTarget.find(p=>sameLinkedClause(p,denialHit)&&(p.kind==='negation'||classesOf(p.key).includes('negation')||book.negativePronoun.includes(p.key))):null
  if(denialHit&&negHit){
    const dw=tokenWords(denialHit).find(w=>formAmong(w,book.denialWord))
    return {allowed:true,cue:`${negHit.key} ${dw}`,link:'denial',reason:`negated "${dw}" ("${negHit.key}") in a clause compatible with the target`}
  }

  // 4. "keep only Kiln", "only Kiln stays", "just leave Kiln"
  const keepList=[...book.keepWord,...book.leaveWord,...book.stayWord]
  const keepHit=denialTarget.find(p=>tokenWords(p).some(w=>formAmong(w,keepList)))
  const onlyHit=keepHit?denialTarget.find(p=>sameClause(p,keepHit)&&book.onlyWord.includes(p.key)):null
  if(keepHit&&onlyHit){
    const kw=tokenWords(keepHit).find(w=>formAmong(w,keepList))
    return {allowed:true,cue:`${onlyHit.key} ${kw}`,link:'keep-only',reason:`exclusive keep cue ("${onlyHit.key}" + "${kw}") in a clause compatible with the target`}
  }

  // Determine a clear refusal reason for telemetry & resolution trace.
  const ignoredGoing=parts.find(p=>!denied(p)&&tokenWords(p).some(w=>formAmong(w,book.goingWord)))
  if(ignoredGoing){
    const word=tokenWords(ignoredGoing).find(w=>formAmong(w,book.goingWord))
    return {allowed:false,cue:word,link:'unlinked-particle',
      reason:`particle "${word}" is not syntactically linked to a removal action on the target`}
  }
  return {allowed:false,cue:null,link:null,reason:'no word of removing, no denial and no "keep only" linked to the target'}
}

export function asksRemoval(context,scene,targetItem){
  return explainRemoval(context,scene,targetItem).allowed
}
