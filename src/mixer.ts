type Levels = { mute: boolean; music: number; volume: number };
export class Mixer {
  context?: AudioContext;
  private musicGain?: GainNode;
  private source?: AudioBufferSourceNode;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private track = "short-plingy-loop";
  private playing = "";
  private revision = 0;
  private voices = new Map<OscillatorNode, number>();
  private active = false;
  private denied = false;
  private level = 1;
  constructor(
    private settings: () => Levels,
    private changed: () => void,
  ) {}
  preload(track = this.track) {
    const existing = this.buffers.get(track);
    if (existing) return existing;
    const task = fetch("./assets/" + track + ".wav")
      .then(async (r) => {
        if (!r.ok) throw Error("Music download failed");
        return new OfflineAudioContext(1, 1, 44100).decodeAudioData(
          await r.arrayBuffer(),
        );
      })
      .catch((error) => {
        this.buffers.delete(track);
        throw error;
      });
    this.buffers.set(track, task);
    return task;
  }
  private async switchTrack() {
    const ctx = this.context,
      track = this.track,
      revision = this.revision;
    if (!ctx || ctx.state !== "running" || this.playing === track) return;
    try {
      const buffer = await this.preload(track);
      if (
        revision !== this.revision ||
        this.playing === track ||
        ctx.state !== "running"
      )
        return;
      const now = ctx.currentTime,
        old = this.source,
        gain = this.musicGain;
      if (old && gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.035);
        old.stop(now + 0.16);
        old.onended = () => {
          old.disconnect();
          gain.disconnect();
        };
      }
      const next = ctx.createBufferSource();
      next.buffer = buffer;
      next.loop = true;
      const bus = ctx.createGain();
      bus.gain.value = 0;
      next.connect(bus).connect(ctx.destination);
      next.start(now + (track === "last-kernel" ? 0.55 : 0.08));
      this.source = next;
      this.musicGain = bus;
      this.playing = track;
      this.denied = false;
      this.refresh();
    } catch {
      if (revision === this.revision) {
        this.denied = true;
        this.changed();
      }
    }
  }
  get blocked() {
    return (
      this.active &&
      !this.settings().mute &&
      (this.denied || this.context?.state !== "running" || !this.source)
    );
  }
  start() {
    this.active = true;
    if (this.settings().mute || document.hidden) {
      this.refresh();
      return;
    }
    try {
      const ctx = (this.context ??= new AudioContext());
      ctx.onstatechange = () => this.changed();
      void ctx
        .resume()
        .then(() => {
          this.denied = false;
          return this.switchTrack();
        })
        .catch(() => {
          this.denied = true;
          this.changed();
        });
    } catch {
      this.denied = true;
      this.changed();
    }
    this.changed();
  }
  refresh() {
    const ctx = this.context,
      g = this.musicGain;
    if (ctx && g) {
      g.gain.setTargetAtTime(
        this.settings().mute ? 0 : this.settings().music * this.level,
        ctx.currentTime,
        0.12,
      );
    }
    this.changed();
  }
  scene(phase: string, band: boolean) {
    if (phase === "ready" || phase === "brief") {
      for (const score of ["hayloft-hop", "last-kernel"])
        void this.preload(score).catch(() => {});
    }
    let track = "short-plingy-loop",
      level = 1;
    if (phase === "gold") {
      track = "last-kernel";
      level = 0.83;
    } else if (phase === "play") {
      if (band) level = 0;
      else track = "hayloft-hop";
    } else if (phase === "result") {
      track = "hayloft-hop";
      level = 0.24;
    } else if (phase === "count" || phase === "paused") {
      track = this.track;
      level = band ? 0 : 0.24;
    } else if (phase === "brief" || phase === "ready") {
      level = band && phase === "brief" ? 0 : 0.24;
    }
    this.level = level;
    if (track !== this.track) {
      this.track = track;
      this.revision++;
      if (this.musicGain && this.context)
        this.musicGain.gain.setTargetAtTime(0, this.context.currentTime, 0.035);
      void this.switchTrack();
    }
    if (this.playing !== this.track) return;
    this.refresh();
  }
  visibility() {
    if (document.hidden) {
      void this.context?.suspend().catch(() => {});
    } else if (this.active && !this.settings().mute) this.start();
  }
  fx(freq = 330, len = 0.06, type: OscillatorType = "sine", priority = 1) {
    const ctx = this.context,
      level = this.settings();
    if (!ctx || ctx.state !== "running" || level.mute || level.volume <= 0)
      return;
    if (this.voices.size >= 6) {
      let weakest: OscillatorNode | undefined;
      let lowest = priority;
      for (const [voice, rank] of this.voices) {
        if (rank < lowest) {
          weakest = voice;
          lowest = rank;
        }
      }
      if (!weakest) return;
      weakest.disconnect();
      weakest.stop();
      this.voices.delete(weakest);
    }
    const o = ctx.createOscillator(),
      v = ctx.createGain(),
      t = ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.72, t + len);
    v.gain.setValueAtTime(level.volume * 0.15, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(v).connect(ctx.destination);
    this.voices.set(o, priority);
    o.onended = () => {
      this.voices.delete(o);
      o.disconnect();
      v.disconnect();
    };
    o.start();
    o.stop(t + len);
  }
}
