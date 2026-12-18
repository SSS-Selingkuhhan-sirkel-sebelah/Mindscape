/**
 * Pembentukan seri grafik untuk Grafik_Proyeksi: Seri_Konteks (skor stres harian dari
 * `/insights/today`) dan Seri_Proyeksi (beban burnout dari `/forecast`). Kedua seri adalah
 * metrik berbeda dan tidak pernah disambung menjadi satu garis.
 */
import { addIsoDays, formatShortDate } from '../../mock/demo.js';
import type { ApiForecastDay } from '../../api/mindscape.js';
import { riskZone, toRiskPct, type RiskZone } from './risk.js';

const DAY_MS = 86_400_000;
const CONTEXT_MAX_POINTS = 7;

/** Titik Seri_Konteks: skor stres harian 0..100. */
export interface ContextPoint {
	date: string;
	label: string;
	value: number;
}

/** Titik Seri_Proyeksi dengan pita kepercayaan; invarian `0 ≤ lower ≤ value ≤ upper ≤ 100`. */
export interface ProjectionPoint {
	date: string;
	label: string;
	value: number;
	lower: number;
	upper: number;
	zone: RiskZone;
}

export interface ChartSeries {
	context: ContextPoint[];
	projection: ProjectionPoint[];
	anchorDate: string | null;
}

/** Bilangan bulat 0..100 dari nilai mentah apa pun; non-terhingga menjadi 0. */
function clampScore(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.round(Math.min(100, Math.max(0, value)));
}

/** Awal hari UTC dalam milidetik untuk tanggal ISO `YYYY-MM-DD`; null bila tidak valid. */
function parseIsoDay(isoDate: string): number | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
	const [y, m, d] = isoDate.split('-').map(Number);
	const ms = Date.UTC(y, m - 1, d);
	return Number.isFinite(ms) ? ms : null;
}

/**
 * Label offset kalender target − anchor: `(Hari Ini)`, `(H+n)`, atau `(H-n)`.
 * Berbasis selisih hari kalender UTC agar bebas zona waktu. Mengembalikan '' bila
 * salah satu tanggal tidak valid.
 */
export function offsetLabel(targetIso: string, anchorIso: string | null): string {
	if (!anchorIso) return '';
	const target = parseIsoDay(targetIso);
	const anchor = parseIsoDay(anchorIso);
	if (target === null || anchor === null) return '';
	const days = Math.round((target - anchor) / DAY_MS);
	if (days === 0) return '(Hari Ini)';
	return days > 0 ? `(H+${days})` : `(H${days})`;
}

/**
 * Bentuk seri grafik dari `forecast[]` Respons_Forecast dan `trend[]` Respons_Insight.
 *
 * - `projection`: urut `target_date` naik; `value = toRiskPct(burnout_risk)`,
 *   `lower = min(toRiskPct(risk_lower), value)`, `upper = max(toRiskPct(risk_upper), value)`
 *   sehingga `lower ≤ value ≤ upper` selalu benar walaupun server mengirim pita yang
 *   tidak konsisten.
 * - `context`: hanya titik `stress_score` bilangan terhingga dengan tanggal sebelum titik
 *   proyeksi pertama (tanpa batas tanggal bila proyeksi kosong), urut naik, duplikat
 *   tanggal dibuang (yang terakhir menang), maksimal 7 titik terakhir, nilai dibulatkan
 *   dan dibatasi 0..100.
 * - `anchorDate`: `generatedOn` bila ada, jika tidak sehari sebelum titik proyeksi
 *   pertama, jika tidak `null`.
 */
export function buildChartSeries(
	forecast: ApiForecastDay[] | null | undefined,
	trend: Array<{ date: string; stress_score: number | null }> | null | undefined,
	generatedOn?: string | null
): ChartSeries {
	const projection: ProjectionPoint[] = (forecast ?? [])
		.filter(
			(day): day is ApiForecastDay =>
				day != null && typeof day.target_date === 'string' && day.target_date.length > 0
		)
		.slice()
		.sort((a, b) => (a.target_date < b.target_date ? -1 : a.target_date > b.target_date ? 1 : 0))
		.map((day) => {
			const value = toRiskPct(day.burnout_risk);
			const lower = Math.min(toRiskPct(day.risk_lower), value);
			const upper = Math.max(toRiskPct(day.risk_upper), value);
			return {
				date: day.target_date,
				label: formatShortDate(day.target_date),
				value,
				lower,
				upper,
				zone: riskZone(value)
			};
		});

	const firstProjectionDate = projection[0]?.date ?? null;

	const byDate = new Map<string, number>();
	for (const point of trend ?? []) {
		if (point == null || typeof point.date !== 'string') continue;
		const score = point.stress_score;
		if (typeof score !== 'number' || !Number.isFinite(score)) continue;
		if (firstProjectionDate !== null && point.date >= firstProjectionDate) continue;
		byDate.set(point.date, score);
	}

	const context: ContextPoint[] = [...byDate.entries()]
		.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
		.slice(-CONTEXT_MAX_POINTS)
		.map(([date, score]) => ({
			date,
			label: formatShortDate(date),
			value: clampScore(score)
		}));

	const anchorDate = generatedOn
		? generatedOn
		: firstProjectionDate !== null
			? addIsoDays(firstProjectionDate, -1)
			: null;

	return { context, projection, anchorDate };
}
