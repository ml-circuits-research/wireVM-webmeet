import {wire,get,ref,turn,reading} from '../common/wires.mjs'
import {acknowledgement} from './acknowledge.mjs'

export function replyFromCatalog({c,mem,args,s,parse,put,answer,sentences,story,remember}){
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
  const reply=entry.syntax.replace(/ +(?=@[a-zA-Z0-9_.-]+ syntax\.)/g,'\n')
  for(const w of turn(reading(parse,reply),s.index+1,'assistant')){
    put(wire('reply.'+w.id,w.type,...w.slots.map(([k,t,v])=>t==='ref'?ref(k,'reply.'+v):[k,t,v])))
  }
  answer(entry.text).slots.push(ref('utterance','reply.u'+(s.index+1)))
  return reply
}
