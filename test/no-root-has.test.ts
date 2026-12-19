// Run with: node --test test/no-root-has.test.ts
// No style rule asks :has() of the window's root (html, :root, body), nor a bare :has(...) at the head of a selector,
// which the root answers too. Chromium then marks the root as hanging on what is inside it, and every change anywhere in the
// window, a spoken notice's words or a menu's line, restyles every element of it: picking a row up toward the Bin held
// the window twice, 25 and 22 ms, restyling all 2,284 elements (keep-walk's trace, 19 Dec), and earlier the 18 and 20
// Nov freezes stopped in the first look after a menu opened. Name the state on the root from the code that knows it
// (lib/menu-showing.ts markFloats, windows/box.tsx markBox, map-panel.tsx data-map-open), or ask :has() of a named box.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const files = (dir: string, kind: RegExp): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path, kind) : kind.test(name) ? [path] : []
})

/** A selector cut at its combinators (space, >, +, ~) outside brackets: its compounds, left to right. */
const compounds = (selector: string): string[] => {
  const out: string[] = []
  let depth = 0
  let part = ''
  for (const char of selector.trim()) {
    if (char === '(' || char === '[') depth++
    if (char === ')' || char === ']') depth--
    if (depth === 0 && /[\s>+~]/.test(char)) {
      if (part) out.push(part)
      part = ''
      continue
    }
    part += char
  }
  if (part) out.push(part)
  return out
}

/** A selector list cut at its commas outside brackets. */
const selectors = (list: string): string[] => {
  const out: string[] = []
  let depth = 0
  let part = ''
  for (const char of list) {
    if (char === '(' || char === '[') depth++
    if (char === ')' || char === ']') depth--
    if (depth === 0 && char === ',') (out.push(part), (part = ''))
    else part += char
  }
  return [...out, part]
}

/** Whether a compound asks :has() of the root: before its :has( stands only the root's name with attributes or :not()s, or, at a selector's head, nothing. */
export const rootHas = (compound: string, first = true): boolean => {
  const at = compound.indexOf(':has(')
  if (at < 0) return false
  const before = compound.slice(0, at)
  return /^(html|body|:root)(\[[^\]]*\]|:not\([^()]*\))*$/.test(before) || (first && before === '')
}

test('the rule itself: the root and a bare head are caught, named boxes pass', () => {
  for (const one of ['html:has(.a)', ':root:has(aside[x])', 'body:has(.mf-floating)', 'html[data-overhang]:not([data-hint-menu]):has([role=menu])', ':has(> .tiptap)']) assert.equal(rootHas(one), true, one)
  for (const one of ['.haligtree-editor-content:has(> .tiptap)', '[data-row]:has(:focus-visible)', ':is(span, div):has(+ [x])', 'html[data-pop-up]']) assert.equal(rootHas(one), false, one)
  assert.equal(rootHas(':has(> .tiptap)', false), false, 'a bare :has() under a named box')
})

test('no style rule asks :has() of the window\'s root', () => {
  const found: string[] = []
  for (const file of files('src/renderer/src', /\.(css|scss)$/)) {
    const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
    for (const rule of text.matchAll(/([^{}]+)\{/g)) {
      const list = rule[1].trim()
      if (list.startsWith('@')) continue
      for (const selector of selectors(list)) if (compounds(selector).some((one, at) => rootHas(one, at === 0))) found.push(`${file}: ${selector.trim().replace(/\s+/g, ' ').slice(0, 140)}`)
    }
  }
  // Tailwind's own spelling of the same, in a class: [html:has(...)_&], [:root:has(...)_&], [body:has(...)_&].
  for (const file of files('src/renderer/src', /\.tsx?$/)) {
    readFileSync(file, 'utf8').split('\n').forEach((line, at) => {
      if (/\[(html|:root|body)(\[[^\]]*\])*:has\(/.test(line)) found.push(`${file}:${at + 1}`)
    })
  }
  assert.deepEqual(found, [], `name the state on the root from the code that knows it, or ask :has() of a named box: ${found.join(' | ')}`)
})
