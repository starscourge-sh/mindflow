// A digest on paper: digest.html. Nobody sees this window: main prints it, once it says it is whole ('digest-pdf').
import '../assets/main.css'
import '../components/haligtree/digest-page.css'
import '../components/haligtree/digest-print.css'
import { useEffect, useState } from 'react'
import { MotionGlobalConfig } from 'motion/react'
import { chartInks, paintNow, Sheet } from '../components/haligtree/digest-page'
import { whyFailed } from '../components/haligtree/ui'
import { haligtree, windowRootSize } from '../lib/haligtree'
import { applyTheme } from '../lib/theme'
import { useWorn } from '../lib/worn'
import flecks from '../assets/print/flecks.webp?inline'
import type { Report } from '../../../main/report-shape'
import { params, start } from '../main'

declare global {
  /** Null once all of it is drawn, or what stopped it. */
  interface Window { digestDrawn: Promise<string | null> }
}
let say: (why: string | null) => void
window.digestDrawn = new Promise((done) => (say = done))
// A part that broke never says it is whole, and the person is left waiting for a file.
setTimeout(() => say('its pages took more than half a minute to draw'), 30_000)

// White paper and dark ink at one size, whatever is worn on the screen; everything there from the start (in-view.ts, motion.ts).
const root = document.documentElement
applyTheme('light', false, false)
root.dataset.print = ''
root.dataset.motion = 'off'
root.style.fontSize = windowRootSize(100)
MotionGlobalConfig.skipAnimations = true
const page = document.createElement('style')
page.textContent = `@page { size: ${params.get('paper') === 'letter' ? 'letter' : 'A4'}; margin: 13mm 0 16mm; }`
document.head.append(page)

/** The ticket's wear as one flat picture (digest-print.css lays it): a PDF draws a mask's first tile and covers the rest of the ticket's words. */
async function wearFlat(): Promise<void> {
  const stock = document.querySelector<HTMLElement>('.dt-stock')
  if (!stock) return
  const tile = Object.assign(new Image(), { src: flecks })
  await tile.decode()
  const { width, height } = stock.getBoundingClientRect()
  const sheet = Object.assign(document.createElement('canvas'), { width: Math.round(width * 2), height: Math.round(height * 2) })
  const pen = sheet.getContext('2d')
  if (!pen) return
  const step = Math.round(sheet.width * 0.46)
  for (let y = 0; y < sheet.height; y += step) for (let x = 0; x < sheet.width; x += step) pen.drawImage(tile, x, y, step, (step * tile.naturalHeight) / tile.naturalWidth)
  pen.globalCompositeOperation = 'source-in'
  pen.fillStyle = getComputedStyle(stock).backgroundColor
  pen.fillRect(0, 0, sheet.width, sheet.height)
  stock.style.setProperty('--wear-flat', `url("${sheet.toDataURL()}")`)
}

function Printed(): React.JSX.Element | null {
  const [report, setReport] = useState<Report | null>(null)
  useEffect(() => void haligtree.report(params.get('id') ?? '').then(setReport, (error) => say(whyFailed(error))), [])
  const worn = useWorn()
  const whole = async (): Promise<void> => {
    await Promise.all([...document.images].map((one) => ((one.loading = 'eager'), one.decode().catch(() => undefined))))
    await document.fonts.ready
    await wearFlat()
    // The land of words has a program to make first; where there is nothing to draw it with, its list stands alone.
    while (document.querySelector('[data-land-stage]:not([data-drawn])')) await new Promise(requestAnimationFrame)
    // The charts draw in the frame after they are there; the one after that has them.
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    say(null)
  }
  if (!report) return null
  return (
    <div className="mf-dg" data-paint={paintNow()} style={chartInks(worn)}>
      <div className="mf-dg-column mf-sections"><Sheet printed r={report} paint={paintNow()} onWhole={() => void whole()} /></div>
    </div>
  )
}

start(<Printed />)
