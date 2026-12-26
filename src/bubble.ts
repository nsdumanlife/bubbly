export class Bubble {
  phase = 'idle'
  x = 0
  y = 0
  radius = 0
  age = 0
  private velocityX = 0
  private velocityY = 0
  private puffStrength = 0
  private waitForRelease = false

  update(
    dt: number,
    width: number,
    height: number,
    wandX: number,
    wandY: number,
    blowing: boolean,
    strength: number,
  ): void {
    if (!blowing) this.waitForRelease = false

    if (this.phase === 'idle' && blowing && !this.waitForRelease) {
      this.phase = 'growing'
      this.radius = 13
      this.puffStrength = 0
    }

    if (this.phase === 'growing') {
      if (blowing) {
        this.puffStrength += (strength - this.puffStrength) * (1 - Math.exp(-dt / 0.18))
        this.radius = Math.min(width * 0.25, this.radius + dt * (32 + 170 * strength))
        this.x = wandX - this.radius
        this.y = wandY
        return
      }
      this.phase = 'floating'
      this.velocityX = -42 - 135 * this.puffStrength
      this.velocityY = -12 - 38 * this.puffStrength
      this.age = 0
    }

    if (this.phase === 'floating') {
      this.drift(dt, width)
      if (
        this.x + this.radius < 0 || this.x - this.radius > width ||
        this.y + this.radius < 0 || this.y - this.radius > height
      ) {
        this.phase = 'idle'
        this.waitForRelease = blowing
      }
    } else if (this.phase === 'popping') {
      this.age += dt
      if (this.age >= 0.32) this.phase = 'idle'
    }
  }

  private drift(dt: number, width: number): void {
    // Model gentle drafts as air velocity, with a brief rising wake from the puff.
    const time = this.age + dt / 2
    const scale = width / 410
    const airX = (-24 + 15 * Math.sin(time * 1.2 + this.y / 90)) * scale
    const wake = 40 * Math.exp(-time / 2.8)
    const airY = (16 * Math.sin(time * 1.05 - this.x / 80) - wake) * scale
    const settlingSpeed = 9 * scale
    const targetY = airY + settlingSpeed

    // Linear drag approaches the local air speed. Integrate both velocity and
    // distance over the frame so release stays smooth at different frame rates.
    const responseTime = 0.35 + 1.5 * this.radius / width
    const decay = Math.exp(-dt / responseTime)
    const distanceFactor = responseTime * (1 - decay)
    const relativeX = this.velocityX - airX
    const relativeY = this.velocityY - targetY
    this.x += airX * dt + relativeX * distanceFactor
    this.y += targetY * dt + relativeY * distanceFactor
    this.velocityX = airX + relativeX * decay
    this.velocityY = targetY + relativeY * decay
    this.age += dt
  }

  tap(x: number, y: number, blowing: boolean): void {
    if (this.phase !== 'growing' && this.phase !== 'floating') return
    const dx = x - this.x
    const dy = y - this.y
    if (dx * dx + dy * dy > this.radius * this.radius) return
    this.phase = 'popping'
    this.age = 0
    this.waitForRelease = blowing
  }
}
