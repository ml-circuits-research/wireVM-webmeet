import {root,read,join,assert,hash,digest,append,put} from './common.mjs'
import {readReply,closeReader,readerHash} from '../exchanges/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
const dir=root(process.argv[2])
const {result}=await read(join(dir,'replies.json'))
const counts={}
const shapes=new Map()
const records=[]
try{
  for(const r of result){
    assert.equal(r.hash,digest(r.say))
    const t={key:r.key,input:r.hash,reader:readerHash}
    try{
      t.syntax=await readReply(r.say)
      const wires=sentences(t.syntax)
      const group=r.writer+'/'+(r.branch?'answers':'openings')
      t.shape=hash(wires.map(row=>row.map(w=>[w.type,w.slots.map(([key,kind,value])=>
        [key,kind,kind==='str'?null:value])])))
      if(!shapes.has(group))shapes.set(group,new Set())
      shapes.get(group).add(t.shape)
      counts[group]=(counts[group]??0)+1
    }catch(e){t.error=e.message}
    records.push(t)
    if(records.length%50===0)console.log(records.length)
  }
  const groups=Object.fromEntries([...shapes].map(([k,v])=>[k,{read:counts[k],shapes:v.size}]))
  const failures=records.filter(t=>t.error).length
  await put(join(dir,'syntax.json'),{readerHash,groups,failures,records})
  console.log(records.length,failures,groups)
}finally{await closeReader()}
