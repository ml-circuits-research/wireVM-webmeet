// A schema-bound interface over the editor transaction. No data writer or dialogue
// history of its own. The only extra state is the current, validated call prefix.
import {get,all,wire,ref,atom,str,serialize,represent} from '../common/wires.mjs'
import {prompt} from '../common/prompt.mjs'
import {identity,conclude} from './identity.mjs'
import {begin} from '../common/vm.mjs'
import {activeMemory} from '../common/state.mjs'
import {checkDeclaredEffect} from '../common/tool-contract.mjs'
import {validateWire} from '../common/sop-world-instance.mjs'
import {constantFeatures} from '../../models/common/encoder.mjs'
import reportBook from './report-book.mjs'
import {isNumericNameValue} from './facts.mjs'
import {lookupInferredKnowledge,surfaceWorkingMemoryCover} from '../common/working-memory/replies.mjs'
import {isFunctionWordQuery,PLURAL_KNOWLEDGE_REFS} from '../misc/reasoning/explain.mjs'
import {WH_WORDS,CLOSED_CLASS_WORDS,FIRST_PERSON,FIRST_PERSON_PRONOUNS,FIRST_PERSON_POSSESSIVES,SECOND_PERSON,THIRD_PERSON_ANAPHORS,ALL_POSSESSIVES,COORD_CONJUNCTIONS,SUBORDINATORS,REL_MARKERS,REL_ADVERB_MARKERS,COPULA_VERBS} from '../common/knowledge-base/grammar.mjs'

const normTok=v=>String(v??'').replaceAll('’',"'").trim().toLowerCase()

function extractClauseSegments(sentences){
  const clauses=[]
  for(const rows of (Array.isArray(sentences)?sentences:[])){
    const order=rows?.sourceOrder??[]
    if(!order.length)continue
    const chunks=Array.isArray(rows?.chunks)?rows.chunks:[]
    if(chunks.length){
      const bySent=new Map()
      for(let i=0;i<order.length;i++){
        const s=order[i]?.sent??0
        if(!bySent.has(s))bySent.set(s,[])
        bySent.get(s).push(i)
      }
      for(const [sid,idxs] of bySent.entries()){
        const idxSet=new Set(idxs)
        const sChunks=chunks.filter(c=>(c.parts??[]).some(i=>idxSet.has(i)))
        const rootVerbs=sChunks.filter(c=>c.kind==='verb'&&(!c.verb||!sChunks.some(p=>p.id===c.verb&&p.kind==='verb')))
        if(rootVerbs.length<=1){
          const subjChunk=rootVerbs[0]?sChunks.find(c=>c.kind==='nominal'&&c.verb===rootVerbs[0].id&&c.role==='subject'):null
          clauses.push({
            sent:sid,
            tokens:idxs.map(i=>normTok(order[i]?.value)).filter(Boolean),
            subjTokens:subjChunk?(subjChunk.parts??[]).map(i=>normTok(order[i]?.value)).filter(Boolean):[],
            subjHead:subjChunk?normTok(order[subjChunk.parts?.at(-1)]?.value):''
          })
          continue
        }
        // Split coordinated/multi-verb sentence into per-root-verb spans using conjunction/token boundaries.
        const verbStarts=rootVerbs.map(v=>Math.min(...(v.parts??[0])))
        let prevSubjTokens=[],prevSubjHead=''
        for(let vi=0;vi<rootVerbs.length;vi++){
          const rv=rootVerbs[vi]
          const subjChunk=sChunks.find(c=>c.kind==='nominal'&&c.verb===rv.id&&c.role==='subject')
          let startIdx=vi===0?idxs[0]:(subjChunk?Math.min(...subjChunk.parts):verbStarts[vi])
          if(vi>0){
            // Include leading conjunction right before startIdx as delimiter, keeping previous tokens in vi-1.
            while(startIdx>verbStarts[vi-1]+1&&sChunks.some(c=>c.verb===rv.id&&(c.parts??[]).includes(startIdx-1)))startIdx--
          }
          let nextStart=idxs.at(-1)+1
          if(vi+1<rootVerbs.length){
            const nextRv=rootVerbs[vi+1]
            const nextSubj=sChunks.find(c=>c.kind==='nominal'&&c.verb===nextRv.id&&c.role==='subject')
            nextStart=nextSubj?Math.min(...nextSubj.parts):verbStarts[vi+1]
            while(nextStart>verbStarts[vi]+1&&sChunks.some(c=>c.verb===nextRv.id&&(c.parts??[]).includes(nextStart-1)))nextStart--
            // Trim trailing coordinating conjunction / subordinator before nextStart
            while(nextStart>startIdx){
              const prevTok=normTok(order[nextStart-1]?.value)
              if(COORD_CONJUNCTIONS.has(prevTok)||SUBORDINATORS.has(prevTok))nextStart--
              else break
            }
          }
          const spanIdxs=idxs.filter(i=>i>=startIdx&&i<nextStart)
          const spanToks=spanIdxs.map(i=>normTok(order[i]?.value)).filter(Boolean)
          const ownSubjTokens=subjChunk?(subjChunk.parts??[]).map(i=>normTok(order[i]?.value)).filter(Boolean):[]
          const ownSubjHead=subjChunk?normTok(order[subjChunk.parts?.at(-1)]?.value):''
          if(vi>0&&clauses.length&&clauses.at(-1).sent===sid){
            const prevCl=clauses.at(-1)
            const gapHasBoundary=idxs.some(i=>i>verbStarts[vi-1]&&i<startIdx&&(COORD_CONJUNCTIONS.has(normTok(order[i]?.value))||SUBORDINATORS.has(normTok(order[i]?.value))))
            const isRelSubj=Boolean(ownSubjHead&&REL_MARKERS.has(ownSubjHead))
            const isParticipialTail=!ownSubjTokens.length&&!gapHasBoundary&&!COORD_CONJUNCTIONS.has(spanToks[0])&&!SUBORDINATORS.has(spanToks[0])
            const prevVerbWords=(rootVerbs[vi-1].parts??[]).map(i=>normTok(order[i]?.value))
            const isCopularWhere=prevVerbWords.some(w=>COPULA_VERBS.has(w))&&REL_ADVERB_MARKERS.has(spanToks[0])
            if(isRelSubj||isParticipialTail||isCopularWhere){
              prevCl.tokens.push(...spanToks)
              if(isCopularWhere&&ownSubjHead){
                prevCl.subjTokens=ownSubjTokens
                prevCl.subjHead=ownSubjHead
              }
              continue
            }
          }
          const effSubjTokens=ownSubjTokens.length?ownSubjTokens:prevSubjTokens
          const effSubjHead=ownSubjHead||prevSubjHead
          if(ownSubjTokens.length){prevSubjTokens=ownSubjTokens;prevSubjHead=ownSubjHead}
          clauses.push({
            sent:sid,
            tokens:spanToks,
            subjTokens:effSubjTokens,
            subjHead:effSubjHead
          })
        }
      }
      continue
    }
    // Traditional syntax.clause fallback when rows.chunks is absent.
    const byId=new Map((Array.isArray(rows)?rows:[]).map(w=>[w.id,w]))
    const synClauses=(Array.isArray(rows)?rows:[]).filter(w=>w?.type==='syntax.clause')
    if(synClauses.length>1){
      for(const cl of synClauses){
        const sw=get(cl,'subject')?byId.get(get(cl,'subject')):null
        const sHead=sw?normTok(get(sw,'head')):''
        const sDeps=sw?all(sw,'dependent').map(normTok):[]
        const relatedIds=new Set([cl.id])
        for(const [,t,v] of (cl.slots??[]))if(t==='ref')relatedIds.add(v)
        for(const w of rows)if(w?.type==='syntax.relation'&&get(w,'from')===cl.id){relatedIds.add(w.id);if(get(w,'to'))relatedIds.add(get(w,'to'))}
        const toks=order.filter(p=>(p?.wires??[]).some(id=>relatedIds.has(id))).map(p=>normTok(p?.value)).filter(Boolean)
        clauses.push({sent:0,tokens:toks.length?toks:order.map(p=>normTok(p?.value)),subjTokens:[...sDeps,...(sHead?[sHead]:[])],subjHead:sHead})
      }
    }else{
      const cl=synClauses[0]
      const sw=cl&&get(cl,'subject')?byId.get(get(cl,'subject')):null
      const sHead=sw?normTok(get(sw,'head')):''
      const sDeps=sw?all(sw,'dependent').map(normTok):[]
      clauses.push({sent:0,tokens:order.map(p=>normTok(p?.value)).filter(Boolean),subjTokens:[...sDeps,...(sHead?[sHead]:[])],subjHead:sHead})
    }
  }
  return clauses
}

function clauseContainsPhrase(tokens,phrase){
  const parts=normTok(phrase).split(' ').filter(Boolean)
  if(!parts.length)return false
  for(let i=0;i<=tokens.length-parts.length;i++){
    let ok=true
    for(let j=0;j<parts.length;j++){
      if(tokens[i+j]!==parts[j]){ok=false;break}
    }
    if(ok)return true
  }
  return false
}

export function valueInSameClauseAsSubject(sentences,{subjectKey='user',roleName='',valueText='',fieldTerms=null}={},extraTerms=null){
  const valLow=normTok(valueText)
  if(!valLow||!Array.isArray(sentences)||!sentences.length)return true
  const clauses=extractClauseSegments(sentences)
  if(!clauses.length)return true
  const matching=clauses.filter(cl=>clauseContainsPhrase(cl.tokens,valLow))
  if(!matching.length)return true
  const rParts=normTok(roleName).split(' ').filter(Boolean)
  const roleHead=rParts.length>1&&ALL_POSSESSIVES.has(rParts[0])?rParts.slice(1).join(' '):rParts.join(' ')
  const roleAppearsAnywhere=roleHead?clauses.some(cl=>clauseContainsPhrase(cl.tokens,roleHead)):false
  const effTerms=extraTerms??fieldTerms
  const isAttrHead=h=>Boolean(h&&(effTerms?.has?.(h)||h==='name'||h==='age'||h==='work'||h==='job'||h==='city'||h==='hobby'||h==='goal'||h==='feeling'))
  for(const cl of matching){
    if(roleHead){
      if(clauseContainsPhrase(cl.tokens,roleHead))return true
      if(!roleAppearsAnywhere&&cl.tokens.some(t=>THIRD_PERSON_ANAPHORS.has(t)))return true
      if(roleAppearsAnywhere&&cl.tokens.some(t=>THIRD_PERSON_ANAPHORS.has(t))&&(!cl.subjHead||isAttrHead(cl.subjHead)||THIRD_PERSON_ANAPHORS.has(cl.subjHead)))return true
      continue
    }
    if(subjectKey==='assistant'||subjectKey==='party.assistant'){
      if(cl.tokens.some(t=>SECOND_PERSON.has(t)))return true
      if(!cl.subjHead&&clauses.length===1)return true
      continue
    }
    // subjectKey === 'user': reject if the clause has an explicit 3rd-person subject head (e.g. "my dad", "my cat", "Tom")
    // unless that subject head is a 1st-person pronoun, the clause carries a 1st-person non-possessive pronoun ("call me Maya"),
    // or the subject head is a declared user-attribute head ("my name", "my job", "my hometown").
    if(!cl.subjHead)return true
    if(FIRST_PERSON.has(cl.subjHead))return true
    if(cl.tokens.some(t=>FIRST_PERSON_PRONOUNS.has(t)))return true
    if(clauses.length===1&&cl.subjHead===valLow&&cl.subjTokens.some(t=>FIRST_PERSON.has(t)))return true
    if(clauses.length===1&&cl.subjHead===valLow&&cl.tokens.some(t=>COPULA_VERBS.has(t))&&cl.tokens.some(t=>FIRST_PERSON_POSSESSIVES.has(t))){
      // Handle 1-clause rVSS copular subject-inversion ("My name is Alex." where syntax.clause.subject = "Alex"
      // and "My name" is complement) while keeping "My sister Ioana..." / "My dad is Alex." 100% blocked.
      const ownedHeads=[]
      for(const rows of sentences){
        if(Array.isArray(rows)){
          for(const nw of rows){
            if(nw?.type!=='syntax.nominal')continue
            const deps=all(nw,'dependent').map(normTok)
            if(!deps.some(d=>FIRST_PERSON_POSSESSIVES.has(d)))continue
            const h=normTok(get(nw,'head'))
            const nonPossDeps=deps.filter(d=>!FIRST_PERSON_POSSESSIVES.has(d))
            ownedHeads.push(h===valLow&&nonPossDeps.length?nonPossDeps.at(-1):h)
          }
        }
        if(!ownedHeads.length&&Array.isArray(rows?.chunks)&&Array.isArray(rows?.sourceOrder)){
          for(const ch of rows.chunks){
            if(ch?.kind!=='nominal')continue
            const toks=(ch.parts??[]).map(i=>normTok(rows.sourceOrder[i]?.value)).filter(Boolean)
            if(!toks.some(t=>FIRST_PERSON_POSSESSIVES.has(t)))continue
            const rest=toks.filter(t=>!FIRST_PERSON_POSSESSIVES.has(t))
            const h=rest.at(-1)??''
            ownedHeads.push(h===valLow&&rest.length>1?rest.at(-2):h)
          }
        }
      }
      if(!ownedHeads.length){
        for(let i=0;i+1<cl.tokens.length;i++){
          if(FIRST_PERSON_POSSESSIVES.has(cl.tokens[i]))ownedHeads.push(cl.tokens[i+1])
        }
      }
      if(ownedHeads.length>0&&ownedHeads.every(h=>isAttrHead(h)))return true
    }
    if(isAttrHead(cl.subjHead)&&(!cl.subjTokens.length||cl.subjTokens.some(t=>FIRST_PERSON.has(t))||!cl.subjTokens.some(t=>SECOND_PERSON.has(t))))return true
  }
  return false
}

const isQuestionOrModifierName=(sentences,value)=>{
  const valLow=String(value??'').trim().toLowerCase()
  if(!valLow)return null
  if(isNumericNameValue(valLow))return 'Numeric value cannot set name'
  if(!Array.isArray(sentences)||!sentences.length)return null
  for(const rows of sentences){
    const order=rows?.sourceOrder??[]
    const lowAll=order.map(p=>String(p?.value??'').trim().toLowerCase())
    const isQ=order.some(p=>p?.ask||p?.value==='?')||
      (Array.isArray(rows?.chunks)&&rows.chunks.some(c=>c?.kind==='verb'&&c.form==='interrogative'))
    const hasExplicitNamingInQ=lowAll.some((w,i)=>
      (w==='call'||w==='name'||w==='nickname')&&
      (lowAll[i+1]==='you'||lowAll[i+1]==='me')&&
      lowAll[i+2]===valLow
    )
    if(isQ&&!hasExplicitNamingInQ)return 'Question cannot set name'
    // Reject adjective modifiers standing before a common noun in a noun chunk ("musical" in "musical instrument").
    if(Array.isArray(rows)){
      for(const nw of rows){
        if(nw?.type!=='syntax.nominal')continue
        const head=String(get(nw,'head')??'').trim().toLowerCase()
        const deps=all(nw,'dependent').map(d=>String(d??'').trim().toLowerCase())
        if(head&&head!==valLow&&deps.includes(valLow))return 'Modifier cannot set name'
      }
    }
    const valParts=valLow.split(' ').filter(Boolean)
    if(valParts.length===1){
      for(let i=0;i+1<lowAll.length;i++){
        if(lowAll[i]!==valLow)continue
        const nextTok=order[i+1]
        const nextPos=String(nextTok?.pos??'').toLowerCase()
        const nextVal=String(nextTok?.value??'').trim()
        // If followed immediately by a lowercase content noun in the same chunk (e.g. "musical instrument"), reject.
        if(Array.isArray(rows?.chunks)){
          const sameChunk=rows.chunks.find(c=>c?.kind==='nominal'&&(c.parts??[]).includes(i)&&(c.parts??[]).includes(i+1))
          if(sameChunk&&sameChunk.parts.at(-1)>i&&nextVal&&nextVal[0]===nextVal[0].toLowerCase()&&!CLOSED_CLASS_WORDS.has(nextVal.toLowerCase())){
            return 'Modifier cannot set name'
          }
        }
        if((nextPos==='noun'||nextPos==='n')&&!WH_WORDS.has(nextVal.toLowerCase())){
          return 'Modifier cannot set name'
        }
      }
    }
  }
  return null
}

const need=(ok,why)=>{if(!ok)throw Error(why)}
const callWire=({type,args},id)=>wire(id,type,...Object.entries(args).filter(([,v])=>v!==undefined).map(([k,v])=>ref(k,v)))
const retained=new Set(['tool.dialog-ask','tool.dialog-pick','tool.dialog-pending','tool.dialog-resolve',
  'tool.dialog-reply','tool.dialog-report','tool.dialog-owner'])
export function menu(c,lib){
  return [...c.ops.filter(t=>t&&(t.startsWith('tool.draw-')||retained.has(t))),
    ...Object.keys(lib.profile.fields).filter(t=>t.startsWith('tool.frame-')&&t!=='tool.frame-match'),...(lib.extra??[])]
}
function references(lib,vm){
  const live=new Map(lib.mem)
  for(const w of [...vm.state,...vm.inputs]){
    need(!live.has(w.id),'Duplicate input')
    live.set(w.id,w)
  }
  return live
}
function match(lib,vm,mem){
  const result=[]
  validateWire(lib.profile,wire('observe','tool.frame-match',ref('source','user')),mem)
  for(const row of vm.inputs){
    if(row.type!=='vm.value')continue
    const candidates=new Map()
    for(const term of lib.lemmatiseWord(get(row,'text'))){
      for(const [id,basis] of lib.index.get(term)??[]){
        if(!candidates.has(id)||basis==='declared')candidates.set(id,basis)
      }
    }
    for(const [id,basis] of candidates){
      const m=wire('match.'+result.length,'frames.match',ref('field',id),ref('value',row.id),atom('basis',basis))
      validateWire(lib.profile,m,mem)
      result.push(m)
    }
  }
  return result
}
// The language view gets the same pointers and marker provenance as the two wire views.
// A compact list omits response templates and seed lists. They stay in the tool.
// Compact a table without altering row membership, columns or pointers.
// A literal identical to its ID suffix has one shared column formula.
// Otherwise use one constant per column or emit the verbatim value in every row.
export function compressGroup(type,rows){
  const variable=[],header=[type]
  for(const [i,[key,kind,token]] of rows[0].values.entries()){
    if(rows.every(w=>w.values[i][2]===token))header.push(key+'='+token)
    else if(kind!=='ref'&&rows.every(w=>w.values[i][1]===kind&&
      w.values[i][2]===(kind==='str'?JSON.stringify(w.id.split('.').at(-1)):w.id.split('.').at(-1))))
      header.push(key+'='+(kind==='str'?'"{suffix}"':'{suffix}'))
    else{variable.push(i);header.push(key)}
  }
  const body=rows.map(w=>['@'+w.id,...variable.map(i=>w.values[i][2])].join(' '))
  return [header.join(' '),body.join(variable.length?'\n':' ')].join('\n')
}
const encoded=new WeakMap()
export function declarationTable(config){
  // A type and an ordered slot signature appear once per group. Every pointer
  // keeps its literal ID. Grouping is independent of this turn and its goal.
  const groups=new Map()
  for(const w of config.public){
    if(!['dialog.category','dialog.predicate','dialog.subject','frames.act',
      'frames.direction','frames.relation','knowledge.source','knowledge.field'].includes(w.type))continue
    const slots=w.slots.filter(([k])=>!['question','confirm'].includes(k))
    const header=[w.type,...slots.map(([key])=>key)].join(' ')
    if(!groups.has(header))groups.set(header,[])
    const values=slots.map(([key,kind,v])=>[key,kind,kind==='ref'?'$'+v:kind==='str'?JSON.stringify(v):v])
    groups.get(header).push({id:w.id,values})
  }
  const compact=config.compactDeclarations
  return Array.from(groups,([h,rows])=>compact?compressGroup(h.split(' ')[0],rows):
    [h,...rows.map(w=>['@'+w.id,...w.values.map(q=>q[2])].join(' '))].join('\n')).join('\n')
}
// VSS gets only the typed state, input wires and public observations.
export function encodeInputs(lib,{state,inputs,markers}){
  return represent(lib.config,state,[...inputs,...markers])
}

// The prompt is only needed by explicit text policies.
export function modelInputs(lib,s,text,transaction){
  const enc=encodeInputs(lib,transaction)
  if(text===undefined)return {enc}
  const {config}=lib,{inputs,markers}=transaction
  if(!encoded.has(config))encoded.set(config,{catalog:constantFeatures(config),table:declarationTable(config)})
  const {catalog,table}=encoded.get(config)
  const facts=[table,...markers.map(serialize)].join('\n').replaceAll('<','‹').replaceAll('>','›')
  const board=prompt(config,s,text,inputs).replace('\nBoard\n',()=> '\nBoard\n'+facts+'\n')
  return {catalog,enc,board}
}
const fold=text=>text.trim().toLowerCase()
export function open(c,lib,parse,s,sentences){
  const tx=bindEditor(c,lib,s,begin(c,parse,s,sentences))
  if(Array.isArray(sentences))tx.sentences=sentences
  const inside=lib?.config?.nominalWords
  if(Array.isArray(sentences)){
    const quotedPos=[],seenQuoted=new Set(),seenUnquoted=new Set()
    for(const rows of sentences){
      for(const o of (rows?.sourceOrder??[])){
        const isQ=o?.literal==='quote'
        quotedPos.push(isQ)
        if(inside?.size){
          const val=String(o?.value??'')
          const low=val.toLowerCase()
          if(isQ){
            const toks=low.split(' ').filter(Boolean)
            if(toks.length&&toks.every(t=>inside.has(t)))seenQuoted.add(val)
          }else{
            seenUnquoted.add(low)
          }
        }
      }
    }
    if(quotedPos.length)tx.quoted=quotedPos
    if(inside?.size){
      const quoted=new Set([...seenQuoted].filter(v=>!seenUnquoted.has(v.toLowerCase())))
      if(quoted.size)tx.quotedInside=quoted
    }
  }
  return tx
}
// Plan validation binds a VM started with explicit typed controls. Live
// requests always use open() with the current soplang-nlu reading.
export function bindEditor(c,lib,s,vm){
  const mem=references(lib,vm),markers=match(lib,vm,mem)
  const observe=(type,rows)=>{
    const producer=wire('observation',type,ref('source','user'))
    const inputs=new Map(mem)
    for(const w of [producer,...rows])inputs.set(w.id,w)
    checkDeclaredEffect(lib,[producer,...rows],inputs)
    return rows
  }
  observe('tool.frame-match',markers)
  if(c.sessionProfile)markers.push(...vm.circuit.select('frames.role'))
  if(lib.observeTypes)markers.push(...observe('tool.observe-types',lib.observeTypes(vm.inputs,mem)))
  if(lib.library)markers.push(...lib.library.observe(vm.inputs))
  for(const m of markers){
    validateWire(lib.profile,m,mem)
    need(!mem.has(m.id),'Repeated observation')
    mem.set(m.id,m)
  }
  const published=[],allowed=new Set(menu(c,lib))
  let txRef=null
  const evidence=new Set(vm.inputs.filter(w=>w.type==='vm.value').map(w=>w.id))
  let aborted=false,n=0,terminal,busy=false
  const snapshots=new Map()
  // A read has no write effect. Mixed plans may share the live editor
  // transaction but never the identity or memory mutation paths.
  const compose=c.composeKnowledge===true
  const compatibleRead=w=>!w.type.startsWith('tool.')||w.type==='tool.knowledge-find'||
    compose&&(w.type==='tool.knowledge-get'||w.type.startsWith('tool.draw-'))
  const field=id=>{
    const p=lib.predicates.get(id)
    need(p,'Undeclared field')
    return p
  }
  const supports=(kind,act)=>need(lib.kinds.get(kind)?.has(act),'Act not declared for kind '+kind)
  const literal=id=>{
    need(evidence.has(id),'Current evidence required')
    const text=fold(get(mem.get(id),'text'))
    need(text,'Empty evidence')
    return text
  }
  // Typed, bounded snapshot read. The set counts known distinct matches only.
  function query(type,args){
    const active=activeMemory({current:vm.circuit})
    const objects=active.filter(w=>w.type==='dialog.entity')
    const items=new Set(),proof=[]
    if(type==='tool.frame-inverse'){
      const name=field(args.field).name,target=literal(args.value)
      for(const w of active)if(w.type==='dialog.claim'&&get(w,'field')===name&&get(w,'polarity')==='positive'&&
        fold(get(w,'value'))===target){
        supports(get(w,'category'),'inverse')
        supports(get(w,'category'),'count')
        items.add(get(w,'subject'))
        proof.push(ref('proof',w.id))
      }
    }else{
      const subject=mem.get(args.subject),direction=get(mem.get(args.direction),'name')
      need(all(mem.get(args.relation),'direction').includes(args.direction),'Unsupported direction')
      supports(get(subject,'category'),direction)
      supports(get(subject,'category'),'count')
      const from=objects.find(w=>get(w,'key')===get(subject,'key'))
      need(from,'Missing or ambiguous starting entity')
      for(const w of objects){
        const parent=get(w,'parent')
        if(direction==='out'&&parent===from.id)items.add(w.id)
        if(direction==='in'&&from.id===w.id&&parent)items.add(parent)
      }
      if(c.sessionProfile)for(const edge of vm.circuit.select('frames.role')){
        const parent=get(edge,'parent'),child=get(edge,'subject')
        if(direction==='out'&&parent===from.id)items.add(child)
        if(direction==='in'&&child===from.id)items.add(parent)
      }
    }
    const set=wire('result.'+n,'frames.set',atom('count',items.size),...[...items].map(k=>ref('item',k)),...proof)
    validateWire(lib.profile,set,new Map(active.map(w=>[w.id,w])))
    return set
  }
  async function libraryCall({type,args}){
    need(!aborted&&!busy&&!terminal&&allowed.has(type)&&n<c.limit,'Library unavailable')
    busy=true
    try{
      need(published.every(compatibleRead),'Read-only library transaction')
      const call=callWire({type,args},'t'+(++n))
      validateWire(lib.profile,call,mem)
      let results
      if(type==='tool.knowledge-find'){
        const termText=literal(args.query)
        let findInputs=vm.inputs
        let resolvedTerm=termText
        const isAnaphor=reportBook.knowledgeRef.includes(termText)||PLURAL_KNOWLEDGE_REFS.has(termText)
        if(c.conversationRegister&&s?.knowledgeFocus?.term&&isAnaphor&&!s.scene.objects.some(o=>fold(o.label)===termText)){
          resolvedTerm=fold(s.knowledgeFocus.term)
          findInputs=vm.inputs.map(w=>w.id===args.query?wire(w.id,w.type,...w.slots.map(([k,t,v])=>k==='text'?str('text',s.knowledgeFocus.term):[k,t,v])):w)
        }
        if(isFunctionWordQuery(resolvedTerm)){
          throw Error('Refused function-word knowledge query: '+resolvedTerm)
        }
        const found=await lib.library.find(call,findInputs,undefined,compose)
        need(!aborted,'Transaction was cancelled')
        let foundResults=found.results
        const inferred=txRef?.inferred??vm.inferred??s?.inferred
        const batch=foundResults[0]
        if(inferred&&batch&&Number(get(batch,'total')??0)===0){
          const reqDomain=String(args.source??'').startsWith('knowledge.')?String(args.source).slice(10):''
          const unified=lookupInferredKnowledge(inferred,termText,'')
          const domainCompatible=(f)=>{
            if(!reqDomain||reqDomain==='general')return true
            const src=String(f?.source??'').toLowerCase()
            if(!src)return true
            if(reqDomain==='places')return src.startsWith('places')
            if(reqDomain==='biography')return src.startsWith('biography')
            if(reqDomain==='taxonomy')return src.startsWith('taxonomy')
            if(reqDomain==='basics')return src.startsWith('basics')
            return true
          }
          if(unified&&unified.kind==='facts'&&unified.facts?.length){
            const extraFacts=[]
            const fields=(lib.config?.public??[]).filter(w=>w.type==='knowledge.field')
            for(const f of unified.facts.filter(domainCompatible)){
              const rel=String(f?.relation??'').trim().toLowerCase()
              const fieldWire=fields.find(fw=>fold(fw.id)===rel||fold(fw.id)==='kb.'+rel||fold(get(fw,'key'))===rel)
              const val=String(f?.value??'').trim()
              const src=String(f?.source||f?.origin||'inferred').trim()
              if(!fieldWire||!val)continue
              extraFacts.push(wire('fact.'+call.id+'.'+(extraFacts.length+1),'knowledge.fact',
                ref('batch',batch.id),str('record',f.id||('inferred.'+extraFacts.length)),
                str('source',src),atom('partial',false),
                str('subject',f.subject||termText),ref('field',fieldWire.id),str('value',val)))
            }
            if(extraFacts.length){
              const nextBatch=wire(batch.id,batch.type,...batch.slots.map(([k,t,v])=>k==='total'?atom('total',extraFacts.length):[k,t,v]))
              foundResults=[nextBatch,...extraFacts]
            }
          }
        }
        snapshots.set(foundResults[0].id,found.snapshot)
        results=foundResults
      }else{
        need(snapshots.has(args.batch),'Unpublished library handle')
        results=[lib.library.answer(call,mem,undefined,compose)]
        if(!compose)terminal={graph:vm.circuit,results}
      }
      for(const w of [call,...results]){
        need(!mem.has(w.id)&&mem.size<c.workingWires,'Duplicate or excessive library result')
        validateWire(lib.profile,w,mem)
        mem.set(w.id,w)
        published.push(w)
      }
      checkDeclaredEffect(lib,[call,...results],mem)
      return results
    }catch(e){aborted=true;throw e}finally{busy=false}
  }
  function execute({type,args}){
    c.tools?.check(type)
    need(!busy,'Await the current operation')
    if(type.startsWith('tool.knowledge-'))return libraryCall({type,args})
    need(!snapshots.size||compose&&type.startsWith('tool.draw-'),'Use a library result before committing')
    need(!aborted&&!terminal&&allowed.has(type)&&n<c.limit,'Closed transaction or unsupported operation')
    const call=callWire({type,args},'t'+(++n))
    const omittedGroundedBar=type==='tool.draw-bar'&&c.groundedContext===true&&args.amount===undefined
    const activeProfile=omittedGroundedBar
      ?{...lib.profile,fields:{...lib.profile.fields,'tool.draw-bar':{...lib.profile.fields['tool.draw-bar'],amount:{kind:['ref'],to:['vm.value']}}}}
      :lib.profile
    validateWire(activeProfile,call,mem)
    const start=vm.events.length,previous=vm.circuit
    const step=(op,a)=>vm.step({type:'tool.dialog-'+op,args:a})
    const putAddress=()=>{
      field(args.field)
      step('field',{subject:args.subject,field:args.field})
      return vm.events.at(-1).id
    }
    const target=k=>get(mem.get(k),'category')
    let answer,hidden
    if(type.startsWith('tool.identity-')){
      need(c.sessionProfile&&published.every(w=>!w.type.startsWith('tool.')||w.type==='tool.frame-find'),'Identity requires an unmodified session')
      terminal=identity(c,s,vm,mem,call,args,literal)
    }else if(type==='tool.frame-link'){
      supports(get(mem.get(args.kind),'name'),'link')
      literal(args.role)
      step('relate',{parent:args.parent,role:args.role,kind:args.kind})
    }else if(type==='tool.frame-find'){
      need(field(args.field).identity,'Expected identity field')
      const expected=query('tool.frame-inverse',args)
      step('find',{mention:args.value})
      const actual=vm.events.at(-1),key=get(actual,'key')
      const ids=all(expected,'item').map(id=>get(vm.circuit.get(id),'key'))
      need(ids.length===0?key==='?':ids.length===1?key===ids[0]:key==='*'&&
        all(actual,'candidate').length===ids.length&&ids.every(k=>all(actual,'candidate').includes(k)),'Identity query mismatch')
    }else if(type==='tool.frame-related'||type==='tool.frame-inverse'){
      answer=query(type,args)
    }else if(type==='tool.frame-address'){
      putAddress()
    }else if(type.startsWith('tool.frame-')){
      const address=args.address??(hidden=putAddress())
      const binding=mem.get(address)??vm.events.at(-1)
      const subject=get(binding,'subject'),p=field(get(binding,'field'))
      const person=mem.get(subject),key=get(person,'key')
      const act=args.act?get(mem.get(args.act),'name'):args.value?'test':'value'
      if(args.act)need(['write','correct','deny'].includes(act),'Unsupported mutation')
      if(key!=='*'&&key!=='?')supports(target(subject),act)
      if(args.value)literal(args.value)
      if((act==='write'||act==='correct')&&args.value){
        const valText=get(mem.get(args.value),'text')
        if(p.name==='name'){
          need(!isNumericNameValue(valText),'Numeric value cannot set name')
          if(txRef?.sentences){
            const nameErr=isQuestionOrModifierName(txRef.sentences,valText)
            need(!nameErr,nameErr)
          }
        }
        if(txRef?.sentences){
          const roleRefId=get(person,'role')
          const roleWire=roleRefId?mem.get(roleRefId):null
          const entRow=Array.isArray(s?.world?.entities)?s.world.entities.find(([ek])=>ek===key):null
          const roleName=roleWire?get(roleWire,'text'):(entRow?.[2]??'')
          need(valueInSameClauseAsSubject(txRef.sentences,{subjectKey:key,roleName,valueText:valText,fieldTerms:lib?.index}),
            'Fact value must belong to the same clause as its subject')
        }
      }
      const before=vm.circuit
      step(act==='value'?'read':act,{address,...(args.value?{value:args.value}:{})})
      if(act==='value'&&key!=='*'){
        // Independent graph check, including retractions. Never use the target answer.
        const active=activeMemory({current:before})
        const entity=active.find(w=>w.type==='dialog.entity'&&get(w,'key')===key)
        const fact=active.find(w=>w.type==='dialog.claim'&&get(w,'subject')===entity?.id&&
          get(w,'field')===p.name&&get(w,'polarity')==='positive')
        const value=vm.events.at(-1)
        need(get(value,'status')===(fact?'known':'unknown')&&get(value,'content')===(fact?get(fact,'value'):''),'Active value mismatch')
      }
    }else vm.step({type,args})
    // Private address construction cannot be referenced by a later model decision.
    const out=terminal?terminal.results:answer?[answer]:vm.events.slice(start).filter(w=>w.id!==hidden&&!w.type.startsWith('tool.'))
    mem.set(call.id,call)
    published.push(call)
    for(const w of out){
      const visible=wire(w.id,w.type,...w.slots.map(([k,t,v])=>k==='by'&&t==='ref'?ref(k,call.id):[k,t,v]))
      // New objects may first appear alongside their referring observations.
      mem.set(w.id,visible)
      published.push(visible)
    }
    if(lib.effects[type]){
      const writes=terminal?terminal.writes:previous!==vm.circuit?['memory']:[]
      const available=answer?new Map([...mem,...activeMemory({current:vm.circuit}).map(w=>[w.id,w])]):mem
      const multiBars=type==='tool.draw-bar'&&out.filter(w=>w.type==='draw.bar').length>1
      const effLib=(omittedGroundedBar||multiBars)
        ?{
          ...lib,
          profile:activeProfile,
          effects:multiBars?{...lib.effects,'tool.draw-bar':{...lib.effects['tool.draw-bar'],many:[...lib.effects['tool.draw-bar'].many,'draw.bar']}}:lib.effects
        }
        :lib
      checkDeclaredEffect(effLib,[call,...out.map(w=>mem.get(w.id))],available,writes)
    }else for(const w of out)validateWire(activeProfile,mem.get(w.id),mem)
    need(mem.size<=c.workingWires,'Working memory exceeded')
    return out.map(w=>mem.get(w.id))
  }
  function finishLibrary(){
    // Published calls include only successful steps. Savepoint rollback
    // removes the batch and its uses together with any other observations.
    const calls=published.filter(w=>w.type.startsWith('tool.'))
    const used=new Set(calls.filter(w=>w.type==='tool.knowledge-get').map(w=>get(w,'batch')))
    // Nothing on record is an answer too. Before 26 December the reply was "I can't do that".
    const inferred=txRef?.inferred??vm.inferred??s?.inferred
    const empty=new Map([...snapshots.keys()].map(id=>mem.get(id)).filter(w=>!used.has(w.id)&&!published.some(f=>f.type==='knowledge.fact'&&get(f,'batch')===w.id))
      .map(w=>{
        const qText=get(mem.get(get(mem.get(get(w,'by')),'query')),'text')
        const cover=inferred?surfaceWorkingMemoryCover(inferred):null
        return [w.id,cover?.body||('I have nothing on record about “'+qText+'”.')]
      }))
    const unfinished=[...snapshots.keys()].filter(id=>!used.has(id)&&!empty.has(id))
    need(!unfinished.length||c.partialResults,'A library lookup has no answer')
    const answers=published.filter(w=>w.type==='knowledge.answer')
    const edited=vm.calls.length>0
    const result=edited?vm.finish():conclude(c,s,vm.circuit,answers.at(-1),calls,published)
    // Advance the clock once. Keep the editor's undo stack and the immutable
    // proof IDs for each answer, even with interleaved and reversed reads.
    const lines=published.map(w=>w.type==='knowledge.answer'||w.type==='draw.result'?get(w,'text'):empty.get(w.id)).filter(Boolean)
    if(edited&&result.response&&!published.some(w=>w.type==='draw.result'))lines.unshift(result.response)
    const lastBatch=published.findLast(w=>w.type==='knowledge.batch'&&Number(get(w,'total')??0)>0&&get(w,'matched'))
    const lastGet=calls.findLast(w=>w.type==='tool.knowledge-get')
    const knowledgeFocus=lastBatch
      ?{term:get(lastBatch,'matched'),source:get(lastBatch,'source'),field:lastGet?get(lastGet,'field'):'',direction:lastGet?get(lastGet,'direction'):'',turn:s.index}
      :result.session?.knowledgeFocus
    const session=knowledgeFocus?{...result.session,knowledgeFocus}:result.session
    return {...result,session,knowledgeReads:{unfinished,empty},response:lines.join('\n')}
  }
  function savepoint(){
    need(!busy&&!aborted,'Inactive request')
    const undo=vm.savepoint()
    const size=published.length,prior={n,terminal},batches=new Map(snapshots)
    return ()=>{
      need(!busy,'Await the current operation')
      undo()
      for(const w of published.splice(size))mem.delete(w.id)
      snapshots.clear()
      for(const [k,v] of batches)snapshots.set(k,v)
      ;({n,terminal}=prior)
      aborted=false
    }
  }
  txRef={inputs:vm.inputs,state:vm.state,markers,published,mem,parameterLog:vm.parameterLog,attachInferred:vm.attachInferred,...c.partialResults?{savepoint}:{},
    snapshot:id=>snapshots.get(id),
    step(item){try{return execute(item)}catch(e){aborted=true;throw e}},
    finish(){
      need(!aborted&&!busy,'Transaction has ended')
      aborted=true
      need(published.at(-1)?.type!=='frames.set','Use the query result before committing')
      if(terminal)return conclude(c,s,terminal.graph,terminal.results.at(-1),published.filter(w=>w.type.startsWith('tool.')),published)
      if(compose&&snapshots.size)return finishLibrary()
      return vm.finish()
    }}
  return txRef
}
