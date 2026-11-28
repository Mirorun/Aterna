// 외부 음원 없는 오리지널 합성음. 첫 방문과 재방문 모두 명시적 활성화 전에는 무음.
export class ArchiveAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.effects = false;
    this.music = false;
    this.volume = 0.35;
    this.voices = [];
    document.addEventListener("visibilitychange", () => {
      if (!this.context) return;
      if (document.hidden) {
        this.context.suspend().catch(() => {});
      } else if (this.effects || this.music) {
        this.context.resume().catch(() => {});
      }
    });
  }
  async enable({ effects = this.effects, music = this.music } = {}) {
    const version = (this.version = (this.version || 0) + 1);
    this.effects = effects;
    this.music = music;
    if (effects || music) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      try {
        if (!this.context) {
          this.context = new Ctx();
          this.master = this.context.createGain();
          this.master.gain.value = this.volume * 0.22;
          this.master.connect(this.context.destination);
        }
        await this.context.resume();
      } catch {
        this.effects = false;
        this.music = false;
        return false;
      }
    }
    if (version !== this.version) return true;
    this.stopMusic();
    if (this.music) this.startMusic();
    if (!effects && !music && this.context)
      await this.context.suspend().catch(() => {});
    return true;
  }
  setVolume(value) {
    this.volume = value;
    if (this.master)
      this.master.gain.setTargetAtTime(
        value * 0.22,
        this.context.currentTime,
        0.1,
      );
  }
  tone(freq, start, duration, type = "sine", gain = 0.3, end = freq) {
    const ctx = this.context;
    if (!ctx) return;
    const osc = ctx.createOscillator(),
      env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, end),
      start + duration,
    );
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env);
    env.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }
  play(kind = "select") {
    if (!this.effects || !this.context) return;
    const t = this.context.currentTime;
    const scores = {
      open: [220, 330, 440, 660],
      close: [440, 330, 220],
      page: [740, 570],
      select: [440, 660],
      seal: [196, 294, 440, 587],
      cast: [165, 330, 495, 660],
    };
    (scores[kind] || scores.select).forEach((f, i) =>
      this.tone(
        f,
        t + i * 0.075,
        0.5,
        kind === "page" ? "triangle" : "sine",
        0.18,
        kind === "page" ? f * 0.6 : f,
      ),
    );
  }
  startMusic() {
    const ctx = this.context;
    [110, 164.8138, 220, 261.6256].forEach((f, i) => {
      const osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      env.gain.value = 0.035 / (i + 1);
      osc.connect(env);
      env.connect(this.master);
      osc.start();
      this.voices.push({ osc, env });
    });
  }
  stopMusic() {
    for (const { osc, env } of this.voices) {
      try {
        osc.stop();
        osc.disconnect();
        env.disconnect();
      } catch {}
    }
    this.voices = [];
  }
}
