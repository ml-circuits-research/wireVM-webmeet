// Shared by the browser release, review build and candidate loader. Older
// archived controls can still replay the settings recorded when they ran.
export const editorParameters=Object.freeze(['name','arrow','property','size'])
export function editorExecution(parameters=editorParameters){
  return {
    partialResults:true,discussionFocus:true,
    parameterRules:Object.fromEntries(parameters.map(key=>[key,true]))
  }
}
