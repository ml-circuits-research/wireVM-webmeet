// Public development only. The utterances, labels and goals below were authored
// independently. Do not import any training resources, policy or model.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'

const path=new URL('../../../tests/lineage/simulation/lookup41/transfer.jsonl',import.meta.url)
const sha=x=>createHash('sha256').update(x).digest('hex')
const lexicons={
  exact:'Aberystwyth Odense Veszprem Luneburg Inari Tarragona Uppsala Tampere Cagliari Bregenz Coimbra Salzburg Zadar Huelva Dubrovnik Lucerne'.split(' '),
  'two-word':['Idris Wharf','Fenwick Lock','Melrose Mill','Cormac Ridge','Dorset Spire','Eldon Pier','Ansel Vale','Primrose Inlet',
    'Huxley House','Dunwich Hall','Chiltern Rise','Yarrow Weir','Avery Square','Blythe Park','Iona Heath','Forbes Manor'],
  'shared-stem':['Juniper Retake','Juniper Rental','Juniper Return','Juniper Refine','Juniper Retire','Juniper Recall',
    'Juniper Retrace','Juniper Retreat','Juniper Reboot','Juniper Resale','Juniper Refill','Juniper Recast'],
  code:'ZV7201 ZV7204 ZV7210 ZV7207 ZV7102 ZV7100 ZV7251 ZV7200 ZV7217 ZV7134 ZV7166 ZV7202'.split(' '),
  invented:'Drosulien Nivathor Quessamber Ilyravan Kreldoza Avensiral Pheliquor Oskadure Belmorthi Vezaniel Ithalune Farsolvik Eshundel Krovessia Riyavel Dalsuphine'.split(' '),
  'near-spelling':'Trevonna Trevona Trevonnae Trevanno Trevanna Trevonn Trevarra Trevola Trevalle Trevolla Trevanto Trevarro'.split(' ')
}

// A, B, C and D in the typed intentions refer to semantic roles. Neither
// screen order nor the first storage order is derived from these letters.
const roots=[
  ['A:green','I need @A in green for tomorrow’s map.'],
  ['B>A','How about an arrow starting at @B and ending at @A?'],
  ['C:inspect','Which colour is @C at the moment?'],
  ['D:remark','My grandparents used to spend August in @D.'],
  ['B:orange A:teal','Could you colour @B orange and use teal for @A?'],
  ['D>B A:blue','Draw a line with an arrowhead from @D to @B. @A should be blue as well.'],
  ['C:purple A:green D:red','For the three stops, let’s give @C purple, @A green and @D red.'],
  ['B>C D>A','Put in two routes, please. An arrow from @B to @C, then another from @D to @A.'],

  ['B:red','We’re running late. Could you just turn @B red?'],
  ['C:inspect','What shape did we use for @C?'],
  ['D>A','I want people to walk from @D to @A. Can you show that with an arrow?'],
  ['A:remark','The photograph in my notebook was taken at @A.'],
  ['C:orange B>D','Use orange for @C, then run an arrow from @B over to @D.'],
  ['D:teal B:blue','I’d prefer teal on @D and blue on @B.'],
  ['A>B C:red D:green','Add an arrow from @A to @B. While you’re there make @C red and @D green.'],
  ['D:purple B:red C:orange','Three colour changes for the legend, please. @D in purple, @B in red, and @C in orange.'],

  ['D:green','The one labelled @D needs to show up in green.'],
  ['A:remark','I still think @A sounds like the title of a film.'],
  ['B>D','Can we start an arrow at @B? It should point to @D.'],
  ['C:inspect','Would you remind me what @C looks like on this diagram?'],
  ['A:teal C:purple','Please change @A to teal. I also need @C in purple.'],
  ['C>A B>D','I’m missing the arrows from @C to @A and from @B to @D. Could you add both?'],
  ['B:blue C>D A:red','Give @B a blue outline, draw an arrow from @C to @D and colour @A red.'],
  ['D:orange A:green B:teal','Can I have @D orange, @A green and @B teal, in that order?'],

  ['A:inspect','Could you check which colour @A has now?'],
  ['D:blue','For batch tracking, please use blue on the node marked @D.'],
  ['C:remark','We used @C as our reference number last month.'],
  ['A>C','Add a one-way connection going from @A to @C.'],
  ['B:red D:purple','The printout needs a red @B and a purple @D. Can you do those two?'],
  ['C>A D:orange','Can you point an arrow from @C towards @A and change @D to orange?'],
  ['A:green B:orange C:blue','Sort out the status colours for me. Green for @A, orange for @B, blue for @C.'],
  ['D>B C:purple A:teal','Let @D point to @B with an arrow. Please use purple on @C and teal on @A.'],

  ['B>A','For the opening scene I need an arrow from @B to @A.'],
  ['D:inspect','Do you see the item named @D? What colour is it?'],
  ['C:purple','Can the outline of @C be purple?'],
  ['A:remark','I made up the word @A while I was waiting for the train.'],
  ['C:green A>D','Please give @C a green border. I also need an arrow running from @A to @D.'],
  ['B:orange D:blue','How about orange for @B and blue for @D?'],
  ['A>C D>B','Our directions should be arrows leading from @A to @C and from @D to @B. Please draw them.'],
  ['D:red A:teal C:green','We have three more to recolour. Can you make @D red, @A teal and @C green?'],

  ['D:remark','The first version of my script had a character called @D.'],
  ['C:teal','Switch @C over to teal, please. I keep losing track of it.'],
  ['A:inspect','Which shape on the board carries the name @A?'],
  ['C>B','The arrow I need goes from @C to @B. Could you put that in?'],
  ['D:purple A:orange','Change two outlines, @D to purple and @A to orange.'],
  ['C>D A:blue','Add an arrow pointing from @C to @D. Blue would work better for @A too.'],
  ['B:teal D:red C:orange','For this pass, colour @B teal and @D red. @C should be orange.'],
  ['B:blue D>A C:purple','Could we have @B in blue, an arrow from @D to @A, and @C in purple?']
]

const ordered=(pool,key)=>[...pool].sort((a,b)=>{
  const x=sha(key+'|'+a),y=sha(key+'|'+b)
  return x<y?-1:x>y?1:0
})
const rotate=(items,n)=>items.slice(n).concat(items.slice(0,n))
const colours='red green blue teal orange purple pink brown grey gold cyan navy violet'.split(' ')
const shapes='circle rectangle rounded star triangle hexagon diamond square ellipse'.split(' ')
const roles=['A','B','C','D','E']
const variants=['original','swapped','permuted']
const lines=[]
assert.equal(roots.length,8*Object.keys(lexicons).length)
for(const [index,[spec,phrase]] of roots.entries()){
  const category=Object.keys(lexicons)[Math.floor(index/8)]
  const parent='transfer41-'+String(index+1).padStart(2,'0')
  const goals=spec.split(' ').map(entry=>{
    if(entry.includes('>')){
      const [target,to]=entry.split('>')
      return {action:'arrow',target,to}
    }
    const [target,value]=entry.split(':')
    return colours.includes(value)?{action:'colour',target,value}:{action:value,target}
  })
  assert.deepEqual([...new Set(Array.from(phrase.matchAll(/@([A-E])/g),m=>m[1]))].sort(),
    [...new Set(goals.flatMap(g=>[g.target,g.to].filter(Boolean)))].sort())
  const labels=ordered(lexicons[category],parent+'/names').slice(0,5)
  const order=ordered(roles,parent+'/storage')
  const at=ordered(roles,parent+'/screen')
  const nodes=roles.map(role=>{
    const slot=at.indexOf(role)
    const paint=goals.find(g=>g.target===role&&g.action==='colour')?.value
    const colour=ordered(colours,parent+'/'+role+'/ink').find(c=>c!==paint)
    const shape=ordered(shapes,parent+'/'+role+'/outline')[0]
    const x=(slot%3-1)*640+index*2
    const y=Math.floor(slot/3)*490-index*3
    return {colour,shape,x,y}
  })
  const base=[]
  for(const variant of variants){
    const names=variant==='swapped'?rotate(labels,1+index%4):labels
    const ids=variant==='permuted'?rotate(order,1+(index*3)%4):order
    const objects=ids.map(role=>{
      const j=roles.indexOf(role)
      return {label:names[j],...nodes[j]}
    })
    const text=phrase.replace(/@([A-E])/g,(_,role)=>names[roles.indexOf(role)])
    const mapped=goals.map(g=>({...g,target:ids.indexOf(g.target),...(g.to?{to:ids.indexOf(g.to)}:{})}))
    assert(mapped.every(g=>objects[g.target]&&['colour','arrow','inspect','remark'].includes(g.action)))
    assert(mapped.every(g=>g.action!=='colour'||objects[g.target].colour!==g.value))
    assert(mapped.every(g=>g.action!=='arrow'||objects[g.to]&&g.target!==g.to))
    const projection=mapped.map(g=>{
      const point=i=>[objects[i].x,objects[i].y]
      return [g.action,point(g.target),g.to===undefined?g.value:point(g.to)]
    })
    if(variant==='original')base.push(...projection)
    else assert.deepEqual(base,projection)
    lines.push({id:parent+'-'+variant,parent,variant,category,text,objects,goals:mapped})
  }
  const [a,b,c]=lines.slice(-3)
  assert.notEqual(a.text,b.text)
  assert.equal(a.text,c.text)
  assert.deepEqual(a.goals,b.goals)
  assert(a.objects.every((o,i)=>o.label!==b.objects[i].label&&o.label!==c.objects[i].label))
  assert.deepEqual(a.objects.map(o=>o.label).sort(),b.objects.map(o=>o.label).sort())
  assert.deepEqual(a.objects.map(o=>JSON.stringify(o)).sort(),c.objects.map(o=>JSON.stringify(o)).sort())
}
const raw=lines.map(r=>JSON.stringify(r)+'\n').join('')
assert.equal(lines.length,144)
assert.equal(new Set(lines.map(r=>r.id)).size,lines.length)
if(process.argv.includes('--write')&&!existsSync(path))writeFileSync(path,raw,{flag:'wx'})
assert.equal(readFileSync(path,'utf8'),raw)
console.log(sha(raw),roots.length,lines.length)
