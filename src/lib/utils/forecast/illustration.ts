/**
 * Adaptor Ilustrasi: satu-satunya modul yang mengimpor `buildForecastPreview` dari
 * `src/lib/mock/should.ts`. Data contoh dipetakan ke struktur yang sama dengan data
 * server (ChartSeries, DriverView[], ApiForecastPreventionStep[]) sehingga komponen
 * presentasi tidak bercabang per sumber. Label "Ilustrasi" ditampilkan oleh komponen
 * lewat prop `isIllustration` (Requirement 2.7).
 */
import { buildForecastPreview } from '../../mock/should.js';
import type { ApiForecastDriver, ApiForecastPreventionStep } from '../../api/mindscape.js';
import { riskZone } from './risk.js';
import { mapDrivers, type DriverView } from './drivers.js';
import type { ChartSeries, ContextPoint, ProjectionPoint } from './chartSeries.js';

export interface IllustrationView {
	series: ChartSeries;
	avgPct: number;
	peakPct: number;
	peakDate: string;
	drivers: DriverView[];
	steps: ApiForecastPreventionStep[];
}

/** Bilangan bulat 0..100 dari nilai contoh; non-terhingga menjadi 0. */
function clampPct(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.round(Math.min(100, Math.max(0, value)));
}

/**
 * Driver contoh dalam bentuk kontrak server agar diformat oleh `mapDrivers` yang sama
 * dengan data asli. Label dan angka mengikuti DEMO_DRIVERS di `mock/should.ts`:
 * defisit tidur dan tren stres memberatkan, fragmentasi perhatian netral (faktor di
 * luar kontrak `DRIVER_SCALES`).
 */
const ILLUSTRATION_DRIVERS: ApiForecastDriver[] = [
	{
		factor: 'sleep_hours',
		label: 'Defisit tidur kumulatif',
		direction: 'turun',
		value: 5.5,
		delta: -1.5
	},
	{
		factor: 'tab_switch_count',
		label: 'Fragmentasi perhatian siang hari',
		direction: 'naik',
		value: 12,
		delta: 7
	},
	{
		factor: 'stress_score',
		label: 'Tren skor stres 5 hari naik bertahap',
		direction: 'naik',
		value: 72,
		delta: 13
	}
];

/** Langkah contoh Penahan_Gelombang untuk tampilan Ilustrasi. */
const ILLUSTRATION_STEPS: ApiForecastPreventionStep[] = [
	{
		id: 'il-sleep',
		title: 'Tidur 30 menit lebih awal malam ini',
		reason: 'Defisit tidur kumulatif adalah pendorong terbesar proyeksi contoh ini.'
	},
	{
		id: 'il-focus',
		title: 'Jeda layar 5 menit setiap 45 menit fokus',
		reason: 'Fragmentasi perhatian siang hari ikut menaikkan beban proyeksi.'
	},
	{
		id: 'il-refleksi',
		title: 'Sisihkan 10 menit refleksi sebelum hari puncak',
		reason: 'Membantu menahan tren stres sebelum puncak proyeksi tiba.'
	}
];

/**
 * Bangun model tampilan Ilustrasi dari `buildForecastPreview(anchorDate)`.
 * Nilai preview sudah dalam persen 0..100 sehingga tidak melewati `toRiskPct`;
 * invarian `lower ≤ value ≤ upper` ditegakkan seperti di `buildChartSeries`.
 */
export function buildIllustrationView(anchorDate: string): IllustrationView {
	const preview = buildForecastPreview(anchorDate);

	const context: ContextPoint[] = preview.points
		.filter((point) => point.kind === 'actual')
		.map((point) => ({ date: point.date, label: point.label, value: clampPct(point.value) }));

	const projection: ProjectionPoint[] = preview.points
		.filter((point) => point.kind === 'forecast')
		.map((point) => {
			const value = clampPct(point.value);
			return {
				date: point.date,
				label: point.label,
				value,
				lower: Math.min(clampPct(point.lower ?? value), value),
				upper: Math.max(clampPct(point.upper ?? value), value),
				zone: riskZone(value)
			};
		});

	return {
		series: { context, projection, anchorDate: preview.anchorDate },
		avgPct: clampPct(preview.riskPct),
		peakPct: clampPct(preview.peakScore),
		peakDate: preview.peakDate,
		drivers: mapDrivers(ILLUSTRATION_DRIVERS),
		steps: ILLUSTRATION_STEPS.map((step) => ({ ...step }))
	};
}
