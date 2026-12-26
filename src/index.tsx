import {
  Component,
  Display,
  mount,
  touch,
  type CanvasRenderingContext2D,
  type GeaCanvasElement,
} from '@geastack/core'
import { BlowDetector } from './blow'
import { Bubble } from './bubble'
import './styles.css'

const detector = new BlowDetector()
const bubble = new Bubble()
const pcm = new PcmAudioStream(16000)
const background = '#100f21'

let micStatus = 'starting'
let lastPacket = 0
let lastFrame = 0
let lastPhase = ''
let lastPrompt = ''
let wasTouching = false

async function startMicrophone(): Promise<void> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false },
    })
    pcm.setInput(stream)
    lastPacket = Date.now()
    micStatus = 'listening'
    console.log('Bubbly: microphone opened')
  } catch {
    micStatus = 'unavailable'
    console.log('Bubbly: could not open microphone')
  }
}

function readMicrophone(): void {
  if (micStatus !== 'listening') return
  const now = Date.now()
  for (let i = 0; i < 6; i += 1) {
    const block = pcm.readBase64()
    if (block === '') break
    detector.sample(block)
    lastPacket = now
  }
  if (now - lastPacket > 250) detector.reset()
}

function drawBubble(ctx: CanvasRenderingContext2D): void {
  const { x, y, radius: r } = bubble
  ctx.fillCircle(x, y, r, '#423c79')
  ctx.fillCircle(x - r * 0.035, y - r * 0.04, r * 0.91, '#302952')
  ctx.fillCircle(x - r * 0.074, y - r * 0.055, r * 0.77, '#231e3d')
  ctx.lineWidth = Math.max(1, r * 0.028)
  ctx.strokeStyle = '#a89bef'
  ctx.strokeCircle(x, y, r - 1)

  ctx.strokeStyle = '#d6fcff'
  ctx.lineWidth = Math.max(1, r * 0.058)
  ctx.beginPath()
  ctx.arc(x, y, r * 0.76, 3.63, 4.80)
  ctx.stroke()

  ctx.strokeStyle = '#ff9cce'
  ctx.lineWidth = Math.max(1, r * 0.044)
  ctx.beginPath()
  ctx.arc(x, y, r * 0.87, 0.32, 1.54)
  ctx.stroke()
  ctx.fillCircle(x - r * 0.41, y - r * 0.36, Math.max(1, r * 0.039), '#faf3ff')
}

function drawPop(ctx: CanvasRenderingContext2D): void {
  const progress = Math.min(1, bubble.age / 0.32)
  const travel = 1 - (1 - progress) * (1 - progress)
  ctx.globalAlpha = 1 - progress
  for (let i = 0; i < 9; i += 1) {
    const angle = i * Math.PI * 2 / 9
    const distance = bubble.radius * (0.72 + travel * (0.42 + (i % 3) * 0.13)) + travel * 15
    const x = bubble.x + Math.cos(angle) * distance
    const y = bubble.y + Math.sin(angle) * distance + progress * progress * 14
    const color = i % 2 === 0 ? '#d6fcff' : '#ff9cce'
    ctx.fillCircle(x, y, Math.max(1, bubble.radius * 0.065) * (1 - progress * 0.65), color)
  }
  ctx.globalAlpha = 1
}

function draw(ctx: CanvasRenderingContext2D, prompt: string): void {
  const width = Display.width
  const height = Display.height
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  ctx.font = '32px Inter'
  ctx.fillStyle = '#f1e8ff'
  ctx.fillText('Bubbly', 27, 29)

  ctx.font = '19px Inter'
  ctx.fillStyle = '#cfc3ec'
  ctx.fillText(prompt, 28, height - 69)

  if (bubble.phase === 'idle' && detector.ready && prompt === 'Blow toward the right edge') {
    const x = width - 26
    const y = height * 0.57
    ctx.fillCircle(x, y, 5, '#d6fcff')
    ctx.fillCircle(x - 17, y, 3, '#aa9ad6')
    ctx.fillCircle(x - 31, y, 2, '#76679f')
  } else if (bubble.phase === 'popping') {
    drawPop(ctx)
  } else if (bubble.phase === 'growing' || bubble.phase === 'floating') {
    drawBubble(ctx)
  }

  ctx.flush()
}

function frame(ctx: CanvasRenderingContext2D, now: number): void {
  const dt = lastFrame === 0 ? 0 : Math.min(0.08, (now - lastFrame) / 1000)
  lastFrame = now
  readMicrophone()
  bubble.update(dt, Display.width, Display.height, detector.blowing, detector.strength)
  const contact = touch.read()
  if (contact.touching && !wasTouching) {
    bubble.tap(contact.x, contact.y, detector.blowing)
  }
  wasTouching = contact.touching

  let prompt = 'Blow toward the right edge'
  if (micStatus === 'unavailable' || (micStatus === 'listening' && Date.now() - lastPacket > 1500)) {
    prompt = 'Microphone unavailable'
  } else if (!detector.ready) {
    prompt = 'Listening…'
  } else if (bubble.phase === 'growing' || bubble.phase === 'floating') {
    prompt = 'Tap the bubble to pop it'
  }

  if (bubble.phase !== 'idle' || bubble.phase !== lastPhase || prompt !== lastPrompt) {
    draw(ctx, prompt)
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
    requestAnimationFrame((timestamp) => frame(ctx, timestamp))
    void startMicrophone()
  }
}

mount(App)
