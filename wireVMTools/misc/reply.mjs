import {wire,get,ref,turn,reading} from '../common/wires.mjs'
import {acknowledgement} from './acknowledge.mjs'
import {courtesy} from './courtesy.mjs'

// The reply, said and put in memory as the reading of an assistant turn.
function spoken(entry,{s,parse,put,answer}){
  const reply=entry.syntax.replace(/ +(?=@[a-zA-Z0-9_.-]+ syntax\.)/g,'\n')
  for(const w of turn(reading(parse,reply),s.index+1,'assistant')){
    put(wire('reply.'+w.id,w.type,...w.slots.map(([k,t,v])=>t==='ref'?ref(k,'reply.'+v):[k,t,v])))
  }
  answer(entry.text).slots.push(ref('utterance','reply.u'+(s.index+1)))
  return reply
}
export function replyFromCatalog(step){
  const {c,mem,args,s,sentences,story,remember}=step
  const group=get(mem.get(args.choice),'group')
  let entry
  // From version 10 of execution an acknowledgement is worded anew at every reply (acknowledge.mjs); the
  // register of the conversation counts them. Earlier versions take the catalogue in turn.
  if(c.variedReplies&&group==='ack'&&sentences&&remember){
    const made=acknowledgement(story??{},sentences)
    remember(made.story)
    entry={text:made.wording,syntax:made.reading}
  }else{
    const entries=c.replies[group]
    entry=entries[Math.floor(s.index/2)%entries.length]
  }
  return spoken(entry,step)
}
// A courtesy, for a policy taught the courtesy choices (courtesy.mjs).
export function courtesyReply(step){
  const {mem,args,sentences,story,remember}=step
  const made=courtesy(get(mem.get(args.choice),'group'),story??{},sentences)
  remember(made.story)
  return spoken({text:made.wording,syntax:made.reading},step)
}
