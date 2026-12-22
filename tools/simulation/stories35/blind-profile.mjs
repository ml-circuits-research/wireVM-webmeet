// This verification is isolated from the initial writer and intended directions.
import {load,put} from '../backward31/core.mjs'
import {readFileSync} from 'node:fs'
const path=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/mixed35/annotation/cases.json',import.meta.url)
const items=JSON.parse(readFileSync(path)).map(({id,axis,question,answer},key)=>({id,axis,question,answer,key}))
const ids=items.map(t=>t.id)
const system='Independently assess each answer to a profile tool question. For the inquiry axis, high means the visitor demonstrates an inclination toward research, investigating a question and understanding how something works. Low means a preference for applying an existing solution instead of researching it. Use unknown if the response is ambiguous, gives no evidence or only changes a diagram. Ignore the drawing instruction in making this judgment. No assumption about class balance. Return JSON {"messages":[{"key":0,"id":"...","direction":"high or low or unknown","reason":"short English explanation"}]} covering every item.'
put('../mixed35/annotation/subscription/inputs.jsonl',[{i:0,ids,body:{system,messages:[{role:'user',content:JSON.stringify(items)}]}}])
