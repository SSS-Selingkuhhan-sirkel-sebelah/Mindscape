/**
 * Pemetaan `drivers[]` dari Respons_Forecast menjadi model tampilan Arus_Pendorong.
 * Setiap faktor ditampilkan dalam satuan aslinya (bukan dinormalisasi bersama):
 * stres /100, tidur jam pada skala 0–10, mood /5, fokus /100.
 */
import type { ApiForecastDriver } from '../../api/mindscape.js';
import { formatNumber } from '../format.js';
import type { RiskTone } from './risk.js';

export type DriverImpact = 'memberatkan' | 'meringankan' | 'netral';

export interface DriverScale {
	max: number;
	unit: string;
	decimals: number;
	higherIsWorse: boolean;
}

export const DRIVER_SCALES: Record<string, DriverScale> = {
	stress_score: { max: 100, unit: '/100', decimals: 0, higherIsWorse: true },
	sleep_hours: { max: 10, unit: ' jam', decimals: 1, higherIsWorse: false },
	mood_avg: { max: 5, unit: '/5', decimals: 1, higherIsWorse: false },
	focus_score: { max: 100, unit: '/100', decimals: 0, higherIsWorse: false }
};

const DEFAULT_DECIMALS = 1;

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/**
 * Klasifikasi Dampak_Driver:
 * - `stabil` atau faktor tak dikenal → `netral`
 * - `memberatkan` bila arah gerak memperburuk (stres naik, atau tidur/mood/fokus turun)
 * - selain itu `meringankan`
 */
export function driverImpact(factor: string, direction: 'naik' | 'turun' | 'stabil'): DriverImpact {
	const scale = DRIVER_SCALES[factor];
	if (!scale || direction === 'stabil') return 'netral';
	return (direction === 'naik') === scale.higherIsWorse ? 'memberatkan' : 'meringankan';
}

export interface DriverView {
	id: string;
	label: string;
	factor: string;
	/** Nilai dalam satuan faktor, mis. "6,2 jam", "72/100". */
	valueText: string;
	/** clamp(value / max × 100, 0, 100); faktor tak dikenal → clamp(value, 0, 100). */
	meterPct: number;
	/** Delta bertanda dalam satuan faktor, mis. "−1,3 jam"; null bila delta tidak terhingga. */
	deltaText: string | null;
	arrow: 'up' | 'down' | 'flat';
	impact: DriverImpact;
	/** memberatkan→amber, meringankan→teal, netral→ocean. */
	tone: RiskTone;
	impactLabel: string;
}

const IMPACT_TONES: Record<DriverImpact, RiskTone> = {
	memberatkan: 'amber',
	meringankan: 'teal',
	netral: 'ocean'
};

const IMPACT_LABELS: Record<DriverImpact, string> = {
	memberatkan: 'Memberatkan',
	meringankan: 'Meringankan',
	netral: 'Netral'
};

const DIRECTION_ARROWS: Record<ApiForecastDriver['direction'], DriverView['arrow']> = {
	naik: 'up',
	turun: 'down',
	stabil: 'flat'
};

function mapDriver(driver: ApiForecastDriver): DriverView {
	const scale = DRIVER_SCALES[driver.factor];
	const decimals = scale?.decimals ?? DEFAULT_DECIMALS;
	const unit = scale?.unit ?? '';
	const value = Number.isFinite(driver.value) ? driver.value : 0;
	const impact = driverImpact(driver.factor, driver.direction);

	let deltaText: string | null = null;
	if (typeof driver.delta === 'number' && Number.isFinite(driver.delta)) {
		const sign = driver.delta > 0 ? '+' : driver.delta < 0 ? '−' : '';
		deltaText = `${sign}${formatNumber(Math.abs(driver.delta), decimals)}${unit}`;
	}

	return {
		id: driver.factor,
		label: driver.label,
		factor: driver.factor,
		valueText: `${formatNumber(value, decimals)}${unit}`,
		meterPct: scale ? clamp((value / scale.max) * 100, 0, 100) : clamp(value, 0, 100),
		deltaText,
		arrow: DIRECTION_ARROWS[driver.direction] ?? 'flat',
		impact,
		tone: IMPACT_TONES[impact],
		impactLabel: IMPACT_LABELS[impact]
	};
}

export function mapDrivers(drivers: ApiForecastDriver[] | null | undefined): DriverView[] {
	return (drivers ?? []).map(mapDriver);
}
