// links.mjs --write: which dimensions of the profile go together, for the profile tool of the demo.
// From the fictional reference profiles of the training visitors of interview-v1 (the development visitors are
// left out): the correlation of every two dimensions over those visitors. For each dimension the two others that
// go with it most, in the same direction or the opposite one, where the correlation is 0.7 or more.
// The tool uses them to move, more weakly, the dimensions that go with one it has a score for. They are
// correlations in authored profiles, not a validated model of people: the page says so.
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {home} from './config.mjs'
const out=new URL('../weights/links-interview.json',import.meta.url)
const visitors=[]
for(const file of ['agent-data.jsonl','agent-transfer.jsonl'])
  for(const line of (await readFile(join(home,file),'utf8')).trim().split('\n')){
    const v=JSON.parse(line)
    if(v.split==='train')visitors.push(v.reference)
  }
const axes=Object.keys(visitors[0]).sort()
const mean=a=>visitors.reduce((n,v)=>n+v[a],0)/visitors.length
const centred=Object.fromEntries(axes.map(a=>{const m=mean(a);return [a,visitors.map(v=>v[a]-m)]}))
const dot=(x,y)=>x.reduce((n,v,i)=>n+v*y[i],0)
const links={}
for(const a of axes){
  const found=[]
  for(const b of axes){
    if(a===b)continue
    const r=dot(centred[a],centred[b])/Math.sqrt(dot(centred[a],centred[a])*dot(centred[b],centred[b]))
    if(Math.abs(r)>=.7)found.push([b,Math.round(r*100)/100])
  }
  found.sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]))
  if(found.length)links[a]=found.slice(0,2)
}
const result={rule:'for each dimension, the two dimensions that go with it most over the reference profiles of the training visitors of interview-v1, where the correlation is 0.7 or more',
  visitors:visitors.length,links}
if(process.argv[2]==='--write')await writeFile(out,JSON.stringify(result,null,1)+'\n')
console.log(visitors.length,'visitors |',Object.keys(links).length,'of',axes.length,'dimensions have a partner |',JSON.stringify(Object.entries(links).slice(0,5)))
