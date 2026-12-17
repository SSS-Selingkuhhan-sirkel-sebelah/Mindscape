/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, it } from 'bun:test';
import {
	AUTO_ADVANCE_DELAY_MS,
	CARD_QUESTIONS,
	createAutoAdvanceTimer,
	getFinishLabel,
	resolveBubbleAlign,
	toFormState,
	formatStepAnnouncement,
	formatStepLabel,
	getHistoryWindow,
	getNavigation,
	isCardComplete,
	nextStep,
	prevStep,
	resolveInitialPhase,
	shouldScheduleAutoAdvance,
	TOTAL_STEPS,
	transitionPhase
} from './checkinFlow.js';

/* Domain enumerasi penuh (design.md: Testing Strategy). */
const STEPS = [1, 2, 3];
const MOODS = [0, 1, 2, 3, 4, 5];
const BOOLS = [false, true];

/** Semua kombinasi `CardAnswers`: 6 mood x 2 energyAnswered x 2 sleepValid = 24. */
const ALL_ANSWERS = MOODS.flatMap((mood) =>
	BOOLS.flatMap((energyAnswered) =>
		BOOLS.map((sleepValid) => ({ mood, energyAnswered, sleepValid }))
	)
);

const moodSelected = (mood: number) => mood >= 1 && mood <= 5;

describe('checkinFlow: langkah, label, kelengkapan, auto-advance', () => {
	// Feature: checkin-card-flow, Property 1: Navigasi langkah tetap dalam batas dan konsisten
	// Validates: Requirements 1.1, 2.1, 2.2, 2.5, 2.7
	it('Property 1: nextStep/prevStep/getNavigation tetap dalam batas 1..3 dan konsisten', () => {
		expect(TOTAL_STEPS).toBe(3);
		for (const s of STEPS) {
			const n = nextStep(s);
			const p = prevStep(s);
			expect(n).toBeGreaterThanOrEqual(1);
			expect(n).toBeLessThanOrEqual(3);
			expect(p).toBeGreaterThanOrEqual(1);
			expect(p).toBeLessThanOrEqual(3);
			expect(n).toBe(s < 3 ? s + 1 : 3);
			expect(p).toBe(s > 1 ? s - 1 : 1);

			const nav = getNavigation(s);
			expect(nav.showBack).toBe(s > 1);
			expect(nav.showNext).toBe(s < 3);
			expect(nav.showFinish).toBe(s === 3);
		}
	});

	// Feature: checkin-card-flow, Property 2: Label dan pengumuman langkah sesuai nomor kartu
	// Validates: Requirements 1.4, 4.2
	it('Property 2: formatStepLabel dan formatStepAnnouncement sesuai nomor kartu', () => {
		for (const s of STEPS) {
			expect(formatStepLabel(s)).toBe(`${s}/3`);
			expect(formatStepAnnouncement(s)).toBe(`Langkah ${s} dari 3`);
		}
		expect(formatStepLabel(1)).toBe('1/3');
		expect(formatStepAnnouncement(3)).toBe('Langkah 3 dari 3');
	});

	// Feature: checkin-card-flow, Property 3: Kelengkapan kartu mengikuti jawaban
	// Validates: Requirements 2.4, 2.6, 2.8
	it('Property 3: isCardComplete mengikuti mood, sleepValid, dan Card 3 selalu lengkap', () => {
		expect(ALL_ANSWERS.length).toBe(24);
		for (const a of ALL_ANSWERS) {
			expect(isCardComplete(1, a)).toBe(moodSelected(a.mood));
			expect(isCardComplete(2, a)).toBe(a.sleepValid);
			expect(isCardComplete(3, a)).toBe(true);
		}
	});

	// Feature: checkin-card-flow, Property 4: Keputusan auto-advance
	// Validates: Requirements 3.1, 3.3, 3.6
	it('Property 4: shouldScheduleAutoAdvance true tepat di Card 1, bukan Update_Mode, mood 1..5, energi dijawab', () => {
		let trueCount = 0;
		for (const s of STEPS) {
			for (const a of ALL_ANSWERS) {
				for (const isUpdating of BOOLS) {
					const expected = s === 1 && !isUpdating && moodSelected(a.mood) && a.energyAnswered;
					const actual = shouldScheduleAutoAdvance(s, a, isUpdating);
					expect(actual).toBe(expected);
					if (isUpdating) expect(actual).toBe(false);
					if (actual) trueCount++;
				}
			}
		}
		// Card 1, tanpa update, mood 1..5 (5), energi dijawab, sleepValid bebas (2) = 10.
		expect(trueCount).toBe(10);
	});
});

/* Tugas 1.3 dan 1.4 menambahkan blok describe baru di bawah ini. */

const MODES = ['account', 'demo', 'guest'];
const PHASES = ['loading', 'flow', 'thanks'];
const EVENTS = ['saveSuccess', 'saveFailure', 'startUpdate', 'cancelUpdate'];

/** Semua kombinasi `PhaseInput`: 3 mode x 2 x 2 x 2 = 24. */
const ALL_PHASE_INPUTS = MODES.flatMap((mode) =>
	BOOLS.flatMap((serverLoaded) =>
		BOOLS.flatMap((hasServerToday) =>
			BOOLS.map((sessionDone) => ({ mode, serverLoaded, hasServerToday, sessionDone }))
		)
	)
);

/** Semua `FlowState`: 3 fase x 3 langkah x 2 isUpdating = 18. */
const ALL_FLOW_STATES = PHASES.flatMap((phase) =>
	STEPS.flatMap((step) => BOOLS.map((isUpdating) => ({ phase, step, isUpdating })))
);

describe('checkinFlow: fase dan jendela Riwayat', () => {
	// Feature: checkin-card-flow, Property 8: Fase awal ditentukan mode sesi
	// Validates: Requirements 7.1, 11.1, 11.2, 11.3, 11.5, 11.6, 11.11
	it('Property 8: resolveInitialPhase mengikuti mode, serverLoaded, hasServerToday, sessionDone', () => {
		expect(ALL_PHASE_INPUTS.length).toBe(24);
		for (const i of ALL_PHASE_INPUTS) {
			const actual = resolveInitialPhase(i);
			if (i.mode === 'account') {
				const expected = !i.serverLoaded ? 'loading' : i.hasServerToday ? 'thanks' : 'flow';
				expect(actual).toBe(expected);
			} else {
				expect(actual).toBe(i.sessionDone ? 'thanks' : 'flow');
				// Demo dan tamu tidak bergantung pada data server.
				for (const serverLoaded of BOOLS) {
					for (const hasServerToday of BOOLS) {
						expect(resolveInitialPhase({ ...i, serverLoaded, hasServerToday })).toBe(actual);
					}
				}
			}
		}
	});

	// Feature: checkin-card-flow, Property 9: Transisi fase
	// Validates: Requirements 7.1, 9.1, 9.5, 9.6, 13.2
	it('Property 9: transitionPhase menghasilkan state sesuai event', () => {
		expect(ALL_FLOW_STATES.length).toBe(18);
		for (const s of ALL_FLOW_STATES) {
			const snapshot = { ...s };
			for (const e of EVENTS) {
				const next = transitionPhase(s, e);
				switch (e) {
					case 'saveSuccess':
					case 'cancelUpdate':
						expect(next).toEqual({ phase: 'thanks', step: 1, isUpdating: false });
						break;
					case 'startUpdate':
						expect(next).toEqual({ phase: 'flow', step: 1, isUpdating: true });
						break;
					case 'saveFailure':
						expect(next).toBe(s);
						expect(next).toEqual(snapshot);
						break;
				}
				// Masukan tidak pernah dimutasi.
				expect(s).toEqual(snapshot);
			}
		}
	});

	// Feature: checkin-card-flow, Property 10: Jendela Riwayat mengikuti fase
	// Validates: Requirements 8.1, 8.2, 8.3, 8.4
	it('Property 10: getHistoryWindow terbuka 480 px hanya di fase thanks', () => {
		for (const phase of PHASES) {
			const expected =
				phase === 'thanks' ? { autoOpen: true, widthPx: 480 } : { autoOpen: false, widthPx: 430 };
			expect(getHistoryWindow(phase)).toEqual(expected);
		}
	});
});

/* ------------------------------ Tugas 1.4 ------------------------------ */

/** PRNG deterministik (mulberry32) dengan seed tetap agar sampel dapat diulang. */
function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Nilai level acak: null, NaN, pecahan, negatif, besar, atau bulat 1..5. */
function randomLevel(rand: () => number): number | null {
	const r = rand();
	if (r < 0.1) return null;
	if (r < 0.15) return NaN;
	if (r < 0.45) return Math.floor(rand() * 5) + 1;
	return (rand() - 0.5) * 200;
}

function expectedLevel(v: unknown): number {
	if (typeof v !== 'number' || !Number.isFinite(v)) return 3;
	return Math.min(5, Math.max(1, Math.round(v)));
}

function expectValidForm(f: {
	mood: number;
	energy: number;
	subjectiveStress: number;
	tags: unknown;
	note: unknown;
}) {
	for (const k of ['mood', 'energy', 'subjectiveStress']) {
		expect(Number.isInteger(f[k])).toBe(true);
		expect(f[k]).toBeGreaterThanOrEqual(1);
		expect(f[k]).toBeLessThanOrEqual(5);
	}
	expect(Array.isArray(f.tags)).toBe(true);
	expect(typeof f.note).toBe('string');
}

/** Fake timer manual: menyimpan callback tertunda dan memajukan waktu secara eksplisit. */
function createFakeTimers() {
	let now = 0;
	let nextId = 1;
	const pending = new Map<number, { fn: () => void; at: number }>();
	return {
		set(fn: () => void, ms: number) {
			const id = nextId++;
			pending.set(id, { fn, at: now + ms });
			return id;
		},
		clear(handle: number) {
			pending.delete(handle);
		},
		advance(ms: number) {
			now += ms;
			for (const [id, t] of [...pending].sort((a, b) => a[1].at - b[1].at)) {
				if (t.at <= now) {
					pending.delete(id);
					t.fn();
				}
			}
		},
		get size() {
			return pending.size;
		}
	};
}

describe('checkinFlow: bubble, pemetaan form, dan contoh', () => {
	// Feature: checkin-card-flow, Property 7: Perataan bubble menjaga bubble di dalam tepi
	// Validates: Requirements 6.6
	it('Property 7: resolveBubbleAlign start di kiri, end di kanan, center sisanya', () => {
		for (let total = 1; total <= 10; total++) {
			for (let i = 0; i < total; i++) {
				const expected =
					total > 1 && i === 0 ? 'start' : total > 1 && i === total - 1 ? 'end' : 'center';
				expect(resolveBubbleAlign(i, total)).toBe(expected);
			}
		}
	});

	// Feature: checkin-card-flow, Property 11: Pemetaan data tersimpan ke form selalu valid
	// Validates: Requirements 9.2
	it('Property 11: toFormState selalu menghasilkan level bulat 1..5, tags array, note string', () => {
		const rand = mulberry32(20240611);
		for (let n = 0; n < 200; n++) {
			const entry = {
				mood: randomLevel(rand),
				energy: randomLevel(rand),
				subjectiveStress: randomLevel(rand),
				tags: rand() < 0.3 ? null : ['kuliah', 'olahraga'].slice(0, Math.floor(rand() * 3)),
				note: rand() < 0.3 ? null : `catatan ${n}`
			};
			const f = toFormState(entry);
			expectValidForm(f);
			expect(f.mood).toBe(expectedLevel(entry.mood));
			expect(f.energy).toBe(expectedLevel(entry.energy));
			expect(f.subjectiveStress).toBe(expectedLevel(entry.subjectiveStress));
			expect(f.tags).toEqual(entry.tags ?? []);
			expect(f.note).toBe(entry.note ?? '');
		}

		// Kasus tepi.
		const edges: Array<[number | null, number]> = [
			[null, 3],
			[NaN, 3],
			[-4, 1],
			[0, 1],
			[5.7, 5],
			[99, 5]
		];
		for (const [v, want] of edges) {
			const f = toFormState({ mood: v, energy: v, subjectiveStress: v, tags: null, note: null });
			expectValidForm(f);
			expect(f).toEqual({ mood: want, energy: want, subjectiveStress: want, tags: [], note: '' });
		}
		const empty = toFormState(null);
		expectValidForm(empty);
		expect(empty).toEqual({ mood: 3, energy: 3, subjectiveStress: 3, tags: [], note: '' });
	});

	// Validates: Requirements 9.3
	it('getFinishLabel: "Perbarui" saat Update_Mode, "Selesai" selain itu', () => {
		expect(getFinishLabel(true)).toBe('Perbarui');
		expect(getFinishLabel(false)).toBe('Selesai');
	});

	// Validates: Requirements 1.2
	it('CARD_QUESTIONS sesuai susunan soal per kartu', () => {
		expect(CARD_QUESTIONS).toEqual({
			1: ['mood', 'energy'],
			2: ['stress', 'sleep'],
			3: ['tags', 'note']
		});
	});

	// Validates: Requirements 3.2, 3.5
	it('createAutoAdvanceTimer: dua schedule() berturut-turut hanya memicu onFire sekali', () => {
		const timers = createFakeTimers();
		let fired = 0;
		const t = createAutoAdvanceTimer(() => fired++, timers);
		t.schedule();
		t.schedule();
		expect(timers.size).toBe(1);
		timers.advance(AUTO_ADVANCE_DELAY_MS - 1);
		expect(fired).toBe(0);
		timers.advance(1);
		expect(fired).toBe(1);
		timers.advance(AUTO_ADVANCE_DELAY_MS * 4);
		expect(fired).toBe(1);
	});

	// Validates: Requirements 3.5
	it('createAutoAdvanceTimer: cancel() sebelum jeda berakhir mencegah onFire', () => {
		const timers = createFakeTimers();
		let fired = 0;
		const t = createAutoAdvanceTimer(() => fired++, timers);
		t.schedule();
		timers.advance(AUTO_ADVANCE_DELAY_MS - 100);
		t.cancel();
		expect(timers.size).toBe(0);
		timers.advance(AUTO_ADVANCE_DELAY_MS * 4);
		expect(fired).toBe(0);
	});
});
