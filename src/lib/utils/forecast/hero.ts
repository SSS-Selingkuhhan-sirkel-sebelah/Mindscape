/**
 * Ringkasan hero Papan_Pasang: satu kalimat utama, maksimal dua chip, progres hari
 * data, dan teks alternatif pembaca layar. Seluruh angka berasal dari Respons_Forecast
 * (atau IllustrationView bila Sumber_Data `illustration`) tanpa label keyakinan yang
 * dihitung lokal (Requirement 5.8).
 */
import type { ApiForecastResponse } from '../../api/mindscape.js';
import { formatIndonesianDate } from '../../mock/demo.js';
import type { DataSource } from './dataSource.js';
import {
	methodLabel,
	riskTone,
	riskZone,
	zoneLabel,
	zoneTone,
	toRiskPct,
	type RiskTone,
	type RiskZone
} from './risk.js';
import type { IllustrationView } from './illustration.js';

/** Batas jumlah hari data yang ditampilkan saat `?state=learning` (Requirement 2.5). */
export const QA_LEARNING_MAX_DAYS = 6;
/** Target minimal hari data sebelum proyeksi terbentuk (baseline 7 hari). */
export const BASELINE_TARGET_DAYS = 7;

export interface HeroSummary {
	source: DataSource;
	zone: RiskZone | null;
	tone: RiskTone;
	avgPct: number | null;
	peakPct: number | null;
	peakDate: string | null;
	/** formatIndonesianDate dari `peak_date`; null bila tanggal tidak valid. */
	peakDateLabel: string | null;
	/** Satu kalimat utama hero. */
	headline: string;
	/** `feedback.message` atau pesan bawaan (server-early); null untuk sumber lain. */
	message: string | null;
	/** Maksimal 2 highlight dari `feedback.highlights`. */
	highlights: string[];
	/** Maksimal 2 chip: label metode lalu "{dataDays} hari data". */
	chips: string[];
	/** max(data_days, feedback.available_days); dibatasi 6 saat `?state=learning`. */
	dataDays: number;
	/** max(7, dataDays + daysNeeded). */
	targetDays: number;
	/** days_needed ?? max(0, 7 − dataDays). */
	daysNeeded: number;
	/** Zona + rata-rata + puncak, atau progres hari saat belum ada ringkasan. */
	ariaLabel: string;
	isIllustration: boolean;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Bangun ringkasan hero untuk TideGauge.
 *
 * - Sumber `server` dengan `summary`: kalimat utama memuat tanggal puncak, Persen_Risiko
 *   puncak, dan Persen_Risiko rata-rata; zona/nada dari `summary.risk_level` dengan
 *   fallback ke zona rata-rata.
 * - Sumber `server-early`: `feedback.title`/`message` dan maksimal 2 highlight; tanpa
 *   feedback memakai pesan bawaan yang mengajak mengisi check-in hingga target hari.
 * - Sumber `illustration`: angka dari IllustrationView (selalu berlabel "Ilustrasi"
 *   di komponen lewat `isIllustration`).
 * - Bila `qaLearningDays` diberikan (parameter `?state=learning` aktif), jumlah hari
 *   data dibatasi maksimal 6: `min(forecast?.data_days ?? qaLearningDays, 6)`.
 * - `dataDays` memakai `max(data_days, feedback.available_days)` karena `data_days` server
 *   hanya menghitung hari yang sudah punya skor, sementara teks feedback memakai
 *   `available_days`. Tanpa ini hero bisa menulis "1 hari data sudah tercatat" di samping
 *   progres 0/7.
 */
export function buildHeroSummary(input: {
	source: DataSource;
	forecast: ApiForecastResponse | null;
	qaLearningDays?: number;
	illustration?: IllustrationView;
}): HeroSummary {
	const { source, forecast, illustration } = input;
	const isIllustration = source === 'illustration';

	// Server menghitung `data_days` hanya dari hari yang sudah punya skor harian, sedangkan
	// `feedback.available_days` mencakup semua hari tercatat (termasuk hari perilaku selama
	// baseline dipelajari) dan dipakai di teks feedback ("N hari data sudah tercatat").
	// Ambil yang terbesar agar angka progres sama dengan yang dibaca pengguna.
	const availableDays = forecast?.feedback?.available_days;
	const feedbackDays =
		typeof availableDays === 'number' && Number.isFinite(availableDays)
			? Math.max(0, availableDays)
			: 0;
	const rawDataDays = Math.max(
		0,
		forecast?.data_days ?? input.qaLearningDays ?? 0,
		feedbackDays
	);
	const dataDays =
		input.qaLearningDays !== undefined ? Math.min(rawDataDays, QA_LEARNING_MAX_DAYS) : rawDataDays;

	// `days_needed` dari server tetap dipakai apa adanya: itu sisa hari skor yang benar-benar
	// dibutuhkan model, sehingga target = dataDays + daysNeeded tidak pernah menjanjikan
	// proyeksi lebih cepat dari server.
	const daysNeeded =
		typeof forecast?.days_needed === 'number' && Number.isFinite(forecast.days_needed)
			? Math.max(0, forecast.days_needed)
			: Math.max(0, BASELINE_TARGET_DAYS - dataDays);
	const targetDays = Math.max(BASELINE_TARGET_DAYS, dataDays + daysNeeded);

	const summary = forecast?.summary ?? null;

	let zone: RiskZone | null = null;
	let avgPct: number | null = null;
	let peakPct: number | null = null;
	let peakDate: string | null = null;

	if (isIllustration && illustration) {
		avgPct = illustration.avgPct;
		peakPct = illustration.peakPct;
		peakDate = illustration.peakDate;
		zone = riskZone(avgPct);
	} else if (!isIllustration && summary) {
		avgPct = toRiskPct(summary.average_risk);
		peakPct = toRiskPct(summary.peak_risk);
		peakDate = typeof summary.peak_date === 'string' ? summary.peak_date : null;
		const level = summary.risk_level;
		zone =
			level === 'rendah' || level === 'sedang' || level === 'tinggi' ? level : riskZone(avgPct);
	}

	const tone: RiskTone =
		zone === null
			? 'ocean'
			: isIllustration
				? zoneTone(zone)
				: riskTone(summary?.risk_level, avgPct ?? 0);

	const peakDateLabel =
		peakDate !== null && ISO_DATE_RE.test(peakDate) ? formatIndonesianDate(peakDate) : null;

	const chips: string[] = [];
	if (!isIllustration) {
		const method = methodLabel(forecast?.method);
		if (method) chips.push(method);
		if (forecast !== null || input.qaLearningDays !== undefined) {
			chips.push(`${dataDays} hari data`);
		}
	}

	const feedback = forecast?.feedback ?? null;
	const highlights =
		source === 'server-early' && feedback
			? feedback.highlights.filter((item) => typeof item === 'string').slice(0, 2)
			: [];

	const fallbackEarlyHeadline = 'Proyeksi 7 hari sedang mempelajari pola pribadimu.';
	const fallbackEarlyMessage = `Isi check-in harian atau aktifkan Focus Room hingga ${targetDays} hari agar proyeksi terbentuk dari datamu sendiri.`;

	let headline: string;
	let message: string | null = null;

	if (zone !== null && avgPct !== null && peakPct !== null && peakDateLabel !== null) {
		headline = `Puncak beban burnout diproyeksikan pada ${peakDateLabel} di ${peakPct}%, dengan rata-rata 7 hari ${avgPct}%.`;
	} else if (source === 'server-early') {
		if (feedback) {
			headline = feedback.title;
			message = feedback.message;
		} else {
			headline = fallbackEarlyHeadline;
			message = fallbackEarlyMessage;
		}
	} else if (source === 'error') {
		headline = 'Prediksi 7 hari belum bisa dimuat dari server.';
	} else {
		headline = fallbackEarlyHeadline;
		message = fallbackEarlyMessage;
	}

	const ariaLabel =
		zone !== null && avgPct !== null && peakPct !== null
			? `Zona risiko ${zoneLabel(zone)}. Rata-rata 7 hari ${avgPct}%, puncak ${peakPct}%.`
			: `Proyeksi masih belajar: ${dataDays} dari ${targetDays} hari data terkumpul.`;

	return {
		source,
		zone,
		tone,
		avgPct,
		peakPct,
		peakDate,
		peakDateLabel,
		headline,
		message,
		highlights,
		chips,
		dataDays,
		targetDays,
		daysNeeded,
		ariaLabel,
		isIllustration
	};
}
