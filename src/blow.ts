const BLOCK_SECONDS = 0.02
const CALIBRATION_BLOCKS = 35
const PUFF_START_BLOCKS = 2

export class BlowDetector {
  private blocks = 0
  private floor = 0
  private level = 0
  private onsetBlocks = 0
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

    this.level += (rms - this.level) * (rms > this.level ? 0.65 : 0.38)
    const start = Math.max(0.0045, this.floor * 2.7 + 0.0015)
    const stop = start * 0.63

    if (this.blowing) {
      this.below = this.level < stop ? this.below + BLOCK_SECONDS : 0
      if (this.below >= 0.14) this.reset()
    } else {
      // Require consecutive raw blocks so a click's smoothed tail cannot start a bubble.
      const aboveStart = rms >= start && this.level >= start
      this.onsetBlocks = aboveStart ? this.onsetBlocks + 1 : 0
      this.blowing = this.onsetBlocks >= PUFF_START_BLOCKS
      if (rms < start && this.level < start) this.floor += (rms - this.floor) * 0.012
    }

    this.strength = this.blowing
      ? Math.sqrt(Math.min(1, Math.max(0, (this.level - stop) / 0.13)))
      : 0
  }

  reset(): void {
    this.blowing = false
    this.strength = 0
    this.level = 0
    this.onsetBlocks = 0
    this.below = 0
  }
}
