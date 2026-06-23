/**
 * Web Audio API synthesizer for classic 8-bit arcade gameplay sound effects.
 */

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;

  private initCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  setMute(muted: boolean) {
    this.isMuted = muted;
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  private playTone(
    frequency: number,
    type: OscillatorType,
    duration: number,
    volume: number = 0.1,
    slideTarget?: number
  ) {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      
      // Resume if suspended (browser security blocks autoplay)
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch((err) => {
          console.warn("AudioContext resume blocked by browser user gesture policy.");
        });
      }

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
      
      if (slideTarget) {
        osc.frequency.exponentialRampToValueAtTime(
          slideTarget,
          this.ctx.currentTime + duration
        );
      }

      gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
      // Soft release
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        this.ctx.currentTime + duration
      );

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio Context error:", e);
    }
  }

  playMove() {
    // A clean, high-pitched 8-bit blip
    this.playTone(350, "triangle", 0.08, 0.15, 600);
  }

  playCapture() {
    // Two rapid blips in descending order for "punchy" feedback
    this.playTone(450, "square", 0.05, 0.12, 110);
    setTimeout(() => {
      this.playTone(280, "sawtooth", 0.1, 0.08, 80);
    }, 50);
  }

  playCheck() {
    // Double beep for alarm check state
    this.playTone(660, "square", 0.08, 0.12);
    setTimeout(() => {
      this.playTone(660, "square", 0.08, 0.12);
    }, 120);
  }

  playError() {
    // Low buzzer block
    this.playTone(150, "sawtooth", 0.15, 0.15);
  }

  playWin() {
    // Classic major arpeggio fanfare!
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C4 -> E4 -> G4 -> C5 -> E5 -> G5 -> C6
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playTone(freq, "square", 0.12, 0.08);
      }, index * 100);
    });
  }

  playLose() {
    // Disappointed sliding down
    this.playTone(400, "square", 0.25, 0.12, 100);
    setTimeout(() => {
      this.playTone(180, "sawtooth", 0.4, 0.12, 50);
    }, 200);
  }

  playSpell() {
    // Elegant ascending magical arpeggio
    const notes = [330, 440, 554, 659, 880];
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playTone(freq, "triangle", 0.12, 0.08, freq * 1.3);
      }, index * 60);
    });
  }

  playExplosion() {
    // Deep square-noise style rumble of a fireball blast
    this.playTone(280, "sawtooth", 0.35, 0.18, 40);
    setTimeout(() => {
      this.playTone(180, "sawtooth", 0.25, 0.12, 30);
    }, 100);
  }

  playTeleport() {
    // High-pitched warp synthesizer action
    this.playTone(220, "sine", 0.4, 0.12, 1100);
  }
}

export const sfx = new SoundEffectsEngine();
export default sfx;
