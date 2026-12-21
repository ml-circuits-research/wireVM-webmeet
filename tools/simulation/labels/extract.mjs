// The blind jobs cannot receive a visitor ID, assignment, syntax, expected
// operations, author prompt, or private character sheet from this file.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home} from '../record.mjs'
import {digest} from '../../interview/sol.mjs'
const [batch]=process.argv.slice(2)
assert(['profile-v1','live-v2','live-v3'].includes(batch))
const dir=join(home,'annotations',batch)
const file=join(home,'batches',batch)
const records=gunzipSync(await readFile(join(file,'records.jsonl.gz')))
const info=JSON.parse(await readFile(join(file,'manifest.json')))
assert.equal(digest(records),info.sha256??info.digest)
const items=[]
for(const line of records.toString().trim().split('\n')){
  const row=JSON.parse(line)
  if(row.completed===false)continue
  const pack=row.pack??row
  assert(pack.split==='train'&&pack.accepted)
  for(const t of pack.turns){
    if(!t.steps.some(s=>s.call.type==='tool.profile-close'))continue
    items.push({question:t.open.prompt,reply:t.say})
  }
}
const body=items.map(x=>JSON.stringify(x)+'\n').join('')
await mkdir(join(home,'annotations'),{recursive:true})
await mkdir(dir)
await writeFile(join(dir,'anonymous.jsonl'),body,{flag:'wx'})
console.log(batch,items.length,digest(body))
