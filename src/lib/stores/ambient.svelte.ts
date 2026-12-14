/**
 * Mesin suara ambient sintetis (0 KB aset audio) menggunakan Web Audio API.
 * Hanya aktif saat pengguna menekan tombol; selalu fade-in/out halus.
 */
export type AmbientPreset = 'rain' | 'ocean' | 'brown';

export const AMBIENT_PRESETS: Array<{ id: AmbientPreset; label: string; desc: string }> = [
	{ id: 'rain', label: 'Hujan lembut', desc: 'Rintik tenang untuk fokus stabil' },
	{ id: 'ocean', label: 'Ombak pelan', desc: 'Alunan ombak 8 detik seirama napas' },
	{ id: 'brown', label: 'Ruang hening', desc: 'Derau hangat rendah peredam distraksi' }
];

class AmbientSoundStore {
	playing = $state(false);
	preset = $state<AmbientPreset>('ocean');
	volume = $state(0.35);

	#ctx: AudioContext | null = null;
	#master: GainNode | null = null;
	#source: AudioBufferSourceNode | null = null;
	#lfo: OscillatorNode | null = null;
	#lfoGain: GainNode | null = null;

	#ensureContext(): AudioContext | null {
		if (typeof window === 'undefined') return null;
		const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return null;
		if (!this.#ctx) {
			this.#ctx = new AudioCtx();
		}
		if (this.#ctx.state === 'suspended') {
			void this.#ctx.resume();
		}
		return this.#ctx;
	}

	#createNoiseBuffer(ctx: AudioContext, kind: AmbientPreset): AudioBuffer {
		const seconds = 4;
		const length = ctx.sampleRate * seconds;
		const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

		for (let ch = 0; ch < 2; ch++) {
			const out = buffer.getChannelData(ch);
			if (kind === 'rain') {
				// Pink noise halus (Paul Kellet) untuk suara hujan lembut
				let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
				for (let i = 0; i < length; i++) {
					const white = Math.random() * 2 - 1;
					b0 = 0.99886 * b0 + white * 0.0555179;
					b1 = 0.99332 * b1 + white * 0.0750759;
					b2 = 0.96900 * b2 + white * 0.1538520;
					b3 = 0.86650 * b3 + white * 0.3104856;
					b4 = 0.55000 * b4 + white * 0.5329522;
					b5 = -0.7616 * b5 - white * 0.0168980;
					out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
					b6 = white * 0.115926;
				}
			} else {
				// Brown noise lembut untuk ombak & ruang hening
				let lastOut = 0;
				for (let i = 0; i < length; i++) {
					const white = Math.random() * 2 - 1;
					lastOut = (lastOut + 0.02 * white) / 1.02;
					out[i] = lastOut * 2.2;
				}
			}
		}
		return buffer;
	}

	#teardownNodes() {
		try {
			this.#source?.stop();
			this.#source?.disconnect();
			this.#lfo?.stop();
			this.#lfo?.disconnect();
			this.#lfoGain?.disconnect();
			this.#master?.disconnect();
		} catch {
			// Abaikan jika node sudah berhenti.
		}
		this.#source = null;
		this.#lfo = null;
		this.#lfoGain = null;
		this.#master = null;
	}

	#startGraph(preset: AmbientPreset) {
		const ctx = this.#ensureContext();
		if (!ctx) return;

		this.#teardownNodes();

		const src = ctx.createBufferSource();
		src.buffer = this.#createNoiseBuffer(ctx, preset);
		src.loop = true;

		const filter = ctx.createBiquadFilter();
		if (preset === 'rain') {
			filter.type = 'bandpass';
			filter.frequency.value = 1150;
			filter.Q.value = 0.45;
		} else if (preset === 'ocean') {
			filter.type = 'lowpass';
			filter.frequency.value = 460;
		} else {
			filter.type = 'lowpass';
			filter.frequency.value = 320;
		}

		const master = ctx.createGain();
		const now = ctx.currentTime;
		master.gain.setValueAtTime(0.0001, now);
		master.gain.linearRampToValueAtTime(Math.max(0.01, this.volume * 0.45), now + 0.55);

		src.connect(filter);

		if (preset === 'ocean') {
			// Modulasi ombak pelan ~8 detik per siklus
			const waveGain = ctx.createGain();
			waveGain.gain.value = 0.72;
			const lfo = ctx.createOscillator();
			lfo.type = 'sine';
			lfo.frequency.value = 0.12;
			const lfoGain = ctx.createGain();
			lfoGain.gain.value = 0.28;
			lfo.connect(lfoGain);
			lfoGain.connect(waveGain.gain);
			filter.connect(waveGain);
			waveGain.connect(master);
			lfo.start();
			this.#lfo = lfo;
			this.#lfoGain = lfoGain;
		} else {
			filter.connect(master);
		}

		master.connect(ctx.destination);
		src.start();

		this.#source = src;
		this.#master = master;
	}

	play(preset?: AmbientPreset) {
		if (preset) this.preset = preset;
		this.playing = true;
		this.#startGraph(this.preset);
	}

	stop() {
		if (!this.playing) return;
		this.playing = false;
		if (this.#ctx && this.#master) {
			const now = this.#ctx.currentTime;
			this.#master.gain.cancelScheduledValues(now);
			this.#master.gain.setValueAtTime(this.#master.gain.value, now);
			this.#master.gain.linearRampToValueAtTime(0.0001, now + 0.35);
			const refMaster = this.#master;
			setTimeout(() => {
				if (!this.playing && this.#master === refMaster) {
					this.#teardownNodes();
				}
			}, 380);
		} else {
			this.#teardownNodes();
		}
	}

	toggle(preset?: AmbientPreset) {
		if (preset && preset !== this.preset && this.playing) {
			this.play(preset);
			return;
		}
		if (this.playing) this.stop();
		else this.play(preset);
	}

	selectPreset(preset: AmbientPreset) {
		this.preset = preset;
		if (this.playing) {
			this.#startGraph(preset);
		} else {
			this.play(preset);
		}
	}

	setVolume(next: number) {
		this.volume = Math.max(0.05, Math.min(1, next));
		if (this.#ctx && this.#master && this.playing) {
			this.#master.gain.setTargetAtTime(this.volume * 0.45, this.#ctx.currentTime, 0.08);
		}
	}
}

export const ambient = new AmbientSoundStore();
