// Offline errata for mixed72 writer instructions accidentally echoed into the data.
// Source messages are preserved. Never import this file into the policy or any tool.
const announcements=[
  'I’m drawing first','I’m sketching first','I’m replying first','Draw first','I answered first',
  'I’ll draw first','I’ll sketch first','Drawing first','I’ve drawn first','Please answer first',
  'My reply first','I replied first','I’d answer first','Replying first','Let me fix the board first',
  'I’m sketching the diagram first','I’m drawing the plan first','I’m drawing the small setup first'
]
export function repair(message){
  for(const prefix of announcements){
    if(!message.startsWith(prefix))continue
    const tail=message.slice(prefix.length)
    const rest=tail.replace(/^[.,;:—!]\s+/u,'')
    if(rest&&rest!==tail)return rest
  }
  return message
}
