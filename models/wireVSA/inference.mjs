import {localStrategy} from '../common/network.mjs'
import {sequence} from '../wireVSS/inference.mjs'
import {calls} from './calls.mjs'

// Reads the wires as wireVSS does, and writes the call as a vector that is cleaned by likeness under the schema of its tool.
export const createStrategy=localStrategy('wireVSA',sequence,calls)
