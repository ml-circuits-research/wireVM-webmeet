import contract from './questions/contract.mjs'
import {questionsRequest,questionState,questionSubjects} from './questions/provider.mjs'
import {activeMemory} from '../common/state.mjs'
import {get} from '../common/wires.mjs'

// Only active, positive statements about the speaker belong to this view.
// Retractions, facts about someone else and model proposals stay out.
export function profile(session){
  return activeMemory(session).filter(w=>w.type==='dialog.claim'&&get(w,'polarity')==='positive'&&
    ['subject','speaker'].every(k=>get(session.current.get(get(w,k)),'key')==='user'))
    .map(w=>({field:get(w,'field'),value:get(w,'value'),turn:Number(get(w,'turn'))}))
}

export default {
  name:'profiling', label:'Stored facts',
  owns:type=>type.startsWith('tool.frame-')||type.startsWith('tool.identity-')||
    (type.startsWith('tool.dialog-')&&type!=='tool.dialog-reply'),
  // Keep the original stored-facts array for sessions without an interview.
  snapshot:s=>s.interviewView?.questions.length||s.interviewView?.observations.length?{...s.interviewView,facts:profile(s)}:profile(s),
  emptyExamples:['I enjoy building prototypes with friends, but I need quiet time to think.'],
  examples:['My name is Alex.','What is my name?'],
  guidance:'Understand the person asking for help. Remember only facts they supply. Ask a focused clarification when a necessary detail is missing. Respect corrections and distinguish the speaker from other people.',
  extensions:[{
    contract,wrap:questionsRequest,
    configure(lib){lib.questionConstants=contract.constants},
    prepare(runtime,state){
      state=questionState(runtime,state)
      return {state,aliases:questionSubjects(runtime,state)}
    }
  }]
}
