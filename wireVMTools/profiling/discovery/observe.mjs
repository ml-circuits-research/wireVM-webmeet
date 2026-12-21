// A model proposes a signed observation. Only this operation may turn a proposal
// into evidence. A prediction about another person or a hypothetical is not evidence.
import {get,wire,ref,atom,serialize} from '../../common/wires.mjs'
import {lexicalScores,cueScores} from '../../../models/profiling/terms.mjs'
export const uncertain=s=>/\b(?:imagine|suppose|what if|if (?:i|we)|maybe i|not sure|unsure|undecided|haven't decided|don't know (?:if|whether|why|how i feel)|not yet sure|can't tell (?:if|whether)|i wonder if|(?:would|might) like to try|wouldn't say|never said|(?:don't|do not|didn't|did not) (?:hate|dislike))\b/i.test(s.replaceAll('’',"'"))

export function observe(axes,text,proposals){
  const records=new Map()
  for(const p of proposals){
    const a=axes.find(a=>a.id===p.axis)
    if(!a||![-1,1].includes(p.direction)||!Number.isFinite(p.confidence)||p.confidence<.45||p.confidence>1||
      !p.quote?.trim()||!text.includes(p.quote)||uncertain(p.quote))continue
    if(records.has(a.id)&&records.get(a.id).weight>=p.confidence)continue
    records.set(a.id,{axis:a.id,group:a.group,turn:0,quote:p.quote.slice(0,240),
      value:p.direction*(.22+.63*p.confidence),weight:p.confidence})
  }
  return [...records.values()].sort((a,b)=>b.weight-a.weight).slice(0,6)
}

export function directionOf(text){
  const s=text.replaceAll('’',"'").toLowerCase()
  if(/\b(?:not only|never miss|n't just|n't stop|n't give up|not just)\b/.test(s))return 1
  if(/\b(?:not|no longer|never|hardly|rarely|avoid|hate|dislike|stopped|\w+n't)\b/.test(s.split(/\b(?:that|which|where)\b/)[0]))return -1
  return 0
}

// Keep the attachment of a negation. A separate coordinated clause
// starts a new scope. Nonfinite complements inherit their governor.
function polarityScopes(wires,vocab){
  const nodes=new Map(wires.map(w=>[w.id,w]))
  const children=new Map()
  for(const w of wires){
    const parent=w.type==='syntax.relation'?get(w,'from'):w.id
    if(!children.has(parent))children.set(parent,[])
    for(const [key,t,value] of w.slots){
      if(t==='ref'&&['to','complement','conjunct'].includes(key))children.get(parent).push(value)
    }
  }
  const local=new Map()
  const visited=new Set()
  function visit(id,sign,depth){
    const w=nodes.get(id)
    if(!w||visited.has(id)||depth>24)return
    visited.add(id)
    if(w.type==='syntax.clause'){
      const verb=get(w,'verb').toLowerCase()
      if(get(w,'negation')&&!['only','just'].includes(get(w,'modifier')))sign=-1
      if(['dislike','hate','avoid','stop','stopped'].includes(verb))sign=-1
    }
    for(const [key,value] of lexicalScores([w],vocab)){
      if((local.get(key)?.weight??0)<value.sum)local.set(key,{sign,weight:value.sum})
    }
    for(const child of children.get(id)??[])visit(child,sign,depth+1)
  }
  for(const w of wires)if(w.type==='syntax.clause'&&get(w,'form')==='declarative')visit(w.id,1,0)
  return local
}

export function commitObservation(state,record,text,source){
  if(!record.quote||!text.includes(record.quote)||!Number.isFinite(record.value)||Math.abs(record.value)>1||
    !record.value||!(record.weight>0&&record.weight<=1))throw Error('Invalid profile observation')
  const call=wire('p'+(state.evidence.length+1),'tool.profile-observe',atom('axis',record.axis),
    atom('direction',record.value>0?'positive':'negative'),ref('source','user'))
  const observation={...record,turn:state.turn,strategy:source,operation:serialize(call)}
  state.evidence.push(observation)
  return observation
}

// Only roles and literals from the formalizer are available to this step.
// The original message supplies the verbatim citation after classification.
export function proposeWires(wires,policy,vocab,quote){
  const clauses=wires.filter(w=>w.type==='syntax.clause')
  const words=wires.flatMap(w=>w.slots.filter(([,kind])=>kind==='str').map(s=>s[2])).join(' ').toLowerCase()
  const none=op=>({op:'tool.profile-'+op,proposals:[]})
  if(/\b(?:leave|keep)\b.*\b(?:out|private)\b/.test(words))return none('skip')
  if(/\b(?:stop|end|pause|quit)\b.*\b(?:profiling|game|asking|interview|questions|personal)\b/.test(words))return none('pause')
  if(/\b(?:change (?:the )?subject|rather not|keep (?:it|that) private)\b/.test(words)||/^(?:please )?(?:skip|pass|something else|move on|private)\b/.test(words))return none('skip')
  const disclosure=clauses.some(c=>get(c,'form')==='declarative'&&
    wires.some(w=>w.id===get(c,'subject')&&/^(i|we)$/i.test(get(w,'head'))))
  if(!disclosure&&clauses.some(c=>get(c,'form')==='interrogative')||/\b(?:name|called|lives?|named)\b/.test(words)&&wires.length<=6)return none('defer')
  if(clauses.some(c=>get(c,'form')==='imperative')&&!/\b(i|we|my)\b/.test(words))return none('defer')
  const answer=none('assess')
  if(!wires.length||wires.length>=256)return answer
  const people=clauses.map(c=>wires.find(w=>w.id===get(c,'subject'))).filter(Boolean).map(w=>get(w,'head').toLowerCase())
  if(!people.some(k=>['i','we'].includes(k))&&people.some(k=>/^(she|he|they|someone|somebody|wife|friend|cousin|sister|brother|colleague|partner|mother|father|boss)$/.test(k)))return answer
  const {ranked,abstain,dataset,independent:multi}=policy(wires)
  if(vocab.dataset!==dataset)throw Error('Incompatible profile terms')
  const terms=lexicalScores(wires,vocab.terms)
  const literal=words.replace(/\s+n't/g,"n't")
  const negative=clauses.some(c=>get(c,'negation')&&!['only','just'].includes(get(c,'modifier')))
  const sign=directionOf(literal)||(negative?-1:0)
  const scoped=clauses.length>1?polarityScopes(wires,vocab.terms):new Map()
  const personal=/\b(i|we|my|our|me|myself)\b/.test(words)
  if(multi){
    const cues=cueScores(wires,vocab.cues??{})
    const third=/\b(?:he|she|they|someone|friend|brother|sister|wife|husband|mother|father|cousin|colleague|boss|partner|neighbor|neighbour|director|flatmate)\b/.test(words)
    const claims=clauses.filter(c=>get(c,'form')==='declarative'&&get(c,'subject')).length
    if(!disclosure&&third&&!/\b(?:i|we)\b/.test(words))return answer
    if(!personal&&clauses.some(c=>get(c,'form')==='imperative')||!personal&&abstain>.6&&claims<2)return none('defer')
    if(abstain>.8&&!disclosure)return answer
    const candidates=ranked.map(({axis,probability,direction})=>{
      const term=terms.get(axis.id)
      const cue=cues.get(axis.id)
      const support=term?.sum??0
      const focus=scoped.get(axis.id)?.sign
      const local=cue?.direction??(term&&Math.abs(term.direction)>.45?Math.sign(term.direction):Math.sign(direction))
      const orientation=sign===1?1:focus===-1?-1:focus===1&&sign<0?local:sign||local
      const weight=Math.min(2.8,support)
      const strength=.35*weight+.52*Math.sqrt(probability)+(cue?.score??0)*.46
      return {axis:axis.id,rank:strength,confidence:Math.min(.98,Math.max(.45,strength)),direction:orientation,
        quote,support,probability,phrase:cue?.score??0}
    }).sort((a,b)=>b.rank-a.rank)
    const first=candidates[0]
    if(!personal&&!disclosure&&first.rank<.52)return none('defer')
    if(first.rank<.48||abstain>.8&&first.rank<.92)return answer
    const compound=claims>1||clauses.length>=3||wires.some(w=>w.type==='syntax.coordination')
    answer.proposals=candidates.filter((c,i)=>!i||
      (i<2&&compound&&c.rank>=.55&&c.rank>=first.rank*.42&&(c.support>=.72||c.phrase)))
    return answer
  }
  const candidates=ranked.map(({axis,probability,direction})=>{
    const term=terms.get(axis.id)
    const support=term?.sum??0
    const rank=.59*Math.sqrt(probability)+.42*Math.min(support,3)
    const strength=Math.min(.98,rank)
    const pole=term&&Math.abs(term.direction)>.45?Math.sign(term.direction):Math.sign(direction)
    const local=scoped.get(axis.id)?.sign
    const orientation=sign===1?1:local===-1?-1:local===1&&sign<0?(term?.direction<0?-1:1):sign||pole
    return {axis:axis.id,rank,confidence:strength,direction:orientation,quote,support,probability}
  }).sort((a,b)=>b.rank-a.rank)
  if(!personal&&abstain>.6&&clauses.length<2)return none('defer')
  if(abstain>.9&&wires.length<10&&!candidates.some(c=>c.support>=1.6))return answer
  // Avoid treating adjacent nouns in a single phrase as independent claims.
  const independent=clauses.filter(c=>get(c,'subject')).length>1||
    wires.some(w=>w.type==='syntax.coordination')||clauses.length>=3
  const viable=candidates.filter(p=>p.support>=.75||p.probability>.76)
  answer.proposals=viable.filter((p,i)=>i===0?p.confidence>=.58:
    i===1&&independent&&p.support>=1.45&&p.rank>=.48*viable[0].rank)
  return answer
}
