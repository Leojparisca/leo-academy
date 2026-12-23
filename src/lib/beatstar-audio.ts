"use client";

/**
 * Sample-accurate MP3 / 2-Stem WebAudio player for Beatstar-style gameplay.
 *
 * - Single-track mode (`audioUrl` only): plays full studio mix; on miss, ducks
 *   volume and applies a brief low-pass filter sweep (0.35s) like Beatstar.
 * - Two-stem mode (`audioUrl` + `leadAudioUrl`): keeps backing band running
 *   while muting the lead instrument on miss and smoothly restoring it on hit.
 */
export class BeatstarAudioPlayer {
  private ctx: AudioContext | null = null;
  private mainBuffer: AudioBuffer | null = null;
  private leadBuffer: AudioBuffer | null = null;
  private mainSource: AudioBufferSourceNode | null = null;
  private leadSource: AudioBufferSourceNode | null = null;
  private mainGain: GainNode | null = null;
  private leadGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private startedAt = 0;
  private offset = 0;
  private playing = false;
  private loadedKey = "";

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor({ latencyHint: "interactive" });
    }
    if (this.ctx.state !== "running") {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  async load(audioUrl?: string, leadAudioUrl?: string): Promise<boolean> {
    if (!audioUrl) {
      this.mainBuffer = null;
      this.leadBuffer = null;
      this.loadedKey = "";
      return false;
    }
    const key = `${audioUrl}|${leadAudioUrl ?? ""}`;
    if (this.loadedKey === key && this.mainBuffer) return true;

    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      const res = await fetch(audioUrl);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      this.mainBuffer = await ctx.decodeAudioData(arr);

      if (leadAudioUrl) {
        const lRes = await fetch(leadAudioUrl);
        if (lRes.ok) {
          this.leadBuffer = await ctx.decodeAudioData(await lRes.arrayBuffer());
        } else {
          this.leadBuffer = null;
        }
      } else {
        this.leadBuffer = null;
      }
      this.loadedKey = key;
      return true;
    } catch {
      this.mainBuffer = null;
      this.leadBuffer = null;
      this.loadedKey = "";
      return false;
    }
  }

  hasLoadedAudio(): boolean {
    return this.mainBuffer !== null;
  }

  start(offsetSeconds = 0): boolean {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx || !this.mainBuffer) return false;

    const now = ctx.currentTime + 0.04;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(20000, now);

    const mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(0.95, now);

    const mainSource = ctx.createBufferSource();
    mainSource.buffer = this.mainBuffer;
    mainSource.connect(filter);
    filter.connect(mainGain);
    mainGain.connect(ctx.destination);
    mainSource.start(now, Math.max(0, offsetSeconds));

    this.mainSource = mainSource;
    this.mainGain = mainGain;
    this.filter = filter;

    if (this.leadBuffer) {
      const leadGain = ctx.createGain();
      leadGain.gain.setValueAtTime(0.95, now);
      const leadSource = ctx.createBufferSource();
      leadSource.buffer = this.leadBuffer;
      leadSource.connect(leadGain);
      leadGain.connect(ctx.destination);
      leadSource.start(now, Math.max(0, offsetSeconds));
      this.leadSource = leadSource;
      this.leadGain = leadGain;
    }

    this.startedAt = now;
    this.offset = offsetSeconds;
    this.playing = true;
    return true;
  }

  getSongTime(): number {
    if (!this.playing || !this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.startedAt + this.offset);
  }

  /** Beatstar / Guitar Hero miss feedback on real audio. */
  triggerMissDuck() {
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;
    const now = ctx.currentTime;

    if (this.leadGain) {
      // Two-stem mode: mute lead smoothly while backing band keeps grooving
      this.leadGain.gain.cancelScheduledValues(now);
      this.leadGain.gain.setValueAtTime(this.leadGain.gain.value, now);
      this.leadGain.gain.linearRampToValueAtTime(0.06, now + 0.05);
      return;
    }

    if (this.filter && this.mainGain) {
      // Single-track mode: brief underwater low-pass duck
      this.filter.frequency.cancelScheduledValues(now);
      this.filter.frequency.setValueAtTime(20000, now);
      this.filter.frequency.exponentialRampToValueAtTime(520, now + 0.05);
      this.filter.frequency.exponentialRampToValueAtTime(20000, now + 0.42);

      this.mainGain.gain.cancelScheduledValues(now);
      this.mainGain.gain.setValueAtTime(0.95, now);
      this.mainGain.gain.linearRampToValueAtTime(0.45, now + 0.05);
      this.mainGain.gain.linearRampToValueAtTime(0.95, now + 0.42);
    }
  }

  triggerHitRestore() {
    const ctx = this.ctx;
    if (!ctx || !this.playing || !this.leadGain) return;
    const now = ctx.currentTime;
    this.leadGain.gain.cancelScheduledValues(now);
    this.leadGain.gain.setValueAtTime(this.leadGain.gain.value, now);
    this.leadGain.gain.linearRampToValueAtTime(0.95, now + 0.04);
  }

  stop() {
    this.playing = false;
    for (const src of [this.mainSource, this.leadSource]) {
      if (src) {
        try {
          src.stop();
          src.disconnect();
        } catch {
          /* Already stopped. */
        }
      }
    }
    this.mainSource = null;
    this.leadSource = null;
    this.mainGain = null;
    this.leadGain = null;
    this.filter = null;
  }
}
