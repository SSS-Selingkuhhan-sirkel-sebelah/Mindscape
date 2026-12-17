import {
	addIsoDays,
	DEMO_30_DAYS,
	DEMO_TODAY,
	formatShortDate,
	getCurrentCalendarDate
} from './demo.js';

export interface ForecastPoint {
	date: string;
	label: string;
	kind: 'actual' | 'forecast';
	value: number;
	lower?: number;
	upper?: number;
}

const FORECAST_OFFSETS: ReadonlyArray<
	readonly [offset: number, value: number, lower: number, upper: number]
> = [
	[1, 74, 68, 80],
	[2, 76, 69, 83],
	[3, 77, 69, 85],
	[4, 75, 66, 84],
	[5, 73, 63, 83],
	[6, 69, 58, 80],
	[7, 66, 54, 78]
];

const DEMO_DRIVERS = [
	{
		id: 'd-sleep',
		label: 'Defisit tidur kumulatif',
		weight: '42%',
		detail: 'Rata-rata tidur 3 malam terakhir 5,5 jam vs baseline 7,0 jam.'
	},
	{
		id: 'd-tab',
		label: 'Fragmentasi perhatian siang hari',
		weight: '33%',
		detail: 'Pindah tab di Focus Room mencapai 12 kali / 5 mnt (baseline 5).'
	},
	{
		id: 'd-stress',
		label: 'Tren skor stres 5 hari naik bertahap',
		weight: '25%',
		detail: 'Stres bergerak dari 59 ke 72 tanpa jeda pemulihan penuh.'
	}
];

/**
 * Menyusun data pratinjau 14 hari (7 hari terakhir sampai `anchorDate` + 7 hari ke depan).
 * Selalu mengikuti tanggal hari ini agar grafik pratinjau tidak pernah menampilkan tanggal lampau.
 */
export function buildForecastPreview(anchorDate = getCurrentCalendarDate()) {
	const recentTemplate = DEMO_30_DAYS.slice(-7);
	const actualLast7: ForecastPoint[] = recentTemplate.map((d, idx) => {
		const date = addIsoDays(anchorDate, idx - (recentTemplate.length - 1));
		return {
			date,
			label: formatShortDate(date),
			kind: 'actual',
			value: d.stress
		};
	});

	// Prediksi 7 hari deterministik (Holt-Winters aditif) dengan pita kepercayaan melebar bertahap.
	const forecastNext7: ForecastPoint[] = FORECAST_OFFSETS.map(([offset, value, lower, upper]) => {
		const date = addIsoDays(anchorDate, offset);
		return {
			date,
			label: formatShortDate(date),
			kind: 'forecast' as const,
			value,
			lower,
			upper
		};
	});

	return {
		anchorDate,
		riskPct: 64,
		personalThreshold: 75,
		peakDate: forecastNext7[2].date,
		peakDayLabel: forecastNext7[2].label,
		peakScore: forecastNext7[2].value,
		points: [...actualLast7, ...forecastNext7],
		drivers: DEMO_DRIVERS
	};
}

export const FORECAST_DATA = buildForecastPreview(DEMO_TODAY);

export interface MicroBreakItem {
	id: 'napas' | 'regangan' | 'mata' | 'refleksi';
	title: string;
	durationSec: number;
	durationLabel: string;
	instruction: string;
	why: string;
}

export const MICRO_BREAKS: MicroBreakItem[] = [
	{
		id: 'napas',
		title: 'Napas tenang 1 menit',
		durationSec: 60,
		durationLabel: '1 menit',
		instruction:
			'Tarik napas perlahan 4 hitungan, tahan 2 hitungan, hembuskan 6 hitungan. Ulangi dengan bahu rileks.',
		why: 'Dipilih untuk menurunkan ketegangan ringan saat skor stres di atas baseline.'
	},
	{
		id: 'mata',
		title: 'Istirahat mata 20-20-20',
		durationSec: 20,
		durationLabel: '20 detik',
		instruction:
			'Alihkan pandangan ke objek berjarak sekitar 6 meter di luar layar selama 20 detik, lalu berkedip perlahan.',
		why: 'Mengurangi kelelahan visual setelah sesi layar panjang di Focus Room.'
	},
	{
		id: 'regangan',
		title: 'Regangan bahu & leher',
		durationSec: 45,
		durationLabel: '45 detik',
		instruction:
			'Putar bahu perlahan ke belakang 5 kali, miringkan kepala ke kanan lalu kiri masing-masing 10 detik tanpa memaksa.',
		why: 'Membantu melepas ketegangan fisik setelah waktu lama di depan layar.'
	},
	{
		id: 'refleksi',
		title: 'Pertanyaan reflektif singkat',
		durationSec: 30,
		durationLabel: '30 detik',
		instruction:
			'Dari semua tugas hari ini, mana satu hal yang paling wajar ditunda ke besok tanpa rasa bersalah?',
		why: 'Meringankan beban kognitif saat daftar tugas terasa menumpuk.'
	}
];
