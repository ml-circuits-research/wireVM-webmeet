// Spatial and linguistic roles used in a drawing brief. An ordered roster
// describes placement. It creates edges only if the user requests a path.
import {requireThat as check} from './scene.mjs'

const numbers='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
const quantity=word=>/^\d+$/.test(word)?Number(word):numbers.indexOf(word.toLowerCase())
const explicitLayout=/\b(row|column|tree|grid|hub|ring|flow|circle|radial|horizontal|vertical|circular|hierarchical) layout\b/i
const location=/\b(?:on|in|as|into|using|with) (?:the |a |one )?(?:single |horizontal |vertical )?(row|column|tree|grid|hub|ring|circle)\b/i
const ordering=/\b(?:from )?(left[- ]to[- ]right|top[- ]to[- ]bottom|horizontally|vertically)\b/i
const direction=value=>/left|horizontal/i.test(value)?'row':'column'
const concrete=name=>name&&!/^(?:them|all|everything|(?:the |these |all )?(?:nodes|shapes|boxes|steps|stages|objects|diagram|graph|drawing|stops|routes))$/i.test(name)
const descriptor=/(?:\s+in (?:this|that) order|\s+in sequence|\s+as (?:shown|listed))$/i

export function placement(text,heading=false){
  // Never pull a layout out of the subject of an ordinary sentence.
  const axis=explicitLayout.exec(text)??location.exec(text)
  if(heading)return axis?{axis:axis[1].toLowerCase()}:null
  const ordered=ordering.exec(text)
  let m
  const result={}
  if(axis){
    result.axis=axis[1].toLowerCase()
    const after=text.slice(axis.index+axis[0].length).trim().replace(descriptor,'')
    const root=after.match(/^(?:with )?(.+?) (?:in the (?:middle|cent(?:er|re))|at the (?:root|top|cent(?:er|re)))$/i)??
      after.match(/^(?:starting (?:at|with)|rooted at|centered on|centred on) (.+)$/i)
    if(root)return {...result,center:root[1]}
    if((m=after.match(/^(?:with|for) (.+)$/i))&&/\b(?:and|or)\b|,/i.test(m[1]))
      return {...result,list:m[1]}
  }
  // Placement clauses with a named list are more specific than the
  // unqualified "Use a grid" form handled by the layout parser.
  if((m=text.match(/^(?:list|arrange|lay out|place|put|position|order|show) (.+)$/i))&&(axis||ordered)){
    const mark=axis??ordered
    const list=text.slice(text.length-m[1].length,mark.index).trim().replace(/,? (?:in|as|with) (?:a|one)$/i,'')
    if(concrete(list)&&/,| and /i.test(list)&&!/(?:arrows?|links?|called|named)\b/i.test(list))
      return {...result,list,axis:result.axis??direction(mark[1])}
  }
  if(!axis&&(m=text.match(/^(?:place|put|list|show) (.+?) (above|before|to the left of) (.+)$/i))){
    const list=m[1]+', '+m[3].replace(/,? (?:followed by|then) /i,', ').replace(descriptor,'')
    return {axis:m[2].toLowerCase()==='above'?'column':'row',list}
  }
  if((m=text.match(/^(.+?) (?:are|form) (?:the |our )?(\w+) [\w-]+$/i))&&quantity(m[2])>0)
    return {list:m[1],count:quantity(m[2])}
  if(ordered){
    const subject=text.replace(/, (?:from )?(?:left[- ]to[- ]right|top[- ]to[- ]bottom),/i,'')
    if((m=subject.match(/^(?:the |our )?(\w+) [\w-]+ are (.+)$/i))&&quantity(m[1])>0)
      return {axis:direction(ordered[1]),list:m[2],count:quantity(m[1])}
  }
  // A counted list of stops, roles or stages may use any domain noun.
  // Explicit shapes are left to nodeSpec so that their styles survive.
  if((m=text.match(/^(?:i need|i want|give me|put|set up|place|list|show|use|add|create) (\w+) ([\w-]+)(?: (?:in|on) (?:the|a) \w+)? (?:called|named|labeled|labelled|titled) (.+)$/i))&&quantity(m[1])>0)
    return {...result,list:m[3],count:quantity(m[1]),noun:m[2]}
  return null
}

const directed=/\b(?:arrows?|branch(?:es)?|lines?|links?|edges?|connections?|paths?|routes?|shortcuts?|loops?)\b/i
const action=/^(?:add|use|run|draw|give|connect|route|link|join|show|move|send|pass|put|place|make|take|feed|point|split|start|begin|finish|close|continue|complete|create|branch|divide|direct|go|lead|have|let|end)\b/i
const caption=/\s+(?:(?:on|with|using) (?:an? |the )?(?:[\w-]+ ){0,2}(?:arrow|line|one|link|edge) )?(?:labeled|labelled|marked|captioned|named|called|with (?:the )?label|saying)\s+(\uE000\d+\uE001)$/i
const stripParallel=/\s+with (?:an? |one )(?:separate )?(?:arrow|link|edge|line) (?:to|for) each$/i

// Read coordinated arrows as families of sources and destinations. Roles
// omitted from a later clause inherit the explicit role from its head.
// Examples include a fork with several captions and a many-to-one merge.
export function explicitRoutes(text){
  let source,target
  let body=text.replace(stripParallel,'')
    .replace(/^(?:if|when|for|on) [^,]{1,70},\s+(?=(?:add|connect|link|send|point|draw|route|go|it goes) )/i,'')
    .replace(/^(?:have|let) /i,'').replace(/\s+(?:should|must|will|can) (?=(?:lead|point|go|connect|link|feed|send)\b)/i,' ')
    .replace(/\b(?:each of|both of) /gi,'')
  const marked=directed.test(body)
  if(!marked&&!action.test(body)&&!/^(?:from|at|under) |\b(?:point|go|branch|split|arrow) (?:from|at|to|into) /i.test(body))return null
  if(/^(?:label|name|write|mark|use the (?:label|caption)|put .+ on (?:the )?arrow|begin at|start at) /i.test(body))return null
  if(/\b(?:then|finally|through|before)\b/i.test(body)&&!/(?:and|then) (?:one )?from | (?:one|another) through /i.test(body))return null
  if(/^from /i.test(body)&&(!marked||/\bthere are\b/i.test(body)))return null
  let match
  const routes=[]
  // A single or plural edge whose origin is described by a relative clause.
  body=body.replace(/^.*?\b(?:arrows?|edges?|lines?|branches?) (?:leaving|out of|starting from) /i,'')
    .replace(/^(?:show|draw|map|trace) (?:[\w-]+ ){0,5}?(?:flowing|going|moving|traveling|travelling|passing) from /i,'from ')
    .replace(/^(?:close|finish|complete) (?:the )?(?:cycle|loop) by (?:pointing|connecting|linking) /i,'connect ')
    .replace(/,? (?:and|then) (?:the )?(?:one|another|other|second) (?=from |to |through )/gi,';')
    .replace(/\s+and (?:then )?from /gi,';from ')
    .replace(/,?\s+then (?:one )?from /gi,';from ')
  const endpoint=/^(?:from|under|at) (.+?)(?:,\s*| (?:i need|we need|please|draw|run|add|split|send|branch) )/i
  // Directional phrases can precede the verb or follow it.
  if(marked&&(match=body.match(endpoint))){
    source=match[1]
    body=body.slice(match[0].length)
  }
  if((match=body.match(/^(?:split|divide|branch) .+? (?:at|from) (.+?) with /i))||
     (match=body.match(/^.+?\b(?:paths?|routes?|arrows?|links?|lines?|branches?) starting (?:at|from) (.+?), /i))){
    source=match[1]
    body=body.slice(match[0].length)
  }
  if((match=body.match(/^.+?\b(?:arrows?|links?|edges?) (?:going |pointing )?(?:into|to) (.+?), (?=(?:one )?from )/i))){
    target=match[1]
    body=body.slice(match[0].length)
  }
  if(!target&&!source&&marked&&/\bfrom /i.test(body)){
    const match=body.match(/^.+?\bfrom (.+)$/i)
    if(match&&directed.test(body.slice(0,match[0].length-match[1].length)))body='from '+match[1]
  }
  if(!source&&!target&&/^(?:send|pass|move|show|draw|take|route|it goes)\b/i.test(body))
    body=body.replace(/^[^,]+? from (?=.+? (?:back )?(?:to|into) )/i,'from ')
  if(!source&&!target&&!/^from /i.test(body)){
    body=body.replace(/^(?:give) (.+?) (?:its |their )?(?:own )?(?:arrows?|branches?|links?|edges?) /i,'from $1 ')
      .replace(/^(?:connect|point|split|join|link|branch) (?:from )?(.+?) (?:back )?(?:to|at|into) /i,'from $1 to ')
      .replace(/^(.+?) (?:both |all )?(?:point|connect|lead|go) (?:to|at) /i,'from $1 to ')
      .replace(/^(.+?) sends? .+? to (?=[^;]+;to )/i,'from $1 to ')
    if(!/^from /i.test(body))return null
  }
  // A comma can join endpoints ("A, B and C to D") or separate paths.
  // Split only after seeing one complete route on the left.
  const pieces=[]
  for(const phrase of body.split(';')){
    let part=''
    for(const span of phrase.split(/,\s*(?:and )?| and /i)){
      if(/\b(?:to|into|through)\s+\S+/i.test(part)&&/\b(?:to|into|through) /i.test(span)){
        pieces.push(part)
        part=''
      }
      part+=(part?' and ':'')+span
    }
    pieces.push(part)
  }
  for(let part of pieces){
    const annotation=part.match(caption)
    if(annotation)part=part.slice(0,annotation.index)
    part=part.replace(/^(?:the )?(?:one|another|other) /i,'')
    if(target){
      if(!/^from /i.test(part))return null
      routes.push({from:part.slice(5),to:target,label:annotation?.[1]})
      continue
    }
    if(!source||/^from /i.test(part)){
      const pair=part.match(/^(?:from )?(.+?) (?:directly |back |on )?(?:to|into|towards?) (.+)$/i)
      if(!pair)return null
      routes.push({from:pair[1],to:pair[2],label:annotation?.[1]})
    }else{
      const pair=part.match(/^(?:[\w-]+ ){0,6}?(?:to|into|through) (.+)$/i)
      if(!pair)return null
      routes.push({from:source,to:pair[1],label:annotation?.[1]})
    }
  }
  return routes
}
