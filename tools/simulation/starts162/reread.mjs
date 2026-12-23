// reread.mjs EVERY FILE... : do the texts taught earlier still get the same syntax from the chat's reader?
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {aligned,close} from '../contrasts74/reader.mjs'
const [every,...files]=process.argv.slice(2),T={},ex=[]
for(const file of files){
  const text=file.endsWith('.gz')?gunzipSync(readFileSync(file)).toString():readFileSync(file,'utf8')
  for(const [i,line] of text.trim().split('\n').entries()){
    if(i%+every)continue
    const row=JSON.parse(line),r=row.original??row
    if(!r.say||!r.syntax||/-p\d+$/.test(r.id))continue
    const t=T[file.split('/').slice(-2).join('/')]??={texts:0,same:0,unread:0}
    t.texts++
    try{const x=await aligned(r.say);const same=x.syntax.trim()===r.syntax.trim();t.same+=same;if(!same)ex.push([r.say.slice(0,160),r.syntax.replaceAll('\n',' ; ').slice(0,330),x.syntax.replaceAll('\n',' ; ').slice(0,330)])}
    catch{t.unread++}
  }
}
console.table(T);for(const e of ex.filter((_,i)=>i%Math.ceil(ex.length/5)===0))console.log(e.join('\n   ')+'\n')
await close()
