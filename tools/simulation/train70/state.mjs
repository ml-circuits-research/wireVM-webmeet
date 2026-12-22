// A serialized state carries the observed exchanges, previous board, clock and profile.
// Rebuild the immutable SOP world from the session fields. No action prediction here.
export function capture(runtime,session){
  const {interview,interviewView,current,...state}=session
  const catalog=new Set([...runtime.interview.initial].map(w=>w.id))
  return {state,profile:[...interview??[]].filter(w=>!catalog.has(w.id))}
}
export function restoreSession(runtime,{state,profile}){
  const session=structuredClone(state)
  if(profile?.length){
    session.interview=runtime.interview.initial.patch('state',{put:profile})
    session.interviewView=runtime.interview.snapshot(session.interview)
  }
  return session
}
export function consequence(runtime,session){
  const {state,profile}=capture(runtime,session)
  const {scene,focus,pending,back,forward,world,names,associations}=state
  return {scene,focus:focus??'',pending:pending??null,back,forward,profile,
    names:names??[],associations:associations??[],world:world??null}
}
