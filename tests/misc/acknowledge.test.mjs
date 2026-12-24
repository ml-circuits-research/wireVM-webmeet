// The wording of an acknowledgement, version 10 of execution. Mechanics of the tool only: the policy decides
// whether a reply is given, and none of its decisions is exercised here.
import test from 'node:test'
import assert from 'node:assert/strict'
import {acknowledgement} from '../../wireVMTools/misc/acknowledge.mjs'
import book from '../../wireVMTools/misc/acknowledgement-book.mjs'
import {wire,str,ref,atom,reading} from '../../wireVMTools/common/wires.mjs'
import {runtime} from '../common/fixture.mjs'
const {parse}=runtime

// One sentence as the reader gives it: a subject, a verb, and nominals after it, in the order of the text.
function sentence(subject,verb,...rest){
  const rows=[wire('n0','syntax.nominal',...subject.map((v,i)=>str(i===subject.length-1?'head':'dependent',v))),
    wire('c','syntax.clause',atom('form','declarative'),str('verb',verb),ref('subject','n0'),...rest.map((_,i)=>ref('complement','n'+(i+1))))]
  const order=[...subject.map(v=>[v,'n0']),[verb,'c']]
  for(const [i,words] of rest.entries()){
    rows.push(wire('n'+(i+1),'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v))))
    for(const v of words)order.push([v,'n'+(i+1)])
  }
  rows.sourceOrder=order.map(([value,k])=>({value,wires:[k]}))
  return rows
}
const remark=()=>{
  const rows=[wire('c','syntax.clause',atom('form','fragment'),str('discourse','Thanks'))]
  rows.sourceOrder=[{value:'Thanks',wires:['c']}]
  return rows
}
// The replies to the same message said again and again in one conversation.
function run(make,n,story={}){
  const texts=[]
  for(let i=0;i<n;i++){const r=acknowledgement(story,[make()]);story=r.story;texts.push(r.wording)}
  return texts
}

test('a remark gets a plain wording, and none comes twice before all have come once',()=>{
  const texts=run(remark,book.plain.wording.length)
  assert.equal(new Set(texts).size,book.plain.wording.length)
  for(const t of texts)assert(book.plain.wording.includes(t),t)
  assert.equal(run(remark,book.plain.wording.length+1).at(-1),texts[0])
  // Two conversations that begin with other words begin at other places of the list.
  const other=()=>{const rows=remark();rows.sourceOrder=[{value:'Cheers',wires:['c']}];return rows}
  assert.notEqual(run(other,1)[0],texts[0])
})
test('a statement is said back in the second person, every other reply, with a word before it or after it',()=>{
  const said=()=>sentence(['I'],'keep',['three','beehives'])
  const texts=run(said,8)
  const back=texts.filter(t=>/you keep three beehives/i.test(t))
  assert.equal(back.length,4)
  const leads=back.filter(t=>book.lead.some(l=>t===l+', you keep three beehives.'))
  const tails=back.filter(t=>book.tail.some(l=>t==='You keep three beehives, '+l+'.'))
  assert.equal(leads.length,2)
  assert.equal(tails.length,2)
  // Never twice in a row, and the others are wordings of the lists.
  for(const [i,t] of texts.entries()){
    if(back.includes(t))assert(!back.includes(texts[i+1]))
    else assert([...book.plain.wording,...book.more.wording].includes(t),t)
  }
  assert(texts.some(t=>book.more.wording.includes(t)))
})
test('the words of the speaker turn to the listener, a form of "be" with them, a name keeps its capital',()=>{
  const reply=(rows,count)=>acknowledgement({reply:{seed:0,count}},[rows]).wording
  const be=sentence(['I'],'was',['nervous'])
  assert.match(reply(be,0),/, you were nervous\.$/)
  assert.match(reply(be,2),/^You were nervous, /)
  const mine=sentence(['My','sister','Hana'],'fears',['our','bees'])
  assert.match(reply(mine,0),/, your sister Hana fears your bees\.$/)
  assert.match(reply(mine,2),/^Your sister Hana fears your bees, /)
  const named=sentence(['Hana'],'married',['Tom'])
  assert.match(reply(named,0),/, Hana married Tom\.$/)
  const the=sentence(['The','courier'],'lost',['my','package'])
  assert.match(reply(the,0),/, the courier lost your package\.$/)
  // "was" stays with a subject that does not change.
  const third=sentence(['Mila'],'was',['afraid','of','me'])
  assert.match(reply(third,0),/, Mila was afraid of you\.$/)
})
test('nothing is said back that is addressed to the listener, asked, too short or too long',()=>{
  const plain=rows=>{const t=acknowledgement({reply:{seed:0,count:0}},[rows]).wording;assert(book.plain.wording.includes(t),t)}
  plain(sentence(['You'],'are',['a','good','listener']))
  plain(sentence(['I'],'like',['your','drawings']))
  plain(sentence(['I'],'agree'))
  plain(sentence(['I'],'packed',['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen']))
  const asked=sentence(['it'],'is',['late'])
  asked[1]=wire('c','syntax.clause',atom('form','interrogative'),str('verb','is'),ref('subject','n0'),ref('complement','n1'))
  plain(asked)
})
test('the reading of a reply is one the virtual machine can take, and the register counts the replies',()=>{
  let story={off:true}
  for(let i=0;i<12;i++){
    const r=acknowledgement(story,[sentence(['I'],'am',['tired'])])
    const rows=reading(parse,r.reading.replace(/ +(?=@[a-zA-Z0-9_.-]+ syntax\.)/g,'\n'))
    assert(rows.length&&rows.every(w=>w.type.startsWith('syntax.')))
    if(/you are tired/i.test(r.wording)){
      assert.equal(rows.find(w=>w.id==='n0').slots.find(([k])=>k==='head')[2],'you')
      assert.equal(rows.find(w=>w.id==='c').slots.find(([k])=>k==='verb')[2],'are')
      assert(rows.find(w=>w.id==='c').slots.some(([k])=>k==='discourse'))
    }
    assert.equal(r.story.reply.count,i+1)
    assert.equal(r.story.off,true)
    story=r.story
  }
})
