// The learned splitter: boundary92 as released, or the weights named in CUTTER.
import {readFileSync} from 'node:fs'
import {boundaryModel} from '../boundary92/scorer.mjs'
import released from '../boundary92/project.mjs'
export const project=process.env.CUTTER?boundaryModel(JSON.parse(readFileSync(process.env.CUTTER))).project:released
