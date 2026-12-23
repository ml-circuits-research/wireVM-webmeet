// Run transfer.mjs before with the original selected tool from commit 7275434.
// Extract the old parameter directory into runs/continuation160/control first.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const archive=new URL('../../../runs/continuation160/control/',import.meta.url)
const pins=JSON.parse(readFileSync(new URL('../../../tests/lineage/simulation/continuation160/control.json',import.meta.url)))
const keys=Object.entries(pins.sources).filter(([p])=>p.startsWith('wireVMTools/diagram/parameters/'))
assert(keys.some(([p])=>p.endsWith('/arrow.mjs')))
const targets=new Map(keys.map(([path,expected])=>{
  const url=new URL(path,archive)
  assert.equal(createHash('sha256').update(readFileSync(url)).digest('hex'),expected)
  return [new URL('../../../'+path,import.meta.url).href,url.href]
}))
registerHooks({resolve(specifier,context,next){
  const result=next(specifier,context)
  const url=targets.get(result.url)
  return url?{...result,url}:result
}})
