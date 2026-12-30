'use client'

import { AlertCircle, ArrowDownToLine, Grid2X2, Image as ImageIcon, LockKeyhole, Palette, RotateCcw, SlidersHorizontal, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Viewer } from '@/components/viewer'
import { saveChart } from '@/lib/chart'
import { makePattern, threadInk } from '@/lib/pattern'

type Source = { image: HTMLImageElement; name: string; id: number }

const sampleImage = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/alpine-sunset.png`
const sampleName = 'Alpine sunset.png'
const defaultSize = 64
const defaultColors = 8

async function loadImage(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('Image is empty')
  return image
}

export function StitchStudio() {
  const input = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  const dragDepth = useRef(0)
  const [source, setSource] = useState<Source>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [size, setSize] = useState(defaultSize)
  const [colors, setColors] = useState(defaultColors)
  const [grid, setGrid] = useState(true)
  const [symbols, setSymbols] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [mode, setMode] = useState<'pattern' | 'original'>('pattern')
  const pattern = useMemo(() => {
    if (!source) return null
    try {
      return makePattern(source.image, size, colors)
    } catch {
      return null
    }
  }, [source, size, colors])
  const previewError = error || (source && !pattern ? 'This image could not be converted. Try a PNG, JPG, or WebP image.' : '')

  useEffect(() => {
    let mounted = true
    loadImage(sampleImage).then((image) => {
      if (mounted && request.current === 0) {
        setSource((current) => current ?? { image, name: sampleName, id: 0 })
      }
    }).catch(() => {
      if (mounted && request.current === 0) setError('The sample image could not load. Upload an image to get started.')
    })
    return () => { mounted = false }
  }, [])

  async function openFile(file: File) {
    setError('')
    const id = ++request.current
    setLoading(true)
    const url = URL.createObjectURL(file)

    try {
      const image = await loadImage(url)
      if (request.current !== id) return
      setSource({ image, name: file.name, id })
      setMode('pattern')
      setActive(null)
    } catch {
      if (request.current === id) setError('This file could not be opened. Try a PNG, JPG, or WebP image.')
    } finally {
      URL.revokeObjectURL(url)
      if (request.current === id) setLoading(false)
    }
  }

  async function download() {
    if (!pattern?.threads.length || !source || exporting) return
    setExporting(true)
    setError('')
    try {
      await saveChart(pattern, source.name)
    } catch {
      setError('The pattern could not be downloaded. Try again.')
    } finally {
      setExporting(false)
    }
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDropping(false)
    const file = event.dataTransfer.files[0]
    if (file) void openFile(file)
  }

  function reset() {
    setSize(defaultSize)
    setColors(defaultColors)
    setGrid(true)
    setSymbols(false)
    setActive(null)
  }

  return (
    <TooltipProvider delayDuration={280}>
      <header className="app-header">
        <div className="page-width header-content">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <span>Stitch Lab</span>
          </div>
          <div className="header-actions">
            <input
              ref={input}
              className="hidden"
              type="file"
              accept="image/*"
              aria-label="Choose an image"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void openFile(file)
                event.target.value = ''
              }}
            />
            <Button variant="outline" size="lg" onClick={() => input.current?.click()} className="upload-button" aria-label="Upload image">
              <Upload /> <span>Upload image</span>
            </Button>
            <Button size="lg" onClick={download} disabled={!pattern?.threads.length || loading || exporting} aria-label="Download pattern">
              <ArrowDownToLine /> <span className="download-text">{exporting ? 'Exporting…' : 'Download pattern'}</span><span className="download-short">{exporting ? 'Exporting…' : 'Download'}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="page-width">
        <section className="intro" aria-labelledby="page-title">
          <h1 id="page-title">Image to cross-stitch</h1>
          <p>Turn any image into a simplified pattern you can stitch.</p>
        </section>
        {previewError && (
          <Alert variant="destructive" className="mb-5">
            <AlertCircle />
            <AlertDescription>{previewError}</AlertDescription>
          </Alert>
        )}

        <div className="workspace">
          <section
            aria-labelledby="preview-title"
            onDragEnter={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return
              event.preventDefault()
              dragDepth.current++
              setDropping(true)
            }}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
            }}
            onDragLeave={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return
              dragDepth.current = Math.max(0, dragDepth.current - 1)
              if (!dragDepth.current) setDropping(false)
            }}
            onDrop={onDrop}
          >
            <Card className="preview-card p-0 gap-0">
              <Tabs value={mode} onValueChange={(value) => setMode(value as typeof mode)} className="gap-0">
                <CardHeader className="preview-header">
                  <div className="preview-heading">
                    <h2 id="preview-title">Pattern preview</h2>
                    <p className="source-name">{loading ? 'Opening image…' : source?.name ?? (error ? 'Choose an image to begin' : 'Loading example…')}</p>
                  </div>
                  <TabsList aria-label="Preview mode" className="preview-tabs">
                    <TabsTrigger value="pattern"><Grid2X2 />Pattern</TabsTrigger>
                    <TabsTrigger value="original"><ImageIcon />Original</TabsTrigger>
                  </TabsList>
                </CardHeader>

                <TabsContent value={mode} className="preview-content">
                  <Viewer
                    key={source?.id}
                    image={source?.image}
                    pattern={pattern}
                    mode={mode}
                    grid={grid}
                    symbols={symbols}
                    active={active}
                    emptyText={previewError ? 'Upload an image to preview a pattern.' : 'Loading image…'}
                  />
                  {dropping && (
                    <div className="drop-overlay">
                      <Upload aria-hidden="true" />
                      <span>Drop an image here</span>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </Card>
            <p className="preview-tip">Drag to pan <span aria-hidden="true">·</span> Drop an image onto the preview to replace it</p>
          </section>

          <aside className="side-panel" aria-label="Pattern controls">
            <Card className="settings-card gap-0 p-0">
              <CardHeader className="side-header">
                <SlidersHorizontal aria-hidden="true" />
                <h2>Pattern settings</h2>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button size="icon-sm" variant="ghost" className="ml-auto" onClick={reset} aria-label="Reset settings"><RotateCcw /></Button>
                  </TooltipTrigger>
                  <TooltipContent>Reset settings</TooltipContent>
                </Tooltip>
              </CardHeader>
              <CardContent className="settings-content">
                <div className="setting">
                  <div className="setting-heading"><h3 id="size-label">Pattern size</h3><output>{size} stitches</output></div>
                  <Slider aria-labelledby="size-label" className="setting-slider" min={16} max={120} value={[size]} onValueChange={([value]) => {
                    setSize(value)
                    setActive(null)
                  }} />
                  <p>Stitches along the longest side</p>
                </div>
                <div className="setting">
                  <div className="setting-heading"><h3 id="colors-label">Max colors</h3><output>{colors}</output></div>
                  <Slider aria-labelledby="colors-label" className="setting-slider" min={2} max={16} value={[colors]} onValueChange={([value]) => {
                    setColors(value)
                    setActive(null)
                  }} />
                  <p>Fewer colors make a simpler pattern</p>
                </div>
                <Separator className="settings-separator" />
                <div className="switch-row">
                  <label htmlFor="grid">Show grid</label>
                  <Switch id="grid" checked={grid} onCheckedChange={setGrid} />
                </div>
                <div className="switch-row">
                  <label htmlFor="symbols">Show symbols</label>
                  <Switch id="symbols" checked={symbols} onCheckedChange={setSymbols} />
                </div>
              </CardContent>
            </Card>

            <Card className="palette-card gap-0 p-0">
              <CardHeader className="side-header palette-header">
                <Palette aria-hidden="true" />
                <h2>Thread palette</h2>
                {pattern && <span className="color-count">{pattern.threads.length} colors</span>}
              </CardHeader>
              <CardContent className="palette-content">
                {!!pattern?.threads.length && <p id="palette-hint">Select a color to highlight its stitches.</p>}
                <ul className="thread-list" aria-describedby={pattern?.threads.length ? 'palette-hint' : undefined}>
                  {pattern?.threads.map((thread, index) => (
                    <li key={thread.hex}>
                      <Button
                        variant="ghost"
                        className="thread-row"
                        aria-pressed={active === index}
                        aria-label={`${thread.name}, ${thread.hex}, ${thread.count.toLocaleString()} stitches`}
                        onClick={() => {
                          setActive(active === index ? null : index)
                          setMode('pattern')
                        }}
                      >
                        <span className="thread-swatch" style={{ background: thread.hex, color: threadInk(thread.rgb) }} aria-hidden="true">{thread.symbol}</span>
                        <span className="thread-name">{thread.name}</span>
                        <span className="thread-hex">{thread.hex.toUpperCase()}</span>
                        <span className="thread-count">{thread.count.toLocaleString()}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </aside>
        </div>
      </main>
      <footer className="page-width page-footer">
        <LockKeyhole aria-hidden="true" /> Images are processed on your device
      </footer>
    </TooltipProvider>
  )
}
