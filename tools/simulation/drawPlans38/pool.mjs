import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {lineage,contract} from './menu.mjs'
import {digest} from '../backward31/core.mjs'
export const runRoot=new URL('../../../runs/drawPlans38/',import.meta.url)
const path=file=>new URL('drawPlans38/'+file,lineage)
const summary=JSON.parse(readFileSync(path('summary.json'),'utf8'))
assert.equal(summary.contract,contract)
export const lines=source=>source.trimEnd().split('\n').map(JSON.parse)
export const text=rows=>rows.map(q=>JSON.stringify(q)).join('\n')+'\n'
const source=gunzipSync(readFileSync(path('witnesses.jsonl.gz'))).toString()
const plans=readFileSync(path('plans.jsonl'),'utf8')
assert.equal(digest(source),summary.witnesses)
assert.equal(digest(plans),summary.frozen)
export const byId=new Map(lines(plans).map(p=>[p.id,p]))
export const valid=lines(source).filter(w=>w.form!=='rejected')
export function publish(file,value,base=runRoot){
  mkdirSync(base,{recursive:true})
  const dest=new URL(file,base)
  if(!existsSync(dest))writeFileSync(dest,value,{flag:'wx'})
  assert.equal(digest(readFileSync(dest,'utf8')),digest(value))
}
