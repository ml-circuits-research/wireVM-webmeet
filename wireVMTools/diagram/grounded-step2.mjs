// Step 2 tool consumers for prepared inferred-context (owner decision, 29 December 2026).
// Pure helpers reading scope.inferred / ctx.inferred only; never pick a tool or add a call.
import {edit,fresh} from './scene.mjs'
import {fitting} from './sketch.mjs'
import {spanHit,setProvenance} from './grounded-step1.mjs'
import {humanizeRelation} from '../common/working-memory/schema.mjs'
export {groundedReply,lookupInferredKnowledge,lookupInferredFrame,sourcePhrase} from '../common/working-memory/replies.mjs'

const fold=v=>String(v??'').trim().toLowerCase()

export function isNumericAmount(val){
  if(typeof val==='number')return Number.isFinite(val)
  const s=String(val??'').trim()
  if(!s)return false
  const n=Number(s)
  return Number.isFinite(n)&&n>=0&&n<=1e9
}

function findNode(scene,key,speakerInfo=undefined){
  if(!key)return undefined
  const k=String(key).trim()
  const direct=scene.objects.find(o=>o.kind==='node'&&o.id===k)??
    scene.objects.find(o=>o.kind==='node'&&fold(o.label)===fold(k))
  if(direct)return direct
  if(speakerInfo?.speakerId&&Array.isArray(speakerInfo.aliases)&&speakerInfo.aliases.some(a=>fold(a)===fold(k))){
    return scene.objects.find(o=>o.kind==='node'&&o.id===speakerInfo.speakerId)
  }
  return undefined
}

function applyFitLayout(c,scene){
  const fit=scene.layout&&!scene.layout.manual&&
    (scene.layout.axis==='row'||scene.layout.axis==='flow'||scene.layout.axis==='hub'||scene.layout.axis==='ring')
    ?fitting(scene.objects.filter(o=>o.kind==='node'),scene.objects.filter(o=>o.kind==='edge'))
    :undefined
  if(fit){
    const members=scene.layout.order.filter(k=>k!==fit.first)
    ;[scene]=edit(c,scene,'layout',{members:fit.first?[fit.first,...members]:members,axis:fit.axis})
  }
  return scene
}

function recordSketchId(story,id){
  return {...story,sketchIds:[...(story?.sketchIds??[]),id]}
}

function ensureGraphNode(c,scene,story,label,nodeMap,entityId){
  const clean=String(label??'').trim()
  if(!clean)return {scene,story,nodeId:null,added:false}
  const existing=findNode(scene,clean)
  if(existing){
    if(entityId)nodeMap.set(entityId,existing.id)
    nodeMap.set(fold(clean),existing.id)
    return {scene,story,nodeId:existing.id,added:false}
  }
  let created
  ;[scene,created]=edit(c,scene,'node',{name:fresh(scene,clean)})
  story=recordSketchId(story,created)
  if(entityId)nodeMap.set(entityId,created)
  nodeMap.set(fold(clean),created)
  return {scene,story,nodeId:created,added:true}
}

function edgeExists(scene,fromId,toId,edgeLabel){
  const want=fold(edgeLabel)
  return scene.objects.some(o=>o.kind==='edge'&&o.start===fromId&&o.end===toId&&(!want||fold(o.label)===want))
}

export function materializeDiscussion(c,scene,inferred,story,focus){
  const graph=inferred?.graph
  if(!graph||!Array.isArray(graph.entities)||!graph.entities.length)return null
  const edges=Array.isArray(graph.edges)?graph.edges:[]
  // Opus Review #8 §4.4: never draw a lone "user"/"Me" node when nothing was told!
  const nonSpeakerEntities=graph.entities.filter(e=>e?.id!=='party.user'&&fold(e?.label)!=='user')
  if(!nonSpeakerEntities.length&&!edges.length)return null
  const nodeMap=new Map()
  const addedNodes=[]
  const addedEdges=[]
  let nextScene=scene
  let nextStory=story??{}
  let nextFocus=focus??''
  const speakerNode=nextStory?.speaker?nextScene.objects.find(o=>o.id===nextStory.speaker&&o.kind==='node'):null
  const speakerLabel=speakerNode?.label||'Me'
  // Unify party.user with story.speaker ("Me") so we never create a separate "user" node beside "Me".
  const resolveSpeaker=labelOrId=>{
    const isSpeaker=labelOrId==='party.user'||labelOrId==='user'||fold(labelOrId)==='user'||fold(labelOrId)==='me'
    if(!isSpeaker)return null
    if(speakerNode){
      nodeMap.set('party.user',speakerNode.id)
      nodeMap.set('user',speakerNode.id)
      nodeMap.set('me',speakerNode.id)
      return {scene:nextScene,story:nextStory,nodeId:speakerNode.id,added:false}
    }
    const existingMe=findNode(nextScene,speakerLabel)
    if(existingMe){
      nodeMap.set('party.user',existingMe.id)
      nodeMap.set('user',existingMe.id)
      nodeMap.set('me',existingMe.id)
      nextStory={...nextStory,speaker:existingMe.id}
      return {scene:nextScene,story:nextStory,nodeId:existingMe.id,added:false}
    }
    const created=ensureGraphNode(c,nextScene,nextStory,speakerLabel,nodeMap,'party.user')
    nodeMap.set('user',created.nodeId)
    nodeMap.set('me',created.nodeId)
    created.story={...created.story,speaker:created.nodeId}
    return created
  }
  for(const entity of graph.entities){
    const rawLabel=entity?.label||entity?.name||''
    const sp=entity?.id==='party.user'||fold(rawLabel)==='user'?resolveSpeaker(entity?.id||rawLabel):null
    const res=sp??ensureGraphNode(c,nextScene,nextStory,rawLabel,nodeMap,entity?.id)
    nextScene=res.scene
    nextStory=res.story
    if(res.nodeId){
      nextFocus=res.nodeId
      if(res.added)addedNodes.push(sp?speakerLabel:rawLabel)
    }
  }
  for(const edge of edges){
    let fromId=nodeMap.get(edge?.from)??nodeMap.get(fold(edge?.from))
    if(!fromId){
      const sp=resolveSpeaker(edge?.from)
      if(sp){
        nextScene=sp.scene;nextStory=sp.story;fromId=sp.nodeId
        if(sp.added)addedNodes.push(speakerLabel)
      }else{
        const match=findNode(nextScene,edge?.from)
        if(match)fromId=match.id
        else if(typeof edge?.from==='string'&&edge.from.trim()){
          const res=ensureGraphNode(c,nextScene,nextStory,edge.from,nodeMap)
          nextScene=res.scene;nextStory=res.story;fromId=res.nodeId
          if(res.added)addedNodes.push(edge.from.trim())
        }
      }
    }
    let toId=nodeMap.get(edge?.to)??nodeMap.get(fold(edge?.to))
    if(!toId){
      const sp=resolveSpeaker(edge?.to)
      if(sp){
        nextScene=sp.scene;nextStory=sp.story;toId=sp.nodeId
        if(sp.added)addedNodes.push(speakerLabel)
      }else{
        const match=findNode(nextScene,edge?.to)
        if(match)toId=match.id
        else if(typeof edge?.to==='string'&&edge.to.trim()){
          const res=ensureGraphNode(c,nextScene,nextStory,edge.to,nodeMap)
          nextScene=res.scene;nextStory=res.story;toId=res.nodeId
          if(res.added)addedNodes.push(edge.to.trim())
        }
      }
    }
    if(!fromId||!toId||fromId===toId)continue
    // Render edge labels in human words (e.g. "works in", "is a", instead of "works_in", "is_a").
    const edgeLabel=humanizeRelation(String(edge?.label??'').trim())
    if(edgeExists(nextScene,fromId,toId,edgeLabel))continue
    const taken=edgeLabel&&nextScene.objects.some(o=>o.kind!=='edge'&&fold(o.label)===fold(edgeLabel))
    const finalLabel=edgeLabel?(taken?fresh(nextScene,edgeLabel):edgeLabel):''
    ;[nextScene]=edit(c,nextScene,'arrow',{from:fromId,to:toId,label:finalLabel})
    const fromNode=nextScene.objects.find(o=>o.id===fromId)
    const toNode=nextScene.objects.find(o=>o.id===toId)
    addedEdges.push((finalLabel?'“'+finalLabel+'” ':'')+'from “'+fromNode.label+'” to “'+toNode.label+'”')
    nextFocus=fromId
  }
  if(!addedNodes.length&&!addedEdges.length)return null
  nextScene=applyFitLayout(c,nextScene)
  const parts=[]
  if(addedNodes.length)parts.push('nodes '+addedNodes.map(n=>'“'+n+'”').join(', '))
  if(addedEdges.length)parts.push((addedEdges.length===1?'arrow ':'arrows ')+addedEdges.join('; '))
  return {
    scene:nextScene,
    focus:nextFocus,
    story:nextStory,
    addedNodes,
    addedEdges,
    said:'Drew '+parts.join(' and ')+' from what we have talked about.'
  }
}

export function enrichSketch(c,scene,inferred,subject,story,focus){
  if(!inferred)return null
  let nextScene=scene
  let nextStory=story??{}
  let nextFocus=focus??''
  const lines=[]
  let added=0

  // 1) Chronological / ordered set (e.g. timeline of when Newton, Darwin and Einstein were born).
  const hit=spanHit(inferred,subject)
  const setFromSpan=hit?.set?.items?.length?hit.set:null
  const sets=Array.isArray(inferred.sets)?inferred.sets:[]
  const orderedSet=setFromSpan??sets.find(s=>Array.isArray(s?.items)&&s.items.length>0&&Array.isArray(s?.measures)&&s.measures.length===s.items.length)??null
  if(orderedSet&&Array.isArray(orderedSet.items)&&orderedSet.items.length){
    const hasMeasures=Array.isArray(orderedSet.measures)&&orderedSet.measures.length===orderedSet.items.length
    const nodeMap=new Map()
    const chainIds=[]
    for(let i=0;i<orderedSet.items.length;i++){
      const rawItem=String(orderedSet.items[i]??'').trim()
      if(!rawItem)continue
      const measure=hasMeasures?orderedSet.measures[i]:undefined
      const unit=orderedSet.unit&&orderedSet.unit!=='year'?' '+orderedSet.unit:''
      const label=measure!==undefined&&!rawItem.includes(String(measure))
        ?rawItem+' ('+measure+unit+')'
        :rawItem
      const res=ensureGraphNode(c,nextScene,nextStory,label,nodeMap)
      nextScene=res.scene;nextStory=res.story
      if(res.nodeId){
        chainIds.push(res.nodeId)
        nextFocus=res.nodeId
        if(res.added)added++
      }
    }
    for(let i=0;i<chainIds.length-1;i++){
      const fromId=chainIds[i],toId=chainIds[i+1]
      if(fromId===toId||edgeExists(nextScene,fromId,toId,'then'))continue
      ;[nextScene]=edit(c,nextScene,'arrow',{from:fromId,to:toId,label:'then'})
      const fromNode=nextScene.objects.find(o=>o.id===fromId)
      const toNode=nextScene.objects.find(o=>o.id===toId)
      lines.push('an arrow “then” from “'+fromNode.label+'” to “'+toNode.label+'”')
      added++
    }
    if(added>0){
      if(nextScene.layout&&!nextScene.layout.manual&&chainIds.length>=2){
        ;[nextScene]=edit(c,nextScene,'layout',{members:chainIds,axis:'row'})
      }
      const prov=setProvenance(orderedSet)
      return {scene:nextScene,focus:nextFocus,story:nextStory,lines,added,provenance:prov}
    }
  }

  // 2) Facts / graph for the requested subject.
  const subjectInfo=typeof inferred.forSubject==='function'&&subject?inferred.forSubject(subject):null
  const subjFacts=Array.isArray(subjectInfo?.facts)?subjectInfo.facts:[]
  if(subjFacts.length){
    const nodeMap=new Map()
    for(const f of subjFacts){
      const subjLabel=String(f?.subject||subject||'').trim()
      const valLabel=String(f?.value??'').trim()
      const relLabel=String(f?.relation??'').trim()
      if(!subjLabel||!valLabel||f?.polarity==='neg')continue
      const a=ensureGraphNode(c,nextScene,nextStory,subjLabel,nodeMap,f?.subjectId)
      nextScene=a.scene;nextStory=a.story
      if(a.added)added++
      const b=ensureGraphNode(c,nextScene,nextStory,valLabel,nodeMap)
      nextScene=b.scene;nextStory=b.story
      if(b.added)added++
      if(!a.nodeId||!b.nodeId||a.nodeId===b.nodeId||edgeExists(nextScene,a.nodeId,b.nodeId,relLabel))continue
      const taken=relLabel&&nextScene.objects.some(o=>o.kind!=='edge'&&fold(o.label)===fold(relLabel))
      const finalLabel=relLabel?(taken?fresh(nextScene,relLabel):relLabel):''
      ;[nextScene]=edit(c,nextScene,'arrow',{from:a.nodeId,to:b.nodeId,label:finalLabel})
      lines.push('an arrow “'+finalLabel+'” from “'+subjLabel+'” to “'+valLabel+'”')
      nextFocus=a.nodeId
      added++
    }
    if(added>0){
      nextScene=applyFitLayout(c,nextScene)
      return {scene:nextScene,focus:nextFocus,story:nextStory,lines,added,provenance:''}
    }
  }

  // 3) Fallback to prepared graph if present.
  const discussion=materializeDiscussion(c,nextScene,inferred,nextStory,nextFocus)
  if(discussion){
    return {
      scene:discussion.scene,
      focus:discussion.focus,
      story:discussion.story,
      lines:discussion.addedEdges,
      added:discussion.addedNodes.length+discussion.addedEdges.length,
      provenance:''
    }
  }
  return null
}

export function groundedBars(inferred,a){
  if(!inferred)return null
  const labelHint=typeof a?.label==='string'?a.label.trim():''
  const hit=labelHint?spanHit(inferred,labelHint):null
  let chosen=hit?.set&&Array.isArray(hit.set.items)&&Array.isArray(hit.set.measures)&&hit.set.items.length===hit.set.measures.length?hit.set:null
  if(!chosen&&Array.isArray(inferred.sets)){
    const numeric=inferred.sets.filter(s=>Array.isArray(s?.items)&&Array.isArray(s?.measures)&&s.items.length>0&&s.items.length===s.measures.length)
    if(numeric.length===1)chosen=numeric[0]
  }
  if(chosen){
    const entries=[]
    for(let i=0;i<chosen.items.length;i++){
      const label=String(chosen.items[i]??'').trim()
      const amount=Number(chosen.measures[i])
      if(!label||!Number.isFinite(amount)||amount<0||amount>1e9)continue
      entries.push({label,amount})
    }
    if(entries.length){
      return {
        entries,
        unit:chosen.unit||'',
        axis:chosen.axis||'',
        provenance:setProvenance(chosen),
        set:chosen
      }
    }
  }
  // Also accept numeric facts in workingMemory when amount is omitted (Astra #10 §4).
  const numFacts=(Array.isArray(inferred.facts)?inferred.facts:[]).filter(f=>
    f&&f.polarity!=='neg'&&Number.isFinite(f.numValue)&&f.numValue>=0&&f.numValue<=1e9
  )
  if(!numFacts.length)return null
  const hintLow=fold(labelHint)
  const matchedFacts=hintLow
    ?numFacts.filter(f=>fold(f.subject)===hintLow||fold(f.relation)===hintLow||hintLow.includes(fold(f.subject)))
    :[]
  const picked=matchedFacts.length?matchedFacts:(()=>{
    const rels=[...new Set(numFacts.map(f=>fold(f.relation)).filter(Boolean))]
    return rels.length===1?numFacts:[]
  })()
  if(!picked.length)return null
  const entries=[]
  const seenLabels=new Set()
  for(const f of picked){
    const label=String(f.subject??'').trim()
    if(!label||seenLabels.has(fold(label)))continue
    seenLabels.add(fold(label))
    entries.push({label,amount:Number(f.numValue)})
  }
  if(!entries.length)return null
  const first=picked[0]
  return {
    entries,
    unit:first.unit||'',
    axis:first.relation||'',
    provenance:first.source?'from '+first.source:'',
    set:null
  }
}

export function formatBarReply(plan){
  const list=plan.entries.map(e=>e.label+' ('+e.amount+(plan.unit?' '+plan.unit:'')+')').join(', ')
  return 'Bars for '+list+(plan.provenance?' ('+plan.provenance+').':'.')
}

export function groundedArrows(c,scene,inferred,a){
  if(!inferred)return null
  const fromHint=typeof a?.from==='string'?a.from.trim():''
  const toHint=typeof a?.to==='string'?a.to.trim():''
  const fromHit=fromHint?spanHit(inferred,fromHint):null
  const toHit=toHint?spanHit(inferred,toHint):null
  let chosen=fromHit?.set?.pairs?.length?fromHit.set:toHit?.set?.pairs?.length?toHit.set:null
  if(!chosen&&Array.isArray(inferred.sets)){
    const explicitBoth=Boolean(fromHint&&toHint&&findNode(scene,fromHint)&&findNode(scene,toHint))
    if(!explicitBoth){
      const relSets=inferred.sets.filter(s=>Array.isArray(s?.pairs)&&s.pairs.length>0)
      if(relSets.length===1)chosen=relSets[0]
    }
  }
  if(!chosen)return null
  let nextScene=scene
  let nextFocus=''
  const added=[]
  for(const pair of chosen.pairs){
    const fromNode=findNode(nextScene,pair?.from)
    const toNode=findNode(nextScene,pair?.to)
    if(!fromNode||!toNode||fromNode.id===toNode.id)continue
    const label=String(pair?.label??'').trim()
    if(edgeExists(nextScene,fromNode.id,toNode.id,label))continue
    ;[nextScene]=edit(c,nextScene,'arrow',{from:fromNode.id,to:toNode.id,label})
    added.push((label?'“'+label+'” ':'')+fromNode.label+' → '+toNode.label)
    nextFocus=fromNode.id
  }
  if(!added.length)return null
  const prov=setProvenance(chosen)
  return {
    scene:nextScene,
    focus:nextFocus,
    added,
    said:(added.length===1?'Arrow ':'Arrows ')+added.join(', ')+(prov?' ('+prov+').':'.')
  }
}

// Shared reply/lookup helpers live in wireVMTools/common/working-memory/replies.mjs (re-exported above).
