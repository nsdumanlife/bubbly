export class Bubble {
  phase = 'idle'
  x = 0
  y = 0
  radius = 0
  age = 0
  private launchX = 0
  private waitForRelease = false

  update(dt: number, width: number, height: number, blowing: boolean, strength: number): void {
    if (!blowing) this.waitForRelease = false

    if (this.phase === 'idle' && blowing && !this.waitForRelease) {
      this.phase = 'growing'
      this.radius = 13
    }

    if (this.phase === 'growing') {
      if (blowing) {
        this.radius = Math.min(width * 0.25, this.radius + dt * (32 + 170 * strength))
        // Hold the right edge in place so the bubble grows toward the center.
        this.x = width - 28 - this.radius
        this.y = height * 0.57
        return
      }
      this.phase = 'floating'
      this.launchX = this.x
      this.age = 0
    }

    if (this.phase === 'floating') {
      this.age += dt
      this.x = Math.max(this.radius + 18, this.launchX - this.age * 53 + Math.sin(this.age * 4) * 9)
      this.y -= dt * (85 + this.radius * 0.3)
      if (this.y + this.radius < 0) {
        this.phase = 'idle'
        this.waitForRelease = blowing
      }
    } else if (this.phase === 'popping') {
      this.age += dt
      if (this.age >= 0.32) this.phase = 'idle'
    }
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
