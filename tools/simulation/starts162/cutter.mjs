// The learned splitter of a version of execution, and the one of the page of 23 December 2026, boundary92, to compare
// with (evaluate.mjs, regress.mjs).
import {execution} from '../execution.mjs'
export {default as released} from '../boundary92/project.mjs'
// WEBMEET_WHOLE=20, a trial: a message of at most so many words is not divided, as messageReading does for syntacticChunker.
const whole=+(process.env.WEBMEET_WHOLE??0),count=reading=>reading.reduce((n,rows)=>n+(rows.sourceOrder?.length??0),0)
export const projector=version=>{
  const {project}=execution(version)
  return whole?reading=>count(reading)<=whole?{parts:[reading],original:[]}:project(reading):project
}
