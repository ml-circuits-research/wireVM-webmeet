// chunker.mjs: the wires written by syntacticChunker (soplang-nlu, strategies/syntactic-chunk/model.py) against those made from the reading,
// in the same tools: taught calls of messages that no training saw are executed again, once with each.
//   node chunker.mjs texts OUT.jsonl MESSAGES.jsonl ROWS.jsonl…      the messages kept out (`held` in the list of soplang-nlu), as model.py write takes them
//   node --import ./chunker-hook.mjs chunker.mjs replay ARCHIVE.zip OUT.json WIRES.jsonl EVERY LANE LANES ROWS.jsonl…
// The calls are the taught ones: what is counted is whether the tools, helped by the wires, still make the recorded drawing and reply.
import {readFileSync,writeFileSync} from 'node:fs'
const [mode,...args]=process.argv.slice(2),lines=f=>readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))
if(mode==='texts'){
  const {readerInput}=await import('../../../../soplang-nlu/lib/syntax.mjs'),[out,list,...files]=args,held=new Set(lines(list).filter(m=>m.held).map(m=>m.text)),said=new Set()
  for(const f of files)for(const r of lines(f))if(held.has(r.say))said.add(r.say)
  writeFileSync(out,[...said].map(text=>JSON.stringify({text,...readerInput(text),src:'held'})).join('\n')+'\n');console.log(said.size,'messages');process.exit(0)
}
const [archive,out,written,every,lane,lanes,...files]=args
const {loadCandidate}=await import('../load.mjs'),{configure}=await import('../shared93/variants.mjs'),{sentences}=await import('../../../models/common/training/translate.mjs'),{request}=await import('../../../wireVMTools/common/inference.mjs')
const {start}=await import('../../../wireVMTools/diagram/scene.mjs'),{close}=await import('../contrasts74/reader.mjs'),{wordsOf}=await import('../../../../soplang-nlu/lib/syntax.mjs')
const wires=new Map(lines(written).map(x=>[x.text,x.chunks])),{model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,circuits:false});await configure('place111',model,runtime);runtime.host.statesMisses=true
// The groups as chunksOf gives them: `parts` are places in the order of the reading, whose words are those of the message.
export function groups(text,order){
  const words=wordsOf(text),chunks=[],made=[];let from=0
  for(const l of wires.get(text).split('\n')){
    const [,id,said,rest]=l.match(/^@(k\d+) syntactic-chunk text=("(?:\\.|[^"\\])*")(.*)$/s),c={id,text:JSON.parse(said),parts:[]}
    for(const [,k,v] of rest.matchAll(/ (\w+)=("(?:\\.|[^"\\])*"|\S+)/g))c[k]=v[0]==='"'?JSON.parse(v):v.replace('$','')
    c.request=+c.request;if(c.negated)c.negated=true;if(c.kind==='symbol')c.kind='marker'
    const at=text.indexOf(c.text,from);from=at+c.text.length;c.first=words.findIndex(w=>w.start>=at);c.last=words.findLastIndex(w=>w.end<=from);made.push(c)
  }
  // A tool may ask for one sentence of the message, whose places are counted from its own beginning.
  const said=order.map(p=>[p.first,String(p.value).split(/\s+/)[0]]),here=o=>said.every(([k,v])=>words[k+o]&&(v.includes(words[k+o].text)||words[k+o].text.startsWith(v)))
  let shift=0;while(shift<words.length&&!here(shift))shift++
  // A sentence that the cutter gave words of another one, "make the last two orange": the reading serves both.
  if(shift===words.length){misplaced++;return}
  for(const [i,p] of order.entries())made.find(c=>c.last>=p.first+shift).parts.push(i)
  const gone=new Map(made.filter(c=>!c.parts.length).map(c=>[c.id,c]))
  for(const c of made)if(c.parts.length){if(gone.has(c.verb))delete c.verb;chunks.push(c)}
  return chunks
}
let misplaced=0;const look=s=>JSON.stringify(s.objects.map(o=>[o.id,o.kind,o.label,o.colour,o.shape,o.size,o.start,o.end])),rows=[];let n=-1,say=''
globalThis.writtenChunks=order=>say?groups(say,order.sourceOrder):undefined
for(const f of files)for(const r of lines(f)){
  if(!wires.has(r.say)||r.history?.length||!r.scene?.objects||!r.after?.objects||!r.calls?.length)continue
  if(++n%+every||Math.floor(n/+every)%+lanes!==+lane)continue
  const x={say:r.say,kind:r.kind,calls:r.calls.map(c=>c.type.replace('tool.','').replace('draw-','')+'('+Object.values(c.args).map(v=>decodeURIComponent(String(v).replace('literal.','').replaceAll('_','%'))).join(',')+')').join(' ')}
  for(const arm of ['reading','chunker']){
    say=arm==='chunker'?r.say:'';let k=0
    try{const state={...start(r.scene),focus:r.focus??''};for(const key of ['mentions','namedGroups','story'])if(r[key])state[key]=r[key]
      const done=await request(runtime,state,sentences(r.syntax,r.sourceOrder)).predict({begin:()=>()=>r.calls[k++]??null})
      x[arm]={drawing:look(done.session.scene)===look(r.after),reply:(done.response??'')===(r.reply??''),error:done.error??''}
    }catch(e){x[arm]={drawing:false,reply:false,error:e.message.slice(0,120)}}
  }
  rows.push(x)
}
writeFileSync(out,JSON.stringify(rows)+'\n');console.log(rows.length,'rows,',misplaced,'sentences with the wires of the reading in both');await model.close?.();await runtime.lib.close();await close();process.exit(0)
