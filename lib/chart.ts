import { threadInk, type Pattern } from '@/lib/pattern'

type ChartOptions = {
  left: number
  top: number
  cell: number
  grid: boolean
  symbols: boolean
  active: number | null
  stitched: boolean
}

export function drawChart(context: CanvasRenderingContext2D, pattern: Pattern, options: ChartOptions) {
  const { left, top, cell, grid, symbols, active, stitched } = options
  const width = pattern.width * cell
  const height = pattern.height * cell
  const inks = pattern.threads.map((thread) => threadInk(thread.rgb))
  context.save()
  context.fillStyle = '#fbf7f1'
  context.fillRect(left, top, width, height)
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `600 ${Math.max(1, cell * 0.68)}px Arial, sans-serif`

  for (let i = 0; i < pattern.cells.length; i++) {
    const index = pattern.cells[i]
    if (index < 0) continue
    const thread = pattern.threads[index]
    const x = left + (i % pattern.width) * cell
    const y = top + Math.floor(i / pattern.width) * cell
    const opacity = active === null || index === active ? 1 : 0.19
    context.globalAlpha = opacity
    context.fillStyle = thread.hex
    context.fillRect(x, y, cell + 0.2, cell + 0.2)

    if (symbols) {
      context.fillStyle = inks[index]
      context.fillText(thread.symbol, x + cell / 2, y + cell / 2)
    } else if (stitched && cell >= 3) {
      const inset = cell * 0.20
      const end = cell - inset
      context.lineWidth = Math.max(0.65, cell * 0.115)
      context.lineCap = 'round'
      context.strokeStyle = inks[index]
      context.globalAlpha = opacity * 0.30
      context.beginPath()
      context.moveTo(x + inset, y + inset)
      context.lineTo(x + end, y + end)
      context.moveTo(x + inset, y + end)
      context.lineTo(x + end, y + inset)
      context.stroke()
      context.lineCap = 'butt'
    }
  }

  context.globalAlpha = 1
  if (grid) {
    context.strokeStyle = '#3e2b3d24'
    context.lineWidth = 0.65
    context.beginPath()
    for (let column = 0; column <= pattern.width; column++) {
      const x = left + column * cell
      context.moveTo(x, top)
      context.lineTo(x, top + height)
    }
    for (let row = 0; row <= pattern.height; row++) {
      const y = top + row * cell
      context.moveTo(left, y)
      context.lineTo(left + width, y)
    }
    context.stroke()
    context.strokeStyle = '#3e2b3d57'
    context.lineWidth = 0.9
    context.beginPath()
    for (let column = 10; column < pattern.width; column += 10) {
      const x = left + column * cell
      context.moveTo(x, top)
      context.lineTo(x, top + height)
    }
    for (let row = 10; row < pattern.height; row += 10) {
      const y = top + row * cell
      context.moveTo(left, y)
      context.lineTo(left + width, y)
    }
    context.stroke()
    context.strokeRect(left, top, width, height)

    context.fillStyle = '#715f67'
    context.font = '10px ui-monospace, monospace'
    for (let column = 10; column <= pattern.width; column += 10) {
      context.fillText(String(column), left + (column - 0.5) * cell, top - 10)
    }
    for (let row = 10; row <= pattern.height; row += 10) {
      context.fillText(String(row), left - 13, top + (row - 0.5) * cell)
    }
  }
  context.restore()
}

export function saveChart(pattern: Pattern, fileName: string) {
  const cell = 18
  const chartWidth = pattern.width * cell
  const chartHeight = pattern.height * cell
  const sheetWidth = Math.max(680, chartWidth + 100)
  const legendColumns = Math.min(4, Math.floor((sheetWidth - 70) / 240))
  const legendTop = chartHeight + 158
  const canvas = document.createElement('canvas')
  canvas.width = sheetWidth
  canvas.height = legendTop + Math.ceil(pattern.threads.length / legendColumns) * 34 + 36
  const context = canvas.getContext('2d')!
  const title = fileName.replace(/\.[^.]+$/, '') || 'Cross-stitch pattern'

  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#392a39'
  context.font = 'bold 28px Georgia, serif'
  context.fillText(title, 36, 47, sheetWidth - 72)
  context.font = '15px Arial, sans-serif'
  context.fillText(`${pattern.width} × ${pattern.height} stitches  ·  ${pattern.threads.length} colors`, 36, 72)

  drawChart(context, pattern, {
    left: (sheetWidth - chartWidth) / 2,
    top: 100,
    cell,
    grid: true,
    symbols: true,
    active: null,
    stitched: false,
  })

  context.font = 'bold 17px Arial, sans-serif'
  context.fillText('Thread palette', 36, legendTop - 12)
  const columnWidth = (sheetWidth - 72) / legendColumns

  pattern.threads.forEach((thread, index) => {
    const x = 36 + (index % legendColumns) * columnWidth
    const y = legendTop + Math.floor(index / legendColumns) * 34
    context.fillStyle = thread.hex
    context.fillRect(x, y, 24, 24)
    context.fillStyle = threadInk(thread.rgb)
    context.font = 'bold 15px Arial, sans-serif'
    context.textAlign = 'center'
    context.fillText(thread.symbol, x + 12, y + 17)
    context.textAlign = 'left'
    context.fillStyle = '#392a39'
    context.font = '13px Arial, sans-serif'
    context.fillText(`${thread.name}  ${thread.hex.toUpperCase()}  ·  ${thread.count}`, x + 33, y + 16, columnWidth - 44)
  })
  return new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('The pattern could not be exported.'))
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${title}-cross-stitch.png`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      resolve()
    }, 'image/png')
  })
}
