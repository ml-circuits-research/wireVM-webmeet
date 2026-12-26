// Numbered placeholders for the words that are an accident of one sentence, usually names.
// words is the set of structure words that belongs to a model: words that come back in many training requests.
// Any other word would add noise to the fixed vector of its wire, so it is encoded as a numbered placeholder:
// the first one met is 1, words that follow each other in one wire are one name and share a number, and a word
// keeps its number wherever it comes back, in the request, on the board and in later results. Only the code
// changes. The wire keeps its text, so a tool reads the real name from the wire the policy points at.
const word=/[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*/g
const most=32
// Slots that hold words of a request or of the drawing: the slots of the syntax reading, the text of a value
// the policy can point at, and the label of a node as stored and as shown.
const worded=(type,key,kind)=>kind==='str'&&(type.startsWith('syntax.')||type==='vm.value'&&key==='text'||
  (type==='draw.node'||type==='draw.view')&&key==='label')

// The number of a turn in its conversation is another accident: the policy is shown every turn as the first one.
// The wire keeps the real number for the tools.
const counter=(type,key,kind)=>kind==='atom'&&(type==='channel.turn'&&key==='index'||
  (type==='profile.source'||type==='profile.live-source')&&key==='turn')

// Two ways to tell the content of a name. By list: words is the set of structure words, and any other word is
// content, wherever it stands. By role: words is the set of words that stay visible inside a nominal, and a word
// is content where the reading puts it in a nominal or where it stands in a label of the drawing; a verb, a marker
// or a modifier is never content, whatever the word.
// unknown, with byRole: a word outside a nominal that is not among words has no learned vector. It is written as
// one code for a word the model does not know, which is not the code of a name. The reading says which words are
// grammar and stay as they are: those of the slots auxiliary, negation, conjunction and marker, and a piece the
// reader cut off a word at an apostrophe ('s, 've). No list of them is kept here.
const grammar=key=>key==='auxiliary'||key==='negation'||key==='conjunction'||key==='marker'
const piece=(text,at)=>at>0&&/['’]/.test(text[at-1])&&(at===1||/\s/.test(text[at-2]))
// inside, with byRole: the words that stay visible inside a nominal, a smaller set than words. A nominal is where the
// names stand, and a word that is often part of one ("search index", "claims desk") must stay a name there. The first
// pass of v35, 26 December, showed the same 2,111 words everywhere: whole drawings rose from 66 to 73 of 100 where no
// name held a shown word, and fell from 66 to 60 where one held a word shown for the first time.
export function placeholders(words,byRole=false,unknown=false,inside=words){
  const holds=type=>!byRole||type==='syntax.nominal'||type==='draw.node'||type==='draw.view'
  const number=new Map()
  let last=0
  function scan(rows){
    for(const {type,slots} of rows){
      let run=null
      if(!holds(type))continue
      for(const [key,kind,value] of slots){
        if(!worded(type,key,kind)){run=null;continue}
        const text=String(value)
        let end=0
        for(const m of text.matchAll(word)){
          const k=m[0].toLowerCase()
          if(text.slice(end,m.index).trim()||inside.has(k))run=null
          end=m.index+m[0].length
          if(inside.has(k))continue
          if(number.has(k))run=number.get(k)
          else{
            if(run===null)run=Math.min(++last,most)
            number.set(k,run)
          }
        }
      }
    }
  }
  // By role a word of a clause, a relation or a coordination is written as it is, and elsewhere a word is replaced
  // only when it was met as the content of a name.
  const write=(text,type='',key='')=>{
    const other=(w,at)=>unknown&&!words.has(w.toLowerCase())&&!grammar(key)&&!piece(text,at)?'U':w
    return byRole?
      type.startsWith('syntax.')&&type!=='syntax.nominal'?text.replace(word,other):
        text.replace(word,(w,at)=>number.has(w.toLowerCase())?'P'+number.get(w.toLowerCase()):type==='syntax.nominal'?w:other(w,at)):
      text.replace(word,w=>words.has(w.toLowerCase())?w:'P'+(number.get(w.toLowerCase())??most))
  }
  // The same wires with the text to encode beside each literal that holds an unknown word.
  const coded=rows=>rows.map(row=>({...row,slots:row.slots.map(slot=>{
    const [key,kind,value]=slot
    if(counter(row.type,key,kind))return [key,kind,value,'0']
    if(!worded(row.type,key,kind))return slot
    const text=write(String(value),row.type,key)
    return text===String(value)?slot:[key,kind,value,text]
  })}))
  return {scan,write,coded}
}

// encode(state,inputs) is the structural encoder. The current request is numbered first, so a taught wording
// has the same numbers whatever the history and the board hold.
export function numbered(words,encode,state,inputs,current=inputs,byRole=false,unknown=false,inside=words){
  const names=placeholders(words,byRole,unknown,inside)
  names.scan(current)
  names.scan(inputs)
  names.scan(state)
  const enc=encode(names.coded(state),names.coded(inputs))
  const add=enc.add
  enc.add=events=>{
    names.scan(events)
    add(names.coded(events))
  }
  return enc
}
