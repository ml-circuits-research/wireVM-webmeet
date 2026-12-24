// reread.mjs IN.jsonl[.gz] OUT.jsonl
// Rows of an earlier pipeline that carry the reading of their time without the order of its words. Each request,
// and each earlier turn of its conversation, is read again by the reader of the page, so the row has the reading
// and the order the encoder of today needs. The taught calls, the replies and the states are kept as they are;
// packable.py then tells which rows still run. A row with a turn the reader rejects is set aside.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {aligned,close} from '../contrasts74/reader.mjs'
const [source,out]=process.argv.slice(2)
const bytes=readFileSync(source),text=(source.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8')
const kept=[],counts={kept:0}
for(const line of text.trim().split('\n')){
  const row=JSON.parse(line)
  try{
    for(const turn of [...(row.history??[]),row]){
      const reading=await aligned(turn.say)
      turn.syntax=reading.syntax
      turn.sourceOrder=reading.sourceOrder
    }
    kept.push(JSON.stringify(row));counts.kept++
  }catch(error){
    const why=String(error.message).split('\n')[0].slice(0,60)
    counts[why]=(counts[why]??0)+1
  }
}
writeFileSync(out,kept.length?kept.join('\n')+'\n':'')
console.log(JSON.stringify({source:source.split('/').at(-1),...counts}))
await close()
