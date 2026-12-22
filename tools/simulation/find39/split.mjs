// Reserve whole property families before any wording is inspected for the next-step diagnostic.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {digest} from '../backward31/core.mjs'
import {lines,publish} from '../drawPlans38/pool.mjs'
export const lineage=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const plans=lines(readFileSync(new URL('fresh-plans.jsonl',lineage),'utf8'))
const sizes=[4,5,6,8,10],families=['colour','shape','size','rename','arrow']
const ranks=['leftmost','interior-left','interior-right','rightmost']
const parents=plans.filter(p=>p.how==='property'&&ranks[(sizes.indexOf(p.size)+families.indexOf(p.family))%ranks.length]===p.rank)
assert.equal(parents.length,25)
export const development=new Set(parents.map(p=>p.id))
export const assignment={source:digest(plans),development:[...development],train:plans.filter(p=>!development.has(p.id)).map(p=>p.id)}
assert.equal(assignment.train.length,275)
publish('split.json',JSON.stringify(assignment,null,2)+'\n',lineage)
