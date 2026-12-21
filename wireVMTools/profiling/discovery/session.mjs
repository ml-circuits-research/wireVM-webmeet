import {observe,uncertain,commitObservation} from './observe.mjs'
import {language} from './language.mjs'
import {reflections as narration} from './reflections.mjs'
import {questions,nextQuestion} from './questions.mjs'
import {assess,summarize,subjectActions} from './evidence.mjs'

const choose=(items,rng)=>items[Math.floor(rng()*items.length)]
const fresh=links=>({links,dismissed:new Set(),turn:0,active:true,asked:[],evidence:[],context:new Map(),skipped:new Set(),last:[],group:null})
export function discovery({mode,contract,decide,groups,prompts,model,links,reflections,random=Math.random}){
  let normalize=language(model.axes,reflections,model.embed?.recognized)
  function install(next,policy){model=next;decide=policy;normalize=language(model.axes,reflections,model.embed.recognized)}
  const bank=questions(model.axes.map(a=>({...a,question:reflections.voices[a.id]?.question??a.question})),prompts)
  let state=fresh(links),voice=narration(reflections,random)
  function snapshot(){
    const {axes}=summarize(state,model)
    return {turn:state.turn,active:state.active,asked:state.asked.length,
      recent:state.recent,mode,policy:state.policy,kind:state.asked.at(-1)?.key,currentAxis:state.asked.at(-1)?.axis,current:state.active?state.asked.at(-1)?.text:null,group:state.group,
      groups:groups.map(({id,name,summary})=>({id,name,summary,axes:axes.filter(a=>a.group===id)}))}
  }
  function ask(matches=[],focus){
    const q=nextQuestion(state,bank,matches,summarize(state,model),{focus,random})
    if(!q){state.active=false;return 'Let’s leave it here for now. You can review or change any of the estimates.'}
    state.asked.push(q)
    return q.text
  }
  const digest=()=>voice.review(summarize(state,model).axes,state)
  function control({action,group,axis,turn}){
    let text=''
    if(action==='clear'){state=fresh(links);voice=narration(reflections,random)}
    else if(action==='pause'){state.active=false}
    else if(action==='start'||action==='focus'){
      if(group&&!groups.some(g=>g.id===group))throw Error('Unknown profile area')
      state.active=true
      if(group)state.group=group
      if(action==='start'&&!state.asked.length){
        const starter=choose(prompts.starters,random)
        state.asked.push({key:'opening',text:starter})
        text=starter
      }else if(action==='start'&&state.asked.length)text=state.asked.at(-1).text
      else text=ask([],group)
    }else if(action==='skip'){
      const q=state.asked.at(-1)
      if(q?.axis)state.skipped.add(q.axis)
      text=ask()
    }else if(action==='rejectHint'){
      state.dismissed.add(axis)
    }else if(action==='explore'){
      const m=model.axes.find(a=>a.id===axis)
      if(!m)throw Error('Unknown profile dimension')
      state.active=true
      state.skipped.delete(axis)
      const q=nextQuestion(state,bank.filter(q=>q.axis===axis),[],summarize(state,model),{random})
      if(q){state.asked.push(q);text=q.text}
      else text=ask([],m.group)
    }else if(['confirm','reverse','dismiss'].includes(action)){
      const claim=state.evidence.find(e=>e.axis===axis&&e.turn===turn&&!e.hidden)
      if(!claim)throw Error('Unknown profile observation')
      if(action==='dismiss'){claim.hidden=true;state.dismissed.add(axis)}
      else{
        if(action==='reverse')claim.value*=-1
        claim.confirmed=true
      }
    }else if(action==='review'){
      text=digest()
      if(state.active)state.asked.push({key:'review',text})
    }
    else throw Error('Unknown profile control')
    return {text,profile:snapshot()}
  }
  function respond(text,proposal,strategy='mini'){
    if(!text.trim()||text.length>1400)throw Error('Use a message of up to 1400 characters.')
    const x=proposal?null:model.embed(normalize(text)),matches=proposal?[]:model.match(x)
    const features=proposal?{}:model.classify(x).features
    const context=proposal?{}:{...features,relevance:matches[0].relevance,polarity:model.polarity(x),turn:Math.min(1,state.turn/10)}
    const narrative=!text.trim().endsWith('?')&&(subjectActions(text).length>0||/^(?:just |recently )?[a-z]+(?:ed|ing)\b|^(?:went|spent|found|got|took|made|did|ran|built|saw)\b/i.test(text))&&
      (text.length>85||/\b(?:I|we)(?:['’](?:m|re)| (?:am|are)) \w+ing\b/i.test(text))
    const allowed=Object.keys(contract.message).filter(op=>!narrative||op!=='tool.profile-defer')
    const op=proposal?.op??decide(x,context,allowed)
    state.policy=[op]
    const current=state.asked.at(-1)
    if(op==='tool.profile-defer')return null
    if(!state.active)return {text:'I’ll keep that out of your profile. I can still draw a diagram or look up a fact.',profile:snapshot()}
    if(op==='tool.profile-pause'){
      state.active=false
      return {text:'Of course. I’ll leave the personal questions here.',profile:snapshot()}
    }
    function invite(pool,key){
      const choices=pool.filter(q=>!state.asked.some(a=>a.text===q))
      if(!choices.length)return {text:ask(),profile:snapshot()}
      const next=choose(choices,random)
      state.asked.push({key,text:next})
      return {text:next,profile:snapshot()}
    }
    if(op==='tool.profile-skip'){
      if(current?.axis)state.skipped.add(current.axis)
      if(state.recent)state.skipped.add(state.recent)
      state.last=[]
      return invite(prompts.changes,'change')
    }
    const thirdParty=/\b(?:he|she|they|their|my (?:cousin|friend|sister|brother|partner|boss|colleague)|a friend|someone|somebody)\b/i.test(text)&&!(/\b(i|we)\b/i.test(text))
    const wordingOnly=proposal?.question&&proposal.proposals?.length===0
    if(thirdParty&&!wordingOnly)return invite(voice.others(text,prompts),'others')
    if(op==='tool.profile-redirect'){
      if(!current)return control({action:'start'})
      return {text:ask(matches),profile:snapshot()}
    }
    if(!wordingOnly&&uncertain(text))return invite(prompts.uncertain,'uncertain')
    const records=proposal?observe(model.axes,text,proposal.proposals):
      assess(model,text,x,current,reflections.voices,normalize)
    if(proposal)for(const r of records)matches.push({axis:model.axes.find(a=>a.id===r.axis),relevance:r.weight,question:r.weight,topics:[r.weight,r.weight,r.weight,r.weight]})
    if(records.length){
      state.turn++
      for(const [i,r] of records.entries())records[i]=commitObservation(state,r,text,strategy)
      state.group=records[0].group
      state.recent=records[0].axis
      for(const m of matches)state.context.set(m.axis.id,.63*(state.context.get(m.axis.id)??0)+.37*m.relevance)
    }
    const {axes}=summarize(state,model)
    const primary=records[0]?.axis
    const mixed=records.some(r=>{
      const a=axes.find(a=>a.id===r.axis)
      return a.mixed&&Math.sign(a.history.at(-2).value)!==Math.sign(r.value)
    })
    const related=state.last.slice(-4).some(id=>links.some(([from,to])=>
      from===id&&to===primary||from===primary&&to===id))
    const different=new Set(records.filter(r=>r.weight>=.325).map(r=>r.quote)).size>=2
    const review=!!records.length&&[5,10].includes(state.turn)
    const followed=current?.key==='connection'||current?.key==='follow'&&current.axis===primary
    const covered=state.asked.some(q=>q.axis===primary)
    const eligible=['tool.profile-explore']
    if(!records.length)eligible.push('tool.profile-bridge')
    else{
      if(mixed)eligible.push('tool.profile-clarify')
      if(related||different)eligible.push('tool.profile-connect')
      if(!covered&&!followed)eligible.push('tool.profile-follow')
      if(review)eligible.push('tool.profile-review')
    }
    const action=proposal?(['review','clarify','connect','follow','bridge','explore'].map(k=>'tool.profile-'+k).find(a=>eligible.includes(a))):decide(x,{...context,observed:!!records.length,different,related,mixed,followed,covered,review,result:1},eligible)
    state.policy.push(action)
    const situation=voice.situation(text,state,prompts,records,action)
    if(proposal?.question&&action!=='tool.profile-review'&&!state.asked.some(q=>q.text===proposal.question)){
      state.asked.push({key:'follow',axis:primary,text:proposal.question})
      return {text:[proposal.intro,proposal.question].filter(Boolean).join(' '),profile:snapshot(),records}
    }
    if(!records.length){
      if(situation)return invite([situation.question],'context')
      const pool=current?prompts.moments:prompts.openings
      return invite(pool,'bridge')
    }
    if(action==='tool.profile-review'){
      const summary=voice.review(axes,state)
      state.asked.push({key:'review',text:summary})
      return {text:summary,profile:snapshot(),records}
    }
    const {intro,question,axis}=voice.answer(state,records,axes,action,model.axes)
    const paired=action==='tool.profile-connect'&&question&&(!intro||records.some(r=>r.value<0))
    if(situation&&action!=='tool.profile-clarify'&&(!paired||situation.contrast)){
      state.asked.push({key:'context',text:situation.question,axis:primary})
      return {text:situation.question,profile:snapshot(),records}
    }
    if(question)state.asked.push({key:axis?'follow':'connection',text:question,axis})
    const next=question??ask(matches)
    return {text:[intro,next].filter(Boolean).join(' '),profile:snapshot(),records}
  }
  return {control,respond,snapshot,install,get active(){return state.active},size:bank.length}
}
