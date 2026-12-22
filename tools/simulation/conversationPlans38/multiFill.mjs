// Retry only the assignments with a missing author key. Original transport failures remain in the archive.
import {dispatch} from './author.mjs'
import {load,rng,shuffled,file} from '../backward31/core.mjs'
import {assert,read} from '../profile31/common.mjs'
const plans=load('subscription/multiaxis38/plans.jsonl')
const source=await read(file('../conversationPlans38/multi/transport.json'))
const missing=new Set(source.parts.flatMap(r=>r.missing))
const deck=plans.filter(p=>missing.has(p.id)).map(p=>({...p,id:'fill.'+p.id,retries:p.id}))
assert.equal(deck.length,source.unavailable)
const system='For every assigned key write a first-person answer to that real interviewer question. Give a short realistic scene. Include behavioural evidence for every contrast in that scene. The requested lean of 1 means strongly a, 2 mildly a, 3 real evidence on both sides, 4 mildly b, 5 strongly b. Avoid personality jargon and numbers. Never repeat the question, give explicit ratings, or include the interviewer. The setting is optional. About twenty-five words. Output only one complete JSON object, with a messages array containing one object for EACH assigned key. Each object must have the original integer key and a string say containing the visitor answer. Include every key once.'
dispatch('multifill38',shuffled(deck,rng('multifill38')),system,12)
