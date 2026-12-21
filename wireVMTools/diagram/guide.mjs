import {description,editCommand} from './description.mjs'
import {diagramBrief} from './brief.mjs'
// Read-only guidance and explicit diagram controls share the same command entry.
import {layouts,nodes} from './scene.mjs'
import {closeWord,normalizeRequest,layoutAliases} from './node-spec.mjs'

const topics={
  graph:'diagram diagrams graph graphs workflow flowchart network',
  arrows:'arrow arrows connection connections connector connectors lines line edge edges link links connect direction style label',
  layout:'layout layouts arrange rearrange align grid tree flow hub ring circle row column',
  editing:'editing edit select selection move colour color resize size font text delete rename property properties node nodes shape shapes boxes star',
  chat:'chat conversation talk greet remember memory names name persona',
  charts:'chart charts plot bar bars data numbers',
  groups:'group groups ungroup grouping',
  history:'undo redo history restore reset clear export download svg save',
  walkthrough:'walkthrough tutorial example examples demo story start',
}
function topicOf(words){
  for(const fuzzy of [false,true]){
    for(const [topic,terms] of Object.entries(topics)){
      if(terms.split(' ').some(t=>words.some(w=>fuzzy?closeWord(w,t):w===t)))return topic
    }
  }
  return 'intro'
}
const wordsOf=text=>text.toLowerCase().match(/[a-z]+/g)??[]
export function shortcut(text,scene){
  const brief=diagramBrief(text,scene)
  if(brief)return brief
  const request=normalizeRequest(text)
  const command=request.toLowerCase()
  const match=/^(?:layout(?:\s+|:\s*)|(?:(?:arrange|rearrange|organize|align|lay out|put|place|make|set|switch|change|use|apply)\s+)(?:(?:all |the |my |these )*(?:nodes|diagram|graph|shapes|boxes|layout|it|them|everything)\s+)?(?:(?:in|into|as|to|using)\s+)?(?:an? |the )?|(?=[a-z]+ layout$))([a-z]+)(?: layout)?$/.exec(command)
  if(match){
    const preset=Object.hasOwn(layoutAliases,match[1])?layoutAliases[match[1]]:match[1]
    const addingShape=/^(?:make|put|place|change) (?:it )?(?:a |an )?(?:circle|tree|ring|chain|flow)$/.test(command)
    if(layouts.includes(preset)&&!addingShape)return {kind:'layout',preset}
  }
  if(/^layout\b/.test(command))return {kind:'help',topic:'layout'}
  const words=wordsOf(command)
  const first=words[0]??''
  const drawing=/\b(?:diagram|graph|nodes?|arrows?|boxes|edges?|draw|layout|shapes?|connect|bars?|canvas|flowchart|charts?)\b/.test(command)
  if(drawing&&/\b(?:why (?:did|are|is|do)|i asked|i wanted|wrong|instead of|not what|didn.t (?:ask|want|draw)|don.t (?:want|show|draw)|you drew|you made|that.s not|what happened)\b/.test(command)&&
    !/^(?:add|draw|create|make|connect|rename)\b/.test(command))return {kind:'help',topic:'graph'}
  if(drawing&&/^(?:how (?:do|can|would|to)|show me how|what can|teach me)\b/.test(command))
    return {kind:'help',topic:topicOf(words)}
  if(command==='?'||text.trim()==='?'||first==='help'||first==='examples'||first==='example'||
      (first.startsWith('hel')&&closeWord(first,'help')))
    return {kind:'help',topic:topicOf(words)}
  return editCommand(request,scene)??description(request,scene)
}

export function guide(scene,text,topic){
  const ns=nodes(scene),a=ns[0]?.label,b=ns[1]?.label
  const fresh=base=>{
    let name=base,i=1
    while(scene.objects.some(o=>o.label.toLowerCase()===name.toLowerCase()))name=base+(++i)
    return name
  }
  const x=fresh('Inbox'),y=fresh('Review'),z=fresh('Done'),spark=fresh('Spark')
  const route=[a||x,b||y]
  const [from,to]=route
  const lesson=topic||topicOf(wordsOf(text))
  const starter=[...(!a?['Add a node named '+from+'.']:[]),...(!b?['Add a node named '+to+'.']:[])]
  const examples=(...lines)=>lines.map(body=>({body,example:true}))
  const steps={
    intro:[
      a&&b?'We can build a flow together. Start by sending a request from '+a+' to '+b+'.':'We can draw a flow together. Let’s give the first two steps a name.',
      ...examples(...starter,'Connect '+from+' to '+to+'.'),
      'Click the line to give it a label, or ask me to change its style. Then try another arrangement.',
      ...examples('Make the arrow dashed.','Layout ring'),
      'I can also keep track of a name while we chat. What would you like to try?'
    ],
    graph:[
      'For a connected diagram, name the steps in order or tell me how many nodes you want. A bar chart uses numeric values for each label.',
      ...examples('Draw a graph with three nodes named '+x+', '+y+' and '+z+'.','Layout tree'),
      'To draw separate shapes, ask for each shape by name. Connect them when you’re ready. Undo reverses the last edit.',
      ...examples('Add a star called '+spark+'.','Connect '+spark+' to '+(a||x)+'.')
    ],
    walkthrough:[
      'Let’s follow an item from arrival to approval. Make three stops, then connect them in order.',
      ...examples('Add a box called '+x+'.','Add a circle named '+y+'.','Add a star named '+z+'.'),
      ...examples('Connect '+x+' to '+y+'.','Connect '+y+' to '+z+'.'),
      'Now arrange the flow from top to bottom. Click a line to mark the handoff, then download the SVG.',
      ...examples('Layout tree')
    ],
    arrows:[
      'An arrow has a start, an end and an optional label. Let’s connect '+from+' to '+to+', then name the connection.',
      ...examples(...starter,'Connect '+from+' to '+to+'.','Label the arrow Next.','Make the arrow dotted.'),
      'Have several arrows? Click the exact line or pick it in Objects. You can change either end, reverse it, or set a solid, dashed or dotted line. Drag the line to add a bend. Drag either end around a shape or onto another node. Auto route clears bends and attachments. Legend lists the connections.'
    ],
    editing:[
      'Choose an object on the canvas to inspect its properties. Try adding a star, changing its colour and moving it.',
      ...examples('Add a star named '+spark+'.','Make '+spark+' bigger and red.',a?'Move '+spark+' below '+a+'.':'Move '+spark+' right.'),
      'In Properties you can set exact dimensions and text size independently. Drag a node to move it or pull a corner to resize it. Move Properties by its title. Try + Add for the full gallery. Apply commits the form as one undoable edit.'
    ],
    layout:[
      'New nodes start in a row. Choose a layout before or after adding them. Drag a node to keep your own positions. Apply a layout again to rearrange the whole board. Ring places the nodes around a circle.',
      ...examples(...starter,'Layout row','Layout column','Layout grid','Layout ring'),
      'Choose a node before using Hub to put it in the middle. Tree follows arrows down the page and Flow runs left to right. Undo brings back the previous arrangement.',
      ...examples('Layout hub','Layout tree','Layout flow')
    ],
    groups:[
      'Group related steps to give them a shared title. The steps keep their own names.',
      ...examples(...starter,'Group '+from+' with '+to+' as Team.'),
      'Click the group border to edit its title or colour. Ungroup releases the members.'
    ],
    chat:[
      'I can remember details while we draw. Introduce yourself, then check what I remember.',
      ...examples('My name is Mia.','What is my name?'),
      'Names belong to this conversation. A new chat starts fresh. I can get a name or a command wrong, so check the result.'
    ],
    charts:[
      'Give me a label and a number for each bar. The chart sits below the diagram.',
      ...examples('Draw a bar chart: North 12, South 23, East 7.','What is on the board?'),
      'Try Undo to remove the last change. Use SVG to save the entire drawing.'
    ],
    history:[
      'If an edit goes wrong, use Undo, then Redo if you change your mind. You can also ask about the last edit.',
      ...examples('What changed?','What is on the board?'),
      'Save chat keeps the conversation and your feedback. SVG saves the drawing. Download both before starting a new chat.'
    ]
  }
  const parts=(steps[lesson]??steps.intro).map(item=>typeof item==='string'?{body:item}:item)
  return {parts,topics:['graph','walkthrough','editing','arrows','layout','groups','charts','chat','history'].filter(k=>k!==lesson)}
}
