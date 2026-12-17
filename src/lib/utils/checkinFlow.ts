/**
 * Logika murni untuk alur check-in tiga kartu.
 * Tidak boleh mengimpor DOM, store, atau modul jaringan (Req 15.1, 15.3).
 */

export type CardStep = 1 | 2 | 3;
export type Phase = 'loading' | 'flow' | 'thanks';
export type SessionMode = 'account' | 'demo' | 'guest';

export const TOTAL_STEPS = 3;
export const AUTO_ADVANCE_DELAY_MS = 450;
export const HINT_AUTO_HIDE_MS = 2000;
export const HISTORY_WIDTH_DEFAULT_PX = 430;
export const HISTORY_WIDTH_THANKS_PX = 480;

/** Susunan soal per kartu (Req 1.2). */
export const CARD_QUESTIONS: Record<CardStep, readonly string[]> = {
	1: ['mood', 'energy'],
	2: ['stress', 'sleep'],
	3: ['tags', 'note']
};

export interface CardAnswers {
	/** 0 = belum dipilih, 1..5 = level terpilih. */
	mood: number;
	/** true bila user memilih Energi secara eksplisit. */
	energyAnswered: boolean;
	/** Hasil `sleepCalc.valid`. */
	sleepValid: boolean;
}

export interface PhaseInput {
	mode: SessionMode;
	serverLoaded: boolean;
	hasServerToday: boolean;
	sessionDone: boolean;
}

export interface FlowState {
	phase: Phase;
	step: CardStep;
	isUpdating: boolean;
}

export type FlowEvent = 'saveSuccess' | 'saveFailure' | 'startUpdate' | 'cancelUpdate';

export interface FormState {
	mood: number;
	energy: number;
	subjectiveStress: number;
	tags: string[];
	note: string;
}

/* ---------------------------------- Langkah --------------------------------- */

/** Membulatkan lalu membatasi ke 1..3. Nilai bukan angka menjadi 1. */
export function clampStep(n: number): CardStep {
	if (typeof n !== 'number' || !Number.isFinite(n)) return 1;
	return Math.min(TOTAL_STEPS, Math.max(1, Math.round(n))) as CardStep;
}

export function nextStep(step: CardStep): CardStep {
	return clampStep(step + 1);
}

export function prevStep(step: CardStep): CardStep {
	return clampStep(step - 1);
}

export function getNavigation(step: CardStep): {
	showBack: boolean;
	showNext: boolean;
	showFinish: boolean;
} {
	return {
		showBack: step > 1,
		showNext: step < TOTAL_STEPS,
		showFinish: step === TOTAL_STEPS
	};
}

/** "n/3" (Req 1.4). */
export function formatStepLabel(step: CardStep): string {
	return `${step}/${TOTAL_STEPS}`;
}

/** "Langkah n dari 3" (Req 4.2). */
export function formatStepAnnouncement(step: CardStep): string {
	return `Langkah ${step} dari ${TOTAL_STEPS}`;
}

/* ------------------------------- Kelengkapan -------------------------------- */

function isMoodSelected(mood: number): boolean {
	return typeof mood === 'number' && Number.isFinite(mood) && mood >= 1 && mood <= 5;
}

/** Card 1 butuh Mood, Card 2 butuh durasi tidur valid, Card 3 selalu lengkap (Req 2.4, 2.6, 2.8). */
export function isCardComplete(step: CardStep, a: CardAnswers): boolean {
	switch (step) {
		case 1:
			return isMoodSelected(a.mood);
		case 2:
			return a.sleepValid === true;
		case 3:
			return true;
		default:
			return false;
	}
}

/* ------------------------------- Auto-advance ------------------------------- */

/**
 * Auto-advance hanya di Card 1, di luar Update_Mode, dengan Mood dan Energi terisi (Req 3.1, 3.3, 3.6).
 * Fungsi ini dipanggil hanya dari pilihan Mood. Interaksi slider Energi tidak menjadwalkan
 * auto-advance (hanya membatalkannya), agar kartu tidak berpindah saat slider digeser.
 */
export function shouldScheduleAutoAdvance(
	step: CardStep,
	a: CardAnswers,
	isUpdating: boolean
): boolean {
	return step === 1 && !isUpdating && isMoodSelected(a.mood) && a.energyAnswered === true;
}

export interface AutoAdvanceTimers {
	set(fn: () => void, ms: number): unknown;
	/** Sintaks method (bivarian) agar timer palsu boleh mengetik handle-nya sendiri. */
	clear(handle: unknown): void;
}

const defaultTimers: AutoAdvanceTimers = {
	set: (fn, ms) => setTimeout(fn, ms),
	clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
};

/**
 * `schedule()` membatalkan timer sebelumnya lalu memasang yang baru.
 * `cancel()` membersihkan timer yang tertunda (Req 3.2, 3.5).
 */
export function createAutoAdvanceTimer(
	onFire: () => void,
	timers: AutoAdvanceTimers = defaultTimers,
	delayMs: number = AUTO_ADVANCE_DELAY_MS
): { schedule(): void; cancel(): void } {
	let handle: unknown = null;
	let pending = false;

	function cancel() {
		if (pending) {
			timers.clear(handle);
			handle = null;
			pending = false;
		}
	}

	function schedule() {
		cancel();
		pending = true;
		handle = timers.set(() => {
			handle = null;
			pending = false;
			onFire();
		}, delayMs);
	}

	return { schedule, cancel };
}

/* ---------------------------------- Fase ------------------------------------ */

export function resolveInitialPhase(i: PhaseInput): Phase {
	if (i.mode === 'account') {
		if (!i.serverLoaded) return 'loading';
		return i.hasServerToday ? 'thanks' : 'flow';
	}
	return i.sessionDone ? 'thanks' : 'flow';
}

export function transitionPhase(s: FlowState, e: FlowEvent): FlowState {
	switch (e) {
		case 'saveSuccess':
		case 'cancelUpdate':
			return { phase: 'thanks', step: 1, isUpdating: false };
		case 'startUpdate':
			return { phase: 'flow', step: 1, isUpdating: true };
		case 'saveFailure':
		default:
			return s;
	}
}

export function getHistoryWindow(phase: Phase): { autoOpen: boolean; widthPx: number } {
	return phase === 'thanks'
		? { autoOpen: true, widthPx: HISTORY_WIDTH_THANKS_PX }
		: { autoOpen: false, widthPx: HISTORY_WIDTH_DEFAULT_PX };
}

export function getFinishLabel(isUpdating: boolean): 'Selesai' | 'Perbarui' {
	return isUpdating ? 'Perbarui' : 'Selesai';
}

/* ---------------------------------- Bubble ---------------------------------- */

/** Opsi paling kiri rata kiri, paling kanan rata kanan, sisanya di tengah (Req 6.6). */
export function resolveBubbleAlign(index: number, total: number): 'start' | 'center' | 'end' {
	if (total <= 1) return 'center';
	if (index <= 0) return 'start';
	if (index >= total - 1) return 'end';
	return 'center';
}

/* ------------------------------ Pemetaan form ------------------------------- */

function toLevel(value: unknown, fallback: number): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
	return Math.min(5, Math.max(1, Math.round(value)));
}

/** Memetakan data tersimpan ke state form dengan nilai 1..5 yang valid (Req 9.2). */
export function toFormState(
	entry: {
		mood?: number | null;
		energy?: number | null;
		subjectiveStress?: number | null;
		tags?: readonly string[] | null;
		note?: string | null;
	} | null
): FormState {
	return {
		mood: toLevel(entry?.mood, 3),
		energy: toLevel(entry?.energy, 3),
		subjectiveStress: toLevel(entry?.subjectiveStress, 3),
		tags: Array.isArray(entry?.tags)
			? entry.tags.filter((t): t is string => typeof t === 'string')
			: [],
		note: typeof entry?.note === 'string' ? entry.note : ''
	};
}
