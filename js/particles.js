// 단일 RAF, 최대 30fps, 모바일 입자 감소, 비활성 탭 및 동작 줄이기에서 루프 중지.
export class Particles {
  constructor(canvas, effects) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.effects = effects;
    this.motif = "hexagon";
    this.color = "#7bbbc8";
    this.frame = 0;
    this.last = 0;
    this.particles = [];
    this.resize();
    window.addEventListener(
      "resize",
      () => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = setTimeout(() => this.resize(), 150);
      },
      { passive: true },
    );
    document.addEventListener("visibilitychange", () => this.sync());
    document.addEventListener("archive-motion", () => this.sync());
    this.sync();
  }
  resize() {
    this.width = innerWidth;
    this.height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.particles = Array.from({ length: innerWidth < 650 ? 13 : 35 }, () =>
      this.create(),
    );
    this.sync();
  }
  create(burst = false) {
    return {
      x: burst ? this.width * 0.5 : Math.random() * this.width,
      y: burst ? this.height * 0.45 : Math.random() * this.height,
      vx: (Math.random() - 0.5) * (burst ? 80 : 5),
      vy: burst ? (Math.random() - 0.5) * 100 : -4 - Math.random() * 9,
      size: 1 + Math.random() * 2,
      angle: Math.random() * Math.PI,
      alpha: 0.15 + Math.random() * 0.4,
      life: burst ? 1.4 : Infinity,
    };
  }
  setTheme(meta) {
    this.motif = meta.motif;
    this.color = meta.color;
    this.burst(14);
  }
  burst(n = 15) {
    if (!this.effects.enabled) return;
    this.particles.push(
      ...Array.from({ length: Math.min(n, innerWidth < 650 ? 8 : 20) }, () =>
        this.create(true),
      ),
    );
    this.particles = this.particles.slice(-60);
  }
  sync() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.effects.enabled || document.hidden) {
      this.ctx.clearRect(0, 0, this.width, this.height);
      return;
    }
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.draw(t));
  }
  draw(t) {
    if (!this.effects.enabled || document.hidden) {
      this.frame = 0;
      return;
    }
    const elapsed = t - this.last;
    if (elapsed >= 32) {
      const dt = Math.min(elapsed / 1000, 0.07);
      this.last = t;
      const c = this.ctx;
      c.clearRect(0, 0, this.width, this.height);
      c.strokeStyle = this.color;
      c.fillStyle = this.color;
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += dt * 0.25;
        if (p.y < -20) p.y = this.height + 15;
        if (p.x < -20) p.x = this.width + 15;
        if (p.x > this.width + 20) p.x = -15;
        if (Number.isFinite(p.life)) p.life -= dt;
        c.globalAlpha =
          p.alpha * (Number.isFinite(p.life) ? Math.min(1, p.life) : 1);
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.angle);
        c.beginPath();
        if (this.motif === "feather") {
          c.ellipse(
            0,
            0,
            p.size * 0.7,
            p.size * 3,
            Math.PI / 5,
            0,
            Math.PI * 2,
          );
          c.fill();
        } else if (this.motif === "sun") {
          c.moveTo(-p.size * 2, 0);
          c.lineTo(p.size * 2, 0);
          c.moveTo(0, -p.size * 2);
          c.lineTo(0, p.size * 2);
          c.stroke();
        } else {
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            c.lineTo(Math.cos(a) * p.size, Math.sin(a) * p.size);
          }
          c.closePath();
          c.stroke();
        }
        c.restore();
      }
      c.globalAlpha = 1;
    }
    this.frame = requestAnimationFrame((time) => this.draw(time));
  }
}
