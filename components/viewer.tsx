'use client'

import { Maximize, Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { drawChart } from '@/lib/chart'
import type { Pattern } from '@/lib/pattern'

type Point = { x: number; y: number }
type Size = { width: number; height: number }
type ViewerProps = {
  image?: HTMLImageElement
  pattern: Pattern | null
  mode: 'pattern' | 'original'
  grid: boolean
  symbols: boolean
  active: number | null
  emptyText: string
}

const center = { x: 0, y: 0 }

export function Viewer({ image, pattern, mode, grid, symbols, active, emptyText }: ViewerProps) {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; origin: Point; pan: Point } | null>(null)
  const [bounds, setBounds] = useState<Size>({ width: 0, height: 0 })
  const [pan, setPan] = useState<Point>(center)
  const [zoom, setZoom] = useState(100)
  const [dragging, setDragging] = useState(false)
  const original = mode === 'original'
  const columns = original ? image?.naturalWidth : pattern?.width
  const rows = original ? image?.naturalHeight : pattern?.height
  const hasImage = Boolean(columns && rows)
  const hasChart = Boolean(pattern?.threads.length)
  const hasPreview = hasImage && (original || hasChart)

  const mobile = bounds.width < 560
  const chartScale = columns && rows && bounds.width && bounds.height
    ? Math.min(
      (bounds.width - (mobile ? 46 : 94)) / columns,
      (bounds.height - (mobile ? 52 : 76)) / rows,
      original ? Infinity : 20,
    ) * zoom / 100
    : 0
  const previewWidth = (columns ?? 0) * chartScale
  const previewHeight = (rows ?? 0) * chartScale
  const left = (bounds.width - previewWidth) / 2 + pan.x
  const top = (bounds.height - previewHeight) / 2 + pan.y

  useEffect(() => {
    const element = stage.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setBounds({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context || !bounds.width || !bounds.height) return

    const density = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.round(bounds.width * density)
    const height = Math.round(bounds.height * density)
    if (element.width !== width) element.width = width
    if (element.height !== height) element.height = height
    context.setTransform(density, 0, 0, density, 0, 0)
    context.clearRect(0, 0, bounds.width, bounds.height)

    if (!hasPreview) return
    context.save()
    context.shadowBlur = 20
    context.shadowOffsetY = 6
    context.shadowColor = '#432f2f23'
    context.fillStyle = '#fbf7f1'
    context.fillRect(left, top, previewWidth, previewHeight)
    context.restore()

    if (original && image) {
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, left, top, previewWidth, previewHeight)
    } else if (pattern) {
      drawChart(context, pattern, { left, top, cell: chartScale, grid, symbols, active, stitched: true })
    }
  }, [active, bounds, chartScale, grid, hasPreview, image, left, original, pattern, previewHeight, previewWidth, symbols, top])

  function fit() {
    setPan(center)
    setZoom(100)
  }

  function changeZoom(increment: number) {
    const next = Math.max(50, Math.min(300, zoom + increment))
    setZoom(next)
    move({ x: pan.x * next / zoom, y: pan.y * next / zoom }, next / zoom)
  }

  function move(point: Point, scale = 1) {
    const maxX = Math.max(0, (bounds.width + previewWidth * scale) / 2 - 36)
    const maxY = Math.max(0, (bounds.height + previewHeight * scale) / 2 - 36)
    setPan({
      x: Math.max(-maxX, Math.min(maxX, point.x)),
      y: Math.max(-maxY, Math.min(maxY, point.y)),
    })
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!hasPreview || !event.isPrimary || event.button !== 0) return
    drag.current = { id: event.pointerId, origin: { x: event.clientX, y: event.clientY }, pan }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const pointer = drag.current
    if (!pointer || pointer.id !== event.pointerId) return
    move({
      x: pointer.pan.x + event.clientX - pointer.origin.x,
      y: pointer.pan.y + event.clientY - pointer.origin.y,
    })
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    setDragging(false)
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (!hasPreview) return
    const translations: Record<string, Point> = {
      ArrowLeft: { x: -30, y: 0 },
      ArrowRight: { x: 30, y: 0 },
      ArrowUp: { x: 0, y: -30 },
      ArrowDown: { x: 0, y: 30 },
    }
    const offset = translations[event.key]
    if (offset) move({ x: pan.x + offset.x, y: pan.y + offset.y })
    else if (event.key === '+' || event.key === '=') changeZoom(25)
    else if (event.key === '-') changeZoom(-25)
    else if (event.key === '0') fit()
    else return
    event.preventDefault()
  }

  const description = hasPreview
    ? original
      ? `Original image, ${columns} by ${rows} pixels`
      : `Cross-stitch pattern, ${columns} by ${rows} stitches, ${pattern?.threads.length} thread colors`
    : ''

  return (
    <>
      <div
        className="chart-stage"
        ref={stage}
        tabIndex={hasPreview ? 0 : undefined}
        aria-label={hasPreview ? 'Preview. Use arrow keys to pan, plus or minus to zoom, and zero to fit.' : undefined}
        data-preview={hasPreview}
        data-dragging={dragging}
        onKeyDown={handleKeys}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
      >
        <canvas ref={canvas} aria-hidden={!hasPreview} role="img" aria-label={description} />
        {!hasPreview && (
          <div className="chart-placeholder">
            {pattern && !hasChart && !original ? 'This image has no visible stitches.' : emptyText}
          </div>
        )}
      </div>
      <div className="view-footer">
        <div className="zoom-controls" aria-label="Zoom controls" role="group">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={!hasPreview || zoom <= 50} onClick={() => changeZoom(-25)}>
                <Minus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out</TooltipContent>
          </Tooltip>
          <output aria-label="Zoom level">{zoom}%</output>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Zoom in" disabled={!hasPreview || zoom >= 300} onClick={() => changeZoom(25)}>
                <Plus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>
          <span className="zoom-divider" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Fit to view" disabled={!hasPreview} onClick={fit}>
                <Maximize />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fit to view</TooltipContent>
          </Tooltip>
        </div>
        {hasImage && <span className="chart-dimensions">{columns} × {rows} {original ? 'pixels' : 'stitches'}</span>}
      </div>
    </>
  )
}
