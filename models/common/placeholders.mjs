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

// labels: wires of the drawing as it is, for a version of execution that asks for it. Then a word of a label that
// is on the drawing is a name wherever it stands, whatever the list says: the list alone leaves a name made of
// common words, such as Review Board, unmasked.
export function placeholders(words,labels=[]){
  const named=new Set()
  for(const {type,slots} of labels)for(const [key,kind,value] of slots)
    if(type==='draw.node'&&key==='label'&&kind==='str')for(const m of String(value).matchAll(word))named.add(m[0].toLowerCase())
  if(named.size){const known=words;words={has:k=>known.has(k)&&!named.has(k)}}
  const number=new Map()
  let last=0
  function scan(rows){
    for(const {type,slots} of rows){
      let run=null
      for(const [key,kind,value] of slots){
        if(!worded(type,key,kind)){run=null;continue}
        const text=String(value)
        let end=0
        for(const m of text.matchAll(word)){
          const k=m[0].toLowerCase()
          if(text.slice(end,m.index).trim()||words.has(k))run=null
          end=m.index+m[0].length
          if(words.has(k))continue
          if(number.has(k))run=number.get(k)
          else{
            if(run===null)run=Math.min(++last,most)
            number.set(k,run)
          }
        }
      }
    }
  }
  const write=text=>text.replace(word,w=>words.has(w.toLowerCase())?w:'P'+(number.get(w.toLowerCase())??most))
  // The same wires with the text to encode beside each literal that holds an unknown word.
  const coded=rows=>rows.map(row=>({...row,slots:row.slots.map(slot=>{
    const [key,kind,value]=slot
    if(counter(row.type,key,kind))return [key,kind,value,'0']
    if(!worded(row.type,key,kind))return slot
    const text=write(String(value))
    return text===String(value)?slot:[key,kind,value,text]
  })}))
  return {scan,write,coded}
}

// encode(state,inputs) is the structural encoder. The current request is numbered first, so a taught wording
// has the same numbers whatever the history and the board hold.
export function numbered(words,encode,state,inputs,current=inputs,labels=[]){
  const names=placeholders(words,labels)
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
