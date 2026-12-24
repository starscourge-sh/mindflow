/**
 * The words people use for how they feel, as plain words to look for (no model, nothing inferred): the ones that lift
 * and the ones that weigh, so the digest can say which way your journal leaned, with the line each came from.
 */
export const LIFTS = ['glad', 'grateful', 'thankful', 'happy', 'calm', 'proud', 'excited', 'hopeful', 'rested', 'content', 'joy', 'relieved', 'loved', 'peaceful', 'good']
export const WEIGHS = ['tired', 'anxious', 'worried', 'stressed', 'sad', 'angry', 'lonely', 'frustrated', 'overwhelmed', 'afraid', 'bored', 'exhausted', 'restless', 'low']

const TURNS = /^(not|never|no|without|hardly)$|n['’]t$/
/** A feeling word is taken back by a “not”, a “wasn’t” and the like up to this many words before it. */
const REACH = 3

/** The feeling words a text really says, each with its sentence, once a sentence: “not happy” and “wasn’t very happy” do not say happy. */
export const feltIn = (text: string): { word: string; sentence: string; lifts: boolean }[] =>
  text.split(/(?<=[.!?])\s+|\n+/).flatMap((sentence) => {
    const words = sentence.toLowerCase().match(/\p{L}+(?:['’]\p{L}+)*/gu) ?? []
    const said = words.filter((word, at) => (LIFTS.includes(word) || WEIGHS.includes(word)) && !words.slice(Math.max(0, at - REACH), at).some((one) => TURNS.test(one)))
    return [...new Set(said)].map((word) => ({ word, sentence: sentence.trim(), lifts: LIFTS.includes(word) }))
  })
