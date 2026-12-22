// Sample domains only. The agent invents the processes, objects and names.
import {mk,put} from '../backward31/core.mjs'
const domains=[
 'a repair shop or a maker space','a festival or a performance','a delivery business or a port',
 'a community garden or a farm','a film or a recording studio','an independent shop or café',
 'a newsroom or a literary magazine','a software release or a data pipeline','a charity or a local club',
 'a museum or a school','a wildlife refuge or field science','a design team or a photo lab',
 'a kitchen or food market','a library or a volunteer network','a railway or travel agency',
 'a game studio or sports club','a workshop or a small factory','a film archive or conservation project',
 'an outdoor event or a climbing gym','a fashion studio or a textile shop','an artisan or a furniture business',
 'an indie publisher or a podcast','a service desk or equipment rentals','a co-op or shared workspace']
const system='Invent distinct realistic processes for a series of whiteboard conversations in the supplied field. Each case is about one person refining a real workflow. Use concrete, clear labels that belong together. Supply exactly five distinct stage labels in their usual forward order, a detour or branch from an existing stage and a more precise alternative name for the first stage. Use short English names with one or two words, initial capitals and ordinary letters. No digits or punctuation in the labels. The extra stage may require a return for correction. Give a short context for who I am and why this process matters. Return JSON {"messages":[{"key":0,"context":"...","stages":["...","...","...","...","..."],"branch":"...","renamed":"..."}]} with every key.'
mk('subscription/concepts')
put('subscription/concepts/inputs.jsonl',domains.map((field,i)=>{
 const ids=Array.from({length:8},(_,j)=>'story35-'+i+'-'+j)
 return {i,ids,body:{system,messages:[{role:'user',content:JSON.stringify({field,keys:ids.map((_,j)=>j)})}]}}
}))
