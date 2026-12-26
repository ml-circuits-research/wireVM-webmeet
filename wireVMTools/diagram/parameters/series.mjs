// A series of nodes from one request. The policy points at a name it sees, or at the words for a number of nodes;
// it cannot write names that are not in the message, so the node tool reads the series from the message:
//   two names with the same stem and rising numbers, with a word of range between them, in one word with a sign
//   of range, or side by side with numbers between them left out: "nodes A1 to A5", "Step 1 through Step 4",
//   "A1-A5", "A1.. A5". The reading drops the signs, so "A1, A2, A3" also stands side by side: names whose
//   numbers follow one another are a list, which the policy draws itself;
//   "to" also joins the ends of an arrow: without the word for nodes, "nodes A1 to A5", see below;
//   a number of nodes with no names, "Create 10 nodes", "3 red squares": see quantity.mjs.
// A stated number that differs from the series is refused. Owner and review, 24 December.
import book from './book.mjs'
import lookup from '../lookup-book.mjs'
import described from '../described-book.mjs'
import {formAmong} from '../../common/words/index.mjs'
import {isEdge} from './described.mjs'
import {note} from './scope.mjs'
import {quantityOf} from './quantity.mjs'

const most=40
const digits='0123456789'
// "A12" is the stem "A" and the number 12; "Step" has no number.
function numbered(word){
  let end=word.length
  while(end&&!digits.includes(word[end-1])&&!('abcdefghijklmnopqrstuvwxyz'.includes(word[end-1].toLowerCase())))end--
  let at=end
  while(at&&digits.includes(word[at-1]))at--
  return at<end?{stem:word.slice(0,at),number:Number(word.slice(at,end))}:undefined
}
// A number as digits, or a number word of the book: "10 nodes", "four nodes".
const whole=word=>{
  const n=numbered(word)
  return n?(n.stem?undefined:n.number):Object.hasOwn(book.cardinal,String(word).toLowerCase())?book.cardinal[String(word).toLowerCase()]:undefined
}
// How the nodes look, where their group of words says so and speaks of as many.
const looks=(some,count=some?.count)=>some?.count===count&&Object.keys(some?.look??{}).length?{look:some.look}:{}
export function seriesParameters(c,scene,a,context){
  const hint=String(a.name??'').toLowerCase()
  const said=hint.split(' ').filter(Boolean)
  const line=context.parts.filter(p=>!p.symbol)
  const scope={parts:context.parts,subject:[],segment:null,guessed:false}
  const refuse=(chosen,reason,stated)=>{
    throw Object.assign(Error(stated),{resolution:{...note('name',a,scope,'refuse',undefined,chosen,reason),overrode:false}})
  }
  // A name at a place of the message: one word with its number, or a word and a number after it.
  const nameAt=i=>{
    if(!line[i]||line[i].literal)return
    const one=numbered(line[i].value)
    if(one?.stem)return {...one,parts:[line[i]]}
    const next=line[i+1]&&!line[i+1].literal?whole(line[i+1].value):undefined
    if(!one&&next!==undefined&&line[i+1].sentence===line[i].sentence&&!book.nodeNoun.includes(line[i].key)&&!book.rangeWord.includes(line[i].key))
      return {stem:line[i].value+' ',number:next,parts:[line[i],line[i+1]]}
  }
  const same=(x,y)=>x.stem.toLowerCase()===y.stem.toLowerCase()
  // The two ends of a series that starts at a place of the message.
  const arrow=p=>!p.literal&&(isEdge(lookup.kind,p)||!!formAmong(p.key,described.link))
  const seriesAt=i=>{
    // Both ends in one word, with a sign of range inside: "A1-A5".
    for(const sign of book.rangeWord){
      const k=line[i].value.indexOf(sign)
      if(k<1||sign.length>3||'abcdefghijklmnopqrstuvwxyz'.includes(sign[0]))continue
      const first=numbered(line[i].value.slice(0,k)),last=numbered(line[i].value.slice(k+sign.length))
      if(first?.stem&&last?.stem&&same(first,last)&&last.number>first.number)return [{...first,parts:[line[i]]},{...last,parts:[line[i]]}]
    }
    const first=nameAt(i)
    if(!first)return
    let j=i+first.parts.length
    const marked=line[j]&&!line[j].literal&&book.rangeWord.includes(line[j].key)
    if(marked)j++
    const last=nameAt(j)
    if(!last||!same(first,last)||last.number<=first.number||last.parts[0].sentence!==first.parts[0].sentence)return
    if(!marked){
      // Side by side: a list when the numbers follow one another or a third name of the stem stands beside them.
      const before=i&&nameAt(i-1),after=nameAt(j+last.parts.length)
      if(last.number===first.number+1||before&&same(before,first)||after&&same(after,first))return
    }
    // "Connect Stage 1 to Stage 3" is an arrow, and "Add A1, A5" a list of two. Only "through" says a range by
    // itself; otherwise the sentence must speak of nodes: their number ("5 nodes"), or the word for them just
    // before the names ("nodes A1 to A5").
    if(marked&&book.rangeOnly.includes(line[j-1].key))return [first,last]
    // Names of the taught drawings often carry numbers ("Byline 62, Byline 93"): side by side, only names
    // written as one word with their number count, "A1 A5".
    if(!marked&&(first.parts.length>1||last.parts.length>1))return
    // "nodes N1 to N4", "T10 to T13 as nodes": the word for several nodes just before or after the names.
    // "Connect node T10 to T13" speaks of one node and is an arrow; "The boxes: U 83, W, U 99. The arrows: U 83
    // to U 99" lists boxes and then draws an arrow.
    const end=j+last.parts.length
    const several=[...line.slice(Math.max(0,i-3),i),...line.slice(end,end+3)].some(p=>!p.literal&&
      p.sentence===first.parts[0].sentence&&book.nodeNoun.includes(p.key)&&p.key.endsWith('s'))
    // "Add 5 nodes and connect N1 to N5": between the word for nodes and the names stands a word for an arrow.
    const noun=line.findLastIndex((p,k)=>k<i&&!p.literal&&p.sentence===first.parts[0].sentence&&book.nodeNoun.includes(p.key))
    if(marked&&noun>=0&&line.slice(noun+1,i).some(arrow))return
    if(several||count!==undefined)return [first,last]
    // Without it, "Make Step 1 to Step 4", "I need W1 to W5 in a row": the policy that chose to add a node there
    // chose a series, unless the words speak of an arrow or name what is on the drawing. Two numbers side by side
    // are the two ends of an arrow, and so are far ones. Owner, 24 December: "create 5 nodes with labels A1.. A5";
    // 436 written messages say it so and none was taught (26 December).
    const opening=line.slice(0,i).filter(p=>p.sentence===first.parts[0].sentence)
    const drawn=x=>scene.objects.some(o=>String(o.label).toLowerCase()===(x.stem+x.number).toLowerCase())
    // Nothing but "Stage 1 to Stage 3", or a second pair of the same stem beside it: arrows.
    const pairs=line.filter((p,k)=>{const x=nameAt(k),y=x&&line[k+x.parts.length]&&book.rangeWord.includes(line[k+x.parts.length].key)&&nameAt(k+x.parts.length+1);return y&&same(x,first)&&same(y,first)}).length
    if(!opening.length&&end===line.length||pairs>1)return
    if(!marked||last.number-first.number<2||last.number-first.number>=most||opening.some(arrow)||line[end]&&arrow(line[end])||drawn(first)||drawn(last))return
    return [first,last]
  }
  // The number of nodes that the message states: a number before the word for nodes.
  // "Box Truck 35, Box Truck 36" has a number before "Box" too: the number and the word stand in one nominal.
  const counted=line.find((p,i)=>!p.literal&&whole(p.value)!==undefined&&line[i+1]&&book.nodeNoun.includes(line[i+1].key)&&
    line[i+1].sentence===p.sentence&&line[i+1].wires[0]===p.wires[0])
  const count=counted&&whole(counted.value)
  const noun=said.some(w=>book.nodeNoun.includes(w))
  for(let i=0;i<line.length;i++){
    const ends=seriesAt(i)
    if(!ends)continue
    const [first,last]=ends,text=x=>(x.stem+x.number).toLowerCase()
    // The hint is one end of this series, both ends, or the words for the nodes.
    if(!hint.includes(text(first))&&!hint.includes(text(last))&&!noun)continue
    const size=last.number-first.number+1,chosen=[...new Set([...first.parts,...last.parts])]
    if(size>most)refuse(chosen,'a series longer than the tool makes at once','That is '+size+' nodes. I make at most '+most+' at once.')
    if(count!==undefined&&count!==size)
      refuse([counted,...chosen],'the number and the series differ','The message asks for '+count+' nodes and names '+size+', '+first.stem+first.number+' to '+last.stem+last.number+'. Which is it?')
    const names=Array.from({length:size},(_,k)=>first.stem+(first.number+k))
    return note('name',a,scope,'rule',{name:names[0],series:names,...looks(quantityOf(c,context,a.name),size)},chosen,'a series of names')
  }
  // A number of nodes and no name.
  const some=quantityOf(c,context,a.name)
  if(!some)return
  // Pointed at twice, by two pieces of the same words: the nodes stand already.
  if((context.counted??=new Set()).has(some.head.index))refuse(some.parts,'these words have given their nodes','Those nodes are on the drawing already.')
  if(some.count>most)refuse(some.parts,'more nodes than the tool makes at once','That is '+some.count+' nodes. I make at most '+most+' at once.')
  context.counted.add(some.head.index)
  let from=0
  for(const o of scene.objects){
    const n=o.kind==='node'&&numbered(String(o.label))
    if(n&&n.stem.toLowerCase()===some.stem.toLowerCase()&&n.number>from)from=n.number
  }
  const names=Array.from({length:some.count},(_,k)=>some.stem+(from+1+k))
  return note('name',a,scope,'rule',{name:names[0],series:names,...looks(some)},some.parts,'a number of nodes without names')
}
