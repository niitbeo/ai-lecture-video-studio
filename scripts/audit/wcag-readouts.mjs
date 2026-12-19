/** Check computed specimen colors against visible numeric readouts from offline playback.
 * Events contain {scene, aspect, progress, samples:[{fg, bg, readout}]}.
 * Do not round to two decimals before determining the normal-text AA grade.
 */
export function wcagReadoutErrors(events) {
  const luminance = rgb => {
    const match = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(rgb)
    if (!match) throw Error('Expected an opaque sRGB sample')
    const [r,g,b] = match.slice(1).map(c => Number(c)/255)
      .map(c => c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4)
    return 0.2126*r + 0.7152*g + 0.0722*b
  }
  return events.flatMap(({scene, aspect, progress, samples}) => samples.flatMap(({fg,bg,readout}) => {
    if (!readout) return []
    const match = /^(<?)\s*(\d+(?:[.,]\d+)?)\s*[:∶]\s*1$/.exec(readout.trim())
    if (!match) return [{scene,aspect,progress,readout,error:'invalid ratio'}]
    const [low,high] = [luminance(fg),luminance(bg)].sort((a,b)=>a-b)
    const exact = (high+0.05)/(low+0.05)
    const displayed = Number(match[2].replace(',','.'))
    const decimals = match[2].split(/[.,]/)[1]?.length ?? 0
    const crosses = [3,4.5,7].some(limit=>exact<limit && limit===displayed)
    if (displayed===Number(exact.toFixed(decimals)) && crosses===Boolean(match[1])) return []
    return [{scene,aspect,progress,fg,bg,readout,exact,normalAA:exact>=4.5}]
  }))
}

import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const events = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  const count = events.reduce((n, event) => n + event.samples.filter(s => s.readout).length, 0)
  if (!count) throw Error('Không có mẫu kèm số đo để đối chiếu.')
  const errors = wcagReadoutErrors(events)
  console.log(JSON.stringify({count,errors}, null, 2))
  if (errors.length) process.exitCode = 1
}
