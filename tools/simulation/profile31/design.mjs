// Assign whole visitors and all future fragments before requesting any visitor text.
import {config} from '../../../models/profiling/interview/config.mjs'
import {interviewTools} from '../../../wireVMTools/profiling/interview.mjs'
import {ask} from '../../interview/observations.mjs'
import {assert,digest,root,put,read,join,workspace,mix,hash,readFile,families,branches} from './common.mjs'
const roster=[
 ['volunteer race marshal in a rainy town, early shift at a pool','clipped and cheerful'],
 ['restoring a tiny old cinema with two cousins','long beats, fond of a good aside'],
 ['night dispatcher balancing school and caring for a parrot','phone typing, odd detail first'],
 ['ferry deckhand, amateur violin repairer','quiet, wry comparisons'],
 ['costume assistant moving into a flat with friends','casual self-corrections'],
 ['independent bike courier on a ceramics course','short, direct, unpolished'],
 ['chef on a small ship trying to stay in touch with home','voice-note cadence'],
 ['university lab stores clerk who organizes swaps for parents','dry and understated'],
 ['apprentice organ tuner with an old rescue dog','warm and precise'],
 ['locksmith helping at the community radio desk','spoken fragments, gentle wit'],
 ['opera surtitler making a long daily commute','plain, tired after work'],
 ['bus driver returning to climbing after a break','conversational, practical'],
 ['animal shelter coordinator with a crumbling greenhouse','soft humour and tiny details'],
 ['electronics reseller working from the back of a cafe','hurried but sociable'],
 ['school canteen cook writing for a local zine','relaxed and slightly distracted'],
 ['junior set builder sharing rides to a coastal studio','reflective, ordinary words'],
 ['town hall receptionist with a garage full of drums','rambles briefly before the point'],
 ['market gardener learning to sail in the evenings','crisp and informal'],
 ['sports photographer doing weekend house repairs','confiding, occasionally hesitant'],
 ['museum guard studying accounting through distance learning','brief, with precise memories']
]
const groups=await read(join(workspace,'sop-llm-dataset/worlds/profiling/discovery/axes.json'))
const source=await readFile(import.meta.filename)
for(const split of ['train','development']){
  const visitors=[]
  for(const [i,[life,voice]] of roster.entries()){
    const writer=i<7?'qwen':i<14?'opus':'sol'
    if((writer==='sol')!==(split==='development'))continue
    const id='p31-'+String(i+1).padStart(2,'0')
    const questions=groups.map(g=>{
      const a=mix(g.axes,'p31/'+g.id)[i%g.axes.length]
      // Request an actual opening. Only the registered availability order changes.
      const available=[...config.bank].sort((x,y)=>Number(y.id===a.id)-Number(x.id===a.id))
      const tools=interviewTools(config,available)
      const result=tools.execute(tools.initial,0,[],[ask])
      const [question]=tools.snapshot(result.world).questions
      assert.equal(question.axis,a.id)
      assert.equal(result.question,a.question)
      return {group:g.id,axis:a.id,question:result.question,state:digest(result.world.toSOP()),
        high:a.name,low:a.low,order:mix(branches,id+'/'+a.id)}
    })
    visitors.push({id,writer,life,voice,questions:mix(questions,id)})
  }
  assert.equal(visitors.length,split==='train'?14:6)
  await put(join(root(split),'manifest.json'),{version:1,split,seed:731,design:digest(source),bank:hash(groups),
    families,ownership:'Whole fictional visitor, all alternatives, openings and retries. SOL held out as a writer in this pilot.',
    unit:'One actual opening and three counterfactual reply branches. Independent across questions.',
    visitors})
  console.log(split,visitors.length,visitors.length*8)
}
