/**
 * Disalin dari services/forecast_engine.go (BackendMindScape):
 * rata-rata risiko < 0.33 → rendah, < 0.66 → sedang, selain itu tinggi.
 */
export const RISK_LOW = 33;
export const RISK_HIGH = 66;

export type RiskZone = 'rendah' | 'sedang' | 'tinggi';
export type RiskTone = 'teal' | 'ocean' | 'amber';

/**
 * Konversi Nilai_Risiko 0..1 menjadi Persen_Risiko bilangan bulat 0..100.
 * Nilai non-terhingga atau bukan bilangan menjadi 0; di luar 0..1 dibatasi.
 */
export function toRiskPct(value: unknown): number {
	const v = typeof value === 'number' ? value : NaN;
	if (!Number.isFinite(v)) return 0;
	return Math.round(Math.min(1, Math.max(0, v)) * 100);
}

/** Partisi total: pct < 33 rendah, 33 ≤ pct < 66 sedang, pct ≥ 66 tinggi. */
export function riskZone(pct: number): RiskZone {
	if (pct < RISK_LOW) return 'rendah';
	if (pct < RISK_HIGH) return 'sedang';
	return 'tinggi';
}

export function zoneTone(zone: RiskZone): RiskTone {
	switch (zone) {
		case 'rendah':
			return 'teal';
		case 'sedang':
			return 'ocean';
		case 'tinggi':
			return 'amber';
	}
}

/** Label zona dalam bahasa Indonesia (huruf kapital di awal). */
export function zoneLabel(zone: RiskZone): string {
	switch (zone) {
		case 'rendah':
			return 'Rendah';
		case 'sedang':
			return 'Sedang';
		case 'tinggi':
			return 'Tinggi';
	}
}

/** Nada dari summary.risk_level; fallback ke riskZone(avgPct) bila level tidak dikenal. */
export function riskTone(level: string | null | undefined, avgPct: number): RiskTone {
	if (level === 'rendah' || level === 'sedang' || level === 'tinggi') {
		return zoneTone(level);
	}
	return zoneTone(riskZone(avgPct));
}

/** 'linear' → 'Regresi linear', 'holt_winters' → 'Holt-Winters musiman 7 hari', lainnya → null. */
export function methodLabel(method: string | null | undefined): string | null {
	switch (method) {
		case 'linear':
			return 'Regresi linear';
		case 'holt_winters':
			return 'Holt-Winters musiman 7 hari';
		default:
			return null;
	}
}
