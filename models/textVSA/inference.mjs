import {localStrategy} from '../common/network.mjs'
import {sequence} from '../wireVSS/inference.mjs'
import {calls} from './calls.mjs'
import {words} from './words.mjs'

// Reads the words of the message in place of its syntax, with the layers of wireVSS, and writes the call as one vector that is cleaned by likeness.
export const createStrategy=localStrategy('textVSA',sequence,calls,words)
