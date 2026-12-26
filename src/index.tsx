import {
  Component,
  Display,
  loadAssetImage,
  mount,
  touch,
  type CanvasRenderingContext2D,
  type GeaCanvasElement,
  type PcmAudioStream as PcmStream,
} from '@geastack/core'
import { BlowDetector } from './blow'
import { Bubble } from './bubble'
import './styles.css'

const detector = new BlowDetector()
const bubble = new Bubble()
const blowPrompt = 'Blow gently toward the wand'
const wandInset = 28
const wandHeightRatio = 0.57
const sky = loadAssetImage('assets/images/sky.png')
const soapFilm = loadAssetImage('assets/images/soap-film.png')
const droplets = [
  { angle: 0.14, reach: 0.94, size: 0.020, color: '#b9f2ec' },
  { angle: 0.62, reach: 0.65, size: 0.031, color: '#ffd7bb' },
  { angle: 1.43, reach: 0.89, size: 0.018, color: '#f8aabf' },
  { angle: 1.70, reach: 0.72, size: 0.025, color: '#d2c6ff' },
  { angle: 2.26, reach: 0.83, size: 0.016, color: '#c0ebff' },
  { angle: 2.93, reach: 0.74, size: 0.026, color: '#d9fff5' },
  { angle: 3.56, reach: 0.98, size: 0.018, color: '#c0ebff' },
  { angle: 3.94, reach: 0.78, size: 0.037, color: '#f3faff' },
  { angle: 4.31, reach: 0.88, size: 0.022, color: '#b9f2ec' },
  { angle: 5.29, reach: 0.83, size: 0.023, color: '#d2c6ff' },
  { angle: 5.88, reach: 0.73, size: 0.017, color: '#c0ebff' },
]

let micStatus = 'starting'
let pcm: PcmStream | undefined
let lastPacket = 0
let lastFrame = 0
let lastPhase = ''
let lastPrompt = ''
let wasTouching = false

async function startMicrophone(): Promise<void> {
  try {
    const capture = new PcmAudioStream(16000)
    pcm = capture
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false },
    })
    capture.setInput(stream)
    lastPacket = Date.now()
    micStatus = 'listening'
    console.log('Bubbly: microphone opened')
  } catch {
    pcm?.close()
    pcm = undefined
    micStatus = 'unavailable'
    console.log('Bubbly: could not open microphone')
  }
}

function readMicrophone(): void {
  if (micStatus !== 'listening' || !pcm) return
  const now = Date.now()
  for (let i = 0; i < 6; i += 1) {
    const block = pcm.readBase64()
    if (block === '') break
    detector.sample(block)
    lastPacket = now
  }
  if (now - lastPacket > 250) detector.reset()
}

function drawFilm(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.drawImage(soapFilm, x - radius, y - radius, radius * 2, radius * 2)
}

function drawWand(ctx: CanvasRenderingContext2D, x: number, y: number, growing: boolean): void {
  const ringX = x + 4
  const radiusX = 8
  const radiusY = 22

  ctx.beginPath()
  ctx.moveTo(ringX + 1, y + radiusY - 2)
  ctx.lineTo(ringX + 23, y + 70)
  ctx.strokeStyle = '#a86b5d'
  ctx.lineWidth = 8
  ctx.stroke()
  ctx.strokeStyle = '#ecaa87'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.drawImage(soapFilm, ringX - radiusX, y - radiusY, radiusX * 2, radiusY * 2)
  if (growing) {
    // The stretched film bridges the sphere and the rim until release.
    ctx.drawImage(soapFilm, x - 12, y - 11, 20, 22)
  }

  ctx.beginPath()
  ctx.moveTo(ringX + radiusX, y)
  for (let i = 1; i <= 28; i += 1) {
    const angle = i * Math.PI * 2 / 28
    ctx.lineTo(ringX + Math.cos(angle) * radiusX, y + Math.sin(angle) * radiusY)
  }
  ctx.closePath()
  ctx.strokeStyle = '#a86b5d'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = '#f1b498'
  ctx.lineWidth = 2
  ctx.stroke()
}

function drawPop(ctx: CanvasRenderingContext2D): void {
  const progress = Math.min(1, bubble.age / 0.32)
  const travel = 1 - (1 - progress) * (1 - progress)
  ctx.globalAlpha = (1 - progress) * (1 - progress)
  for (const { angle, reach, size, color } of droplets) {
    const distance = bubble.radius * (0.94 + travel * reach * 0.55) + travel * 12
    const x = bubble.x + Math.cos(angle) * distance
    const y = bubble.y + Math.sin(angle) * distance + progress * progress * 14
    const radius = Math.max(1, bubble.radius * size * (1 - progress * 0.72))
    ctx.fillCircle(x, y, radius, color)
  }
  ctx.globalAlpha = 1
}

function draw(ctx: CanvasRenderingContext2D, prompt: string, wandX: number, wandY: number): void {
  const width = Display.width
  const height = Display.height
  const margin = 24
  const footerY = height - 59

  if (sky.width > 0) {
    ctx.drawImage(sky, 0, 0, width, height)
  } else {
    ctx.fillStyle = '#355c7d'
    ctx.fillRect(0, 0, width, height)
  }

  if (bubble.phase === 'popping') {
    drawPop(ctx)
  } else if (bubble.phase === 'growing' || bubble.phase === 'floating') {
    drawFilm(ctx, bubble.x, bubble.y, bubble.radius)
  }

  drawWand(ctx, wandX, wandY, bubble.phase === 'growing')

  ctx.font = '28px Inter'
  ctx.fillStyle = '#ecf5ff'
  ctx.fillText('Bubbly', margin, 24)

  ctx.fillStyle = '#7ca2b9'
  ctx.fillRect(margin, footerY, width - margin * 2, 1)
  ctx.font = '17px Inter'
  ctx.fillStyle = '#eef7ff'
  ctx.fillText(prompt, margin, footerY + 15)

  ctx.flush()
}

function frame(ctx: CanvasRenderingContext2D, now: number): void {
  const dt = lastFrame === 0 ? 0 : Math.min(0.08, (now - lastFrame) / 1000)
  lastFrame = now
  readMicrophone()
  const wandX = Display.width - wandInset
  const wandY = Display.height * wandHeightRatio
  bubble.update(dt, Display.width, Display.height, wandX, wandY, detector.blowing, detector.strength)
  const contact = touch.read()
  if (contact.touching && !wasTouching) {
    bubble.tap(contact.x, contact.y, detector.blowing)
  }
  wasTouching = contact.touching

  let prompt = blowPrompt
  if (micStatus === 'unavailable' || (micStatus === 'listening' && Date.now() - lastPacket > 1500)) {
    prompt = 'Microphone unavailable'
  } else if (!detector.ready) {
    prompt = 'Listening…'
  } else if (bubble.phase === 'growing') {
    prompt = 'Stop blowing to let it float'
  } else if (bubble.phase === 'floating') {
    prompt = 'Tap the bubble to pop it'
  }

  if (bubble.phase !== 'idle' || bubble.phase !== lastPhase || prompt !== lastPrompt) {
    draw(ctx, prompt, wandX, wandY)
    lastPhase = bubble.phase
    lastPrompt = prompt
  }
  requestAnimationFrame((timestamp) => frame(ctx, timestamp))
}

class App extends Component<GeaCanvasElement> {
  template() {
    return <canvas class="playfield" width={Display.width} height={Display.height} />
  }

  onAfterRender() {
    if (!this.el) return
    const ctx = this.el.getContext('2d')
    Display.setFrameRate(30)
    requestAnimationFrame((timestamp) => {
      void startMicrophone()
      frame(ctx, timestamp)
    })
  }
}

mount(App)
