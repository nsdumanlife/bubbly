const BLOCK_SECONDS = 0.02
const CALIBRATION_BLOCKS = 35

export class BlowDetector {
  private blocks = 0
  private floor = 0
  private level = 0
  private above = 0
  private below = 0
  blowing = false
  strength = 0

  get ready(): boolean {
    return this.blocks >= CALIBRATION_BLOCKS
  }

  sample(block: string): void {
    const bytes = Uint8Array.fromBase64(block)
    let sum = 0
    let squares = 0
    const count = bytes.length / 2
    if (count === 0) return
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const word = bytes[i] + 256 * bytes[i + 1]
      const value = (word >= 32768 ? word - 65536 : word) / 32768
      sum += value
      squares += value * value
    }
    const mean = sum / count
    const rms = Math.sqrt(Math.max(0, squares / count - mean * mean))

    if (!this.ready) {
      this.blocks += 1
      this.floor += Math.min(0.012, rms) / CALIBRATION_BLOCKS
      return
    }

    this.level += (rms - this.level) * (rms > this.level ? 0.55 : 0.38)
    const start = Math.max(0.008, this.floor * 3.2 + 0.003)
    const stop = start * 0.63

    if (this.blowing) {
      this.below = this.level < stop ? this.below + BLOCK_SECONDS : 0
      if (this.below >= 0.14) this.reset()
    } else {
      this.above = this.level >= start ? this.above + BLOCK_SECONDS : 0
      this.blowing = this.above >= 0.08
      if (this.level < stop) this.floor += (rms - this.floor) * 0.012
    }

    this.strength = this.blowing
      ? Math.sqrt(Math.min(1, Math.max(0, (this.level - stop) / 0.13)))
      : 0
  }

  reset(): void {
    this.blowing = false
    this.strength = 0
    this.level = 0
    this.above = 0
    this.below = 0
  }
}
