export type RGB = [number, number, number]

export type Thread = {
  rgb: RGB
  hex: string
  name: string
  symbol: string
  count: number
}

export type Pattern = {
  width: number
  height: number
  cells: Int16Array
  threads: Thread[]
}

const symbols = ['●', '×', '+', '■', '▲', '◆', '○', '□', '△', '◇', '/', '=', '#', '*', '•', '@']
const colorNames: [string, RGB][] = [
  ['Ivory', [247, 242, 230]], ['Cream', [239, 218, 193]], ['Sand', [212, 183, 148]],
  ['Pale peach', [239, 199, 172]], ['Peach', [233, 178, 155]], ['Coral', [208, 116, 115]], ['Rose', [182, 92, 124]],
  ['Mauve', [174, 132, 146]], ['Dusty plum', [137, 105, 126]], ['Eggplant', [78, 49, 86]],
  ['Lavender', [184, 164, 210]], ['Violet', [121, 82, 169]], ['Lilac', [211, 186, 226]],
  ['Sage', [161, 173, 151]], ['Eucalyptus', [105, 135, 118]], ['Pine', [59, 94, 83]],
  ['Forest', [38, 67, 40]], ['Moss', [119, 132, 63]], ['Leaf green', [96, 174, 65]],
  ['Lime', [180, 210, 67]], ['Mint', [145, 219, 189]], ['Teal', [42, 133, 125]],
  ['Sky blue', [156, 201, 231]], ['Blue', [74, 125, 208]], ['Navy', [42, 61, 102]],
  ['Butter', [248, 222, 129]], ['Gold', [220, 169, 56]], ['Orange', [233, 124, 54]],
  ['Red', [197, 56, 54]], ['Burgundy', [123, 43, 60]], ['Chestnut', [135, 84, 60]],
  ['Espresso', [73, 50, 42]], ['White', [255, 255, 255]], ['Silver', [185, 188, 195]],
  ['Gray', [122, 125, 132]], ['Charcoal', [63, 62, 68]], ['Black', [20, 20, 22]],
]

const linear = Array.from({ length: 256 }, (_, value) => {
  const rgb = value / 255
  return rgb <= 0.04045 ? rgb / 12.92 : ((rgb + 0.055) / 1.055) ** 2.4
})

function toLab(rgb: RGB): RGB {
  const [r, g, b] = rgb.map((channel) => linear[channel])
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

const namedLabs = colorNames.map(([name, rgb]) => ({ name, lab: toLab(rgb) }))

function difference(a: RGB, b: RGB) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
}

function nearest(lab: RGB, choices: { lab: RGB }[]) {
  let index = 0
  let distance = Infinity
  choices.forEach((choice, candidate) => {
    const delta = difference(lab, choice.lab)
    if (delta < distance) {
      distance = delta
      index = candidate
    }
  })
  return index
}

function toHex(rgb: RGB) {
  return '#' + rgb.map((value) => value.toString(16).padStart(2, '0')).join('')
}

export function threadInk(rgb: RGB) {
  return toLab(rgb)[0] > 0.582 ? '#332a32' : '#fff9f3'
}

type Sample = { rgb: RGB; lab: RGB; count: number }

export function quantize(pixels: Uint8ClampedArray, width: number, height: number, limit: number): Pattern {
  const cells = new Int16Array(width * height).fill(-1)
  const samples: Sample[] = []
  const sampleByColor = new Map<number, number>()

  for (let cell = 0; cell < cells.length; cell++) {
    const offset = cell * 4
    if (pixels[offset + 3] < 128) continue

    const rgb: RGB = [pixels[offset], pixels[offset + 1], pixels[offset + 2]]
    const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
    let index = sampleByColor.get(key)
    if (index === undefined) {
      index = samples.length
      sampleByColor.set(key, index)
      samples.push({ rgb, lab: toLab(rgb), count: 0 })
    }
    samples[index].count++
    cells[cell] = index
  }

  if (!samples.length) return { width, height, cells, threads: [] }

  const palette = [samples.reduce((best, sample) => sample.count > best.count ? sample : best)]
  const minDistances = new Float64Array(samples.length).fill(Infinity)

  // Seed several distinct colors before fitting the palette to the sampled image.
  while (palette.length < Math.min(limit, samples.length)) {
    const latest = palette[palette.length - 1]
    let highest = 0
    let selected = latest
    samples.forEach((sample, index) => {
      const distance = Math.min(minDistances[index], difference(sample.lab, latest.lab))
      minDistances[index] = distance
      const score = distance * Math.sqrt(sample.count)
      if (score > highest) {
        selected = sample
        highest = score
      }
    })
    if (highest === 0) break
    palette.push(selected)
  }

  for (let iteration = 0; iteration < 9; iteration++) {
    const totals = palette.map(() => ({ rgb: [0, 0, 0], count: 0 }))
    for (const sample of samples) {
      const total = totals[nearest(sample.lab, palette)]
      total.count += sample.count
      for (let channel = 0; channel < 3; channel++) {
        total.rgb[channel] += sample.rgb[channel] * sample.count
      }
    }
    totals.forEach(({ rgb, count }, index) => {
      if (count === 0) return
      const average = rgb.map((value) => Math.round(value / count)) as RGB
      palette[index] = { rgb: average, lab: toLab(average), count }
    })
  }

  const counts = palette.map(() => 0)
  const assignments = samples.map(({ lab, count }) => {
    const index = nearest(lab, palette)
    counts[index] += count
    return index
  })
  const order = palette.map((_, index) => index)
    .filter((index) => counts[index] > 0)
    .sort((a, b) => counts[b] - counts[a])
  const remap = new Map(order.map((index, thread) => [index, thread]))
  const threads = order.map((index, thread) => {
    const { rgb, lab } = palette[index]
    return {
      rgb,
      hex: toHex(rgb),
      name: namedLabs[nearest(lab, namedLabs)].name,
      symbol: symbols[thread],
      count: counts[index],
    }
  })
  for (let index = 0; index < cells.length; index++) {
    if (cells[index] >= 0) cells[index] = remap.get(assignments[cells[index]]) ?? -1
  }
  return { width, height, cells, threads }
}

export function makePattern(image: HTMLImageElement, size: number, colors: number) {
  const scale = size / Math.max(image.naturalWidth, image.naturalHeight)
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))
  const buffer = document.createElement('canvas')
  buffer.width = width
  buffer.height = height
  const context = buffer.getContext('2d', { willReadFrequently: true })!
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)
  return quantize(context.getImageData(0, 0, width, height).data, width, height, colors)
}
