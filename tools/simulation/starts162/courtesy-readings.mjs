// courtesy-readings.mjs [TEXTS.json]: the readings of the courtesy wordings (worlds/misc/editor/courtesies.json of
// sop-llm-dataset) by the rVSS reader of the page, as acknowledgements.json holds them. With TEXTS, a file of
// {group:{alone:[text],beside:[text]}}, the wordings are taken from it; without, the texts of courtesies.json are
// read again. Then run npm run lookup-book.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {aligned,close} from '../contrasts74/reader.mjs'
const dataset=resolve(process.env.SOP_LLM_DATASET??resolve(import.meta.dirname,'../../../../sop-llm-dataset'))
const target=resolve(dataset,'worlds/misc/editor/courtesies.json')
const old=JSON.parse(readFileSync(target,'utf8'))
const texts=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):
  Object.fromEntries(Object.entries(old).filter(([k])=>k!=='about').map(([g,v])=>[g,Object.fromEntries(Object.entries(v).map(([k,l])=>[k,l.map(e=>e.text)]))]))
const out={about:old.about}
for(const [group,lists] of Object.entries(texts)){
  out[group]={}
  for(const [k,list] of Object.entries(lists))out[group][k]=await Promise.all(list.map(async text=>({text,syntax:(await aligned(text)).syntax.replace(/\n/g,' ')})))
}
writeFileSync(target,JSON.stringify(out,null,1)+'\n')
await close()
console.log(Object.fromEntries(Object.entries(out).filter(([k])=>k!=='about').map(([g,v])=>[g,Object.values(v).map(l=>l.length)])))
