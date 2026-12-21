import {wire,get,ref,turn,reading} from '../common/wires.mjs'

export function replyFromCatalog({c,mem,args,s,parse,put,answer}){
  const entries=c.replies[get(mem.get(args.choice),'group')]
  const entry=entries[Math.floor(s.index/2)%entries.length]
  const reply=entry.syntax.replace(/ +(?=@[a-zA-Z0-9_.-]+ syntax\.)/g,'\n')
  for(const w of turn(reading(parse,reply),s.index+1,'assistant')){
    put(wire('reply.'+w.id,w.type,...w.slots.map(([k,t,v])=>t==='ref'?ref(k,'reply.'+v):[k,t,v])))
  }
  answer(entry.text).slots.push(ref('utterance','reply.u'+(s.index+1)))
  return reply
}
