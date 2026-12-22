// Preserve immutable blind inputs separately so authors and reviewers can overlap.
import {load,put,file,mk,digest,render} from '../backward31/core.mjs'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
export const source={confirm:'gaps',proof:'linked'}
export function stream(batch){
 const incoming='subscription/'+source[batch]+'/'
 const outgoing='subscription/'+batch+'/'
 mk(outgoing)
 const previous=load('subscription/audit1/inputs.jsonl')[0].body.system
 const system=previous+' Each size change is one step. The scale is tiny, small, medium, large, larger. For an increase by two steps emit two size changes each with value large, and for a decrease by two steps emit two size changes each with value small.'
 const packets=load(incoming+'inputs.jsonl')
 return {total:packets.length,async next(i){
    const p=packets[i]
    const path=incoming+'part-'+i+'.jsonl'
    while(!existsSync(file(path)))await wait(1500)
    const author=load(path)[0]
    assert.equal(author.request,digest(p.body))
    const cases=JSON.parse(p.body.messages[0].content)
    const messages=cases.map(({key,before,past})=>({key,board:before,past,current:author.output?.[key]?.say??''}))
    const item={i,ids:p.ids,body:{system,messages:[{role:'user',content:JSON.stringify(messages)}]}}
    const dest=outgoing+'input-'+i+'.json'
    if(existsSync(file(dest)))assert.deepEqual(load(dest)[0],item)
    else put(dest,[item])
 }}
}
