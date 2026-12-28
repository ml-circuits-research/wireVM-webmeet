// Offline helper for mapping assistant turn.before utterances to structured smallTalk state
// (used only by pack-talk.mjs and measure-talk.mjs; never imported in browser runtime).
import talkBook from '../../../wireVMTools/misc/talk-book.mjs'

const lower=x=>String(x??'').trim().toLowerCase()
const SYNTHETIC_BEFORE_FIELDS=new Map([
  ['by the way, what should i call you?','name'],
  ['what do you do, if you do not mind my asking?','work']
])
let askWordingFields=null
function getAskWordingFields(){
  if(askWordingFields)return askWordingFields
  const map=new Map(SYNTHETIC_BEFORE_FIELDS)
  const askIdx=talkBook.moves?.indexOf('ask')??-1
  const addTable=table=>{
    if(!table?.wording||!table.move||!table.field)return
    for(let i=0;i<table.wording.length;i++){
      if(table.move[i]!==askIdx)continue
      const f=talkBook.fields[table.field[i]]
      const w=lower(table.wording[i])
      if(f&&w)map.set(w,f)
    }
  }
  addTable(talkBook.movePieces)
  addTable(talkBook.templates)
  askWordingFields=map
  return map
}

export function inferBeforeQuestion(beforeText,fallbackField=null){
  const text=String(beforeText??'').trim()
  if(!text)return {hasQuestion:false,askedField:fallbackField??null}
  const low=lower(text)
  const matched=getAskWordingFields().get(low)
  if(matched)return {hasQuestion:true,askedField:matched}
  for(const [piece,field] of getAskWordingFields()){
    if(piece.length>=12&&low.endsWith(piece))return {hasQuestion:true,askedField:field}
  }
  const hasQuestion=text.includes('?')
  return {hasQuestion,askedField:hasQuestion?(fallbackField??null):null}
}

export function applyTurnBefore(session,turn){
  if(typeof turn?.before!=='string'||!turn.before.trim())return session
  const {hasQuestion,askedField}=inferBeforeQuestion(turn.before,null)
  const prev=session?.talk??{}
  return {
    ...session,
    talk:{
      ...prev,
      lastQuestion:turn.before.trim(),
      askedQuestion:hasQuestion,
      lastField:askedField,
      askedTurn:hasQuestion?(session?.index??0):null
    }
  }
}
