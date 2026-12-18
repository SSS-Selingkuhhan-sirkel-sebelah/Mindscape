/**
 * Generator fast-check bersama untuk test modul `src/lib/utils/forecast/`.
 * File ini hanya dipakai oleh test (bukan `*.test.ts`, sehingga tidak dijalankan sendiri oleh `bun test`).
 */
import * as fc from 'fast-check';
import type {
	ApiForecastDay,
	ApiForecastDriver,
	ApiForecastFeedback,
	ApiForecastPreventionStep,
	ApiForecastResponse
} from '#lib/api/mindscape.js';
import type { QuestItem, QuestStatus } from '#lib/api/coach.js';

const DAY_MS = 86_400_000;
const MIN_DATE_MS = Date.UTC(2024, 0, 1);
const MAX_DAY_OFFSET = Math.round((Date.UTC(2027, 11, 31) - MIN_DATE_MS) / DAY_MS);

/** Tanggal kalender `YYYY-MM-DD` dalam rentang 2024-01-01..2027-12-31 (berbasis UTC, bebas zona waktu). */
export const arbIsoDate: fc.Arbitrary<string> = fc
	.integer({ min: 0, max: MAX_DAY_OFFSET })
	.map((n) => new Date(MIN_DATE_MS + n * DAY_MS).toISOString().slice(0, 10));

/** Nilai risiko mentah: sebagian besar di sekitar 0..1, termasuk di luar rentang, NaN, dan ±Infinity. */
export const arbRiskValue: fc.Arbitrary<number> = fc.oneof(
	{ weight: 8, arbitrary: fc.double({ min: -0.5, max: 1.5, noNaN: true }) },
	{ weight: 1, arbitrary: fc.constant(Number.NaN) },
	{ weight: 1, arbitrary: fc.constantFrom(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY) }
);

export const arbForecastDay: fc.Arbitrary<ApiForecastDay> = fc.record({
	target_date: arbIsoDate,
	burnout_risk: arbRiskValue,
	risk_lower: arbRiskValue,
	risk_upper: arbRiskValue
});

/** Titik `trend[]` dari `/insights/today`: `stress_score` null, NaN, atau −20..140. */
export const arbTrendPoint: fc.Arbitrary<{ date: string; stress_score: number | null }> = fc.record(
	{
		date: arbIsoDate,
		stress_score: fc.oneof(
			{ weight: 1, arbitrary: fc.constant(null) },
			{ weight: 1, arbitrary: fc.constant(Number.NaN) },
			{ weight: 6, arbitrary: fc.double({ min: -20, max: 140, noNaN: true }) }
		)
	}
);

export const KNOWN_DRIVER_FACTORS = [
	'stress_score',
	'sleep_hours',
	'mood_avg',
	'focus_score'
] as const;

export const arbDriverDirection: fc.Arbitrary<ApiForecastDriver['direction']> = fc.constantFrom(
	'naik',
	'turun',
	'stabil'
);

/** Faktor dari kontrak server atau string acak (faktor tak dikenal). */
export const arbDriverFactor: fc.Arbitrary<string> = fc.oneof(
	{ weight: 4, arbitrary: fc.constantFrom(...KNOWN_DRIVER_FACTORS) },
	{ weight: 1, arbitrary: fc.string({ maxLength: 12 }) }
);

export const arbDriver: fc.Arbitrary<ApiForecastDriver> = fc.record(
	{
		factor: arbDriverFactor,
		label: fc.string({ minLength: 1, maxLength: 24 }),
		direction: arbDriverDirection,
		value: fc.double({ min: -20, max: 140, noNaN: true }),
		delta: fc.oneof(
			fc.constant(null),
			fc.constant(Number.NaN),
			fc.double({ min: -50, max: 50, noNaN: true })
		)
	},
	{ requiredKeys: ['factor', 'label', 'direction', 'value'] }
);

const arbFeedback: fc.Arbitrary<ApiForecastFeedback> = fc.record({
	code: fc.string({ maxLength: 16 }),
	title: fc.string({ maxLength: 40 }),
	message: fc.string({ maxLength: 80 }),
	available_days: fc.integer({ min: 0, max: 60 }),
	highlights: fc.array(fc.string({ maxLength: 40 }), { maxLength: 5 })
});

const arbPreventionStep: fc.Arbitrary<ApiForecastPreventionStep> = fc.record({
	id: fc.string({ minLength: 1, maxLength: 12 }),
	title: fc.string({ maxLength: 40 }),
	reason: fc.string({ maxLength: 80 })
});

const arbSummary: fc.Arbitrary<NonNullable<ApiForecastResponse['summary']>> = fc.record({
	average_risk: fc.double({ min: 0, max: 1, noNaN: true }),
	peak_risk: fc.double({ min: 0, max: 1, noNaN: true }),
	peak_date: arbIsoDate,
	direction: fc.constantFrom('naik', 'turun', 'stabil'),
	risk_level: fc.constantFrom('rendah', 'sedang', 'tinggi')
});

/** Respons `/forecast` dengan status acak; setiap field opsional bisa hadir atau hilang. */
export const arbForecastResponse: fc.Arbitrary<ApiForecastResponse> = fc.record(
	{
		status: fc.constantFrom('belum_ada_data', 'belum_cukup_data', 'siap'),
		generated_on: arbIsoDate,
		method: fc.oneof(fc.constantFrom('linear', 'holt_winters'), fc.string({ maxLength: 12 })),
		data_days: fc.integer({ min: 0, max: 60 }),
		days_needed: fc.integer({ min: 0, max: 14 }),
		horizon_days: fc.constant(7),
		window_days: fc.integer({ min: 7, max: 60 }),
		summary: fc.option(arbSummary, { nil: null }),
		feedback: fc.option(arbFeedback, { nil: null }),
		drivers: fc.array(arbDriver, { maxLength: 5 }),
		prevention_steps: fc.uniqueArray(arbPreventionStep, { maxLength: 4, selector: (s) => s.id }),
		forecast: fc.array(arbForecastDay, { maxLength: 7 }),
		residual_std: fc.double({ min: 0, max: 1, noNaN: true }),
		backtest_mae: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null }),
		backtest_days: fc.integer({ min: 0, max: 30 }),
		disclaimer: fc.string({ maxLength: 80 })
	},
	{ requiredKeys: ['status', 'data_days', 'drivers', 'forecast'] }
);

export const arbQuestStatus: fc.Arbitrary<QuestStatus> = fc.constantFrom(
	'offered',
	'shown',
	'pending',
	'started',
	'later',
	'skipped',
	'done'
);

export const arbQuest: fc.Arbitrary<QuestItem> = fc.record(
	{
		logId: fc.string({ minLength: 1, maxLength: 12 }),
		title: fc.string({ maxLength: 40 }),
		duration: fc.string({ maxLength: 10 }),
		reason: fc.string({ maxLength: 60 }),
		status: arbQuestStatus,
		category: fc.string({ maxLength: 12 }),
		conditionCode: fc.string({ maxLength: 12 })
	},
	{ requiredKeys: ['logId', 'title', 'duration', 'reason', 'status'] }
);

/** 0..5 quest dengan `logId` unik. */
export const arbQuestList: fc.Arbitrary<QuestItem[]> = fc.uniqueArray(arbQuest, {
	maxLength: 5,
	selector: (q) => q.logId
});

/** Bentuk minimum localStorage yang dipakai modul penyimpanan langkah. */
export interface TestKeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

/** Storage berbasis `Map` untuk test round-trip. */
export function memoryStorage(initial?: Record<string, string>): TestKeyValueStorage & {
	readonly data: Map<string, string>;
} {
	const data = new Map<string, string>(Object.entries(initial ?? {}));
	return {
		data,
		getItem: (key) => (data.has(key) ? (data.get(key) as string) : null),
		setItem: (key, value) => {
			data.set(key, String(value));
		}
	};
}

/** Storage yang selalu melempar (mis. akses localStorage diblokir browser). */
export function throwingStorage(): TestKeyValueStorage {
	return {
		getItem: () => {
			throw new Error('SecurityError: localStorage tidak dapat diakses');
		},
		setItem: () => {
			throw new Error('SecurityError: localStorage tidak dapat diakses');
		}
	};
}

/** Storage yang bisa dibaca tetapi melempar saat menulis (mis. kuota penuh). */
export function quotaExceededStorage(initial?: Record<string, string>): TestKeyValueStorage {
	const base = memoryStorage(initial);
	return {
		getItem: (key) => base.getItem(key),
		setItem: () => {
			throw new Error('QuotaExceededError: kuota localStorage penuh');
		}
	};
}
