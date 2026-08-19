import { OpportunityCandidate } from '../types/sentinel';

class AlertEngine {
  private lastAlertTimestamp = 0;
  private lastAlertCandidateId = '';
  private cooldownMs = 30000; // 30 seconds cooldown for same candidate
  private isSoundEnabled = true;
  private audioContext: AudioContext | null = null;

  public setSoundEnabled(enabled: boolean) {
    this.isSoundEnabled = enabled;
  }

  public shouldTriggerAlert(candidate: OpportunityCandidate | null): boolean {
    if (!candidate) return false;
    if (candidate.signalState !== 'STRONG' && candidate.signalState !== 'VALID') return false;
    if (candidate.selectedEntryDigit === null) return false;
    if (candidate.dangerScore > 50) return false;

    const now = Date.now();
    const isSameCandidate = this.lastAlertCandidateId === candidate.id;
    if (isSameCandidate && (now - this.lastAlertTimestamp < this.cooldownMs)) {
      return false;
    }

    // Trigger alert!
    this.lastAlertTimestamp = now;
    this.lastAlertCandidateId = candidate.id;
    this.playAlertSound();
    return true;
  }

  public playAlertSound() {
    if (!this.isSoundEnabled) return;

    try {
      if (!this.audioContext) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) this.audioContext = new AudioCtx();
      }

      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }

      if (this.audioContext) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        // Elegant double-tone chime (880Hz -> 1320Hz)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, now);
        gain1.gain.setValueAtTime(0.15, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.35);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1320, now + 0.12);
        gain2.gain.setValueAtTime(0.2, now + 0.12);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.12);
        osc2.stop(now + 0.5);
      }
    } catch (e) {
      console.warn('AudioContext alert playback error:', e);
    }
  }
}

export const alertEngine = new AlertEngine();
