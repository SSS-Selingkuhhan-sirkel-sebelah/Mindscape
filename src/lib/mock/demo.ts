import type { DailyMetric, FocusTask, TodaySummary } from '#lib/types/domain.js';

/** Mengambil tanggal kalender hari ini (YYYY-MM-DD) agar data demo & pratinjau selalu selaras hari ini. */
export function getCurrentCalendarDate(date = new Date()): string {
	if (typeof window !== 'undefined') {
		const y = date.getFullYear();
		const m = String(date.getMonth() + 1).padStart(2, '0');
		const d = String(date.getDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}
	try {
		const formatted = new Intl.DateTimeFormat('en-CA', {
			timeZone: 'Asia/Jakarta',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit'
		}).format(date);
		if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) return formatted;
	} catch {
		// Fallback ke UTC bila Intl timeZone tidak tersedia.
	}
	return date.toISOString().slice(0, 10);
}

/** Satu sumber kebenaran tanggal demo agar konsisten di semua layar (selalu mengikuti hari ini). */
export const DEMO_TODAY = getCurrentCalendarDate();

const MONTH_SHORT = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'Mei',
	'Jun',
	'Jul',
	'Agu',
	'Sep',
	'Okt',
	'Nov',
	'Des'
];
const DAY_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatIndonesianDate(isoDate: string): string {
	const [y, m, d] = isoDate.split('-').map(Number);
	const dt = new Date(Date.UTC(y, m - 1, d));
	return `${DAY_LONG[dt.getUTCDay()]}, ${d} ${MONTH_SHORT[m - 1]} ${y}`;
}

export function formatShortDate(isoDate: string): string {
	const [, m, d] = isoDate.split('-').map(Number);
	return `${d} ${MONTH_SHORT[m - 1]}`;
}

export function addIsoDays(isoDate: string, delta: number): string {
	const [y, m, d] = isoDate.split('-').map(Number);
	const dt = new Date(Date.UTC(y, m - 1, d + delta));
	return dt.toISOString().slice(0, 10);
}

// Data 30 hari deterministik (tanpa Math.random) untuk persona Rani.
// Hari ke-26 s/d 30 (termasuk DEMO_TODAY) memperlihatkan episode stres menjelang tenggat UAS.
const RAW_30_DAYS: Array<
	[
		stress: number,
		focus: number,
		sleep: number,
		screenTime: number,
		tabLeaves: number,
		mood: number,
		energy: number,
		subStress: number,
		tags: string[],
		episode?: boolean
	]
> = [
	[48, 76, 7.5, 5.4, 4, 4, 4, 2, ['Olahraga']],
	[51, 74, 7.0, 5.8, 5, 4, 4, 2, ['Tugas kuliah']],
	[53, 72, 7.0, 6.0, 5, 3, 4, 2, ['Tugas kuliah']],
	[49, 78, 7.5, 5.3, 4, 4, 4, 2, ['Tidur cukup']],
	[52, 75, 7.0, 5.9, 5, 4, 3, 2, ['Organisasi']],
	[46, 77, 8.0, 5.0, 3, 5, 4, 1, ['Istirahat']],
	[47, 75, 7.5, 5.5, 4, 4, 4, 2, ['Tidur cukup']],
	[54, 73, 7.0, 6.2, 6, 3, 3, 3, ['Tugas kuliah']],
	[56, 71, 6.5, 6.5, 6, 3, 3, 3, ['Rapat padat']],
	[53, 74, 7.0, 6.0, 5, 4, 4, 2, ['Tugas kuliah']],
	[55, 72, 7.0, 6.3, 6, 3, 3, 3, ['Organisasi']],
	[50, 76, 7.5, 5.6, 4, 4, 4, 2, ['Olahraga']],
	[48, 77, 8.0, 5.2, 4, 4, 4, 2, ['Istirahat']],
	[52, 74, 7.0, 5.9, 5, 4, 3, 2, ['Tugas kuliah']],
	[55, 71, 6.5, 6.4, 6, 3, 3, 3, ['Tugas kuliah']],
	[57, 70, 6.5, 6.6, 7, 3, 3, 3, ['Kurang tidur']],
	[54, 73, 7.0, 6.1, 5, 4, 3, 2, ['Tugas kuliah']],
	[51, 75, 7.5, 5.7, 5, 4, 4, 2, ['Olahraga']],
	[49, 76, 7.5, 5.4, 4, 4, 4, 2, ['Tidur cukup']],
	[53, 73, 7.0, 6.0, 5, 3, 4, 2, ['Tugas kuliah']],
	[56, 70, 6.5, 6.5, 6, 3, 3, 3, ['Deadline']],
	[58, 69, 6.5, 6.7, 7, 3, 3, 3, ['Deadline']],
	[55, 72, 7.0, 6.2, 6, 3, 3, 3, ['Tugas kuliah']],
	[54, 73, 7.0, 6.0, 5, 4, 3, 2, ['Organisasi']],
	[59, 68, 6.5, 6.8, 7, 3, 3, 3, ['Deadline', 'Kurang tidur']],
	[63, 66, 6.0, 7.1, 9, 3, 2, 4, ['Deadline', 'Kurang tidur'], true],
	[66, 64, 6.0, 7.4, 10, 2, 2, 4, ['Tugas kuliah', 'Kurang tidur'], true],
	[68, 63, 5.5, 7.7, 11, 2, 2, 4, ['Deadline', 'Kurang tidur'], true],
	[70, 62, 5.5, 8.0, 11, 2, 2, 4, ['Deadline', 'Kurang tidur'], true],
	[72, 61, 5.5, 8.2, 12, 2, 2, 4, ['Deadline', 'Kurang tidur'], true]
];

export const DEMO_30_DAYS: DailyMetric[] = RAW_30_DAYS.map((row, idx) => {
	const date = addIsoDays(DEMO_TODAY, idx - (RAW_30_DAYS.length - 1));
	return {
		date,
		label: formatShortDate(date),
		stress: row[0],
		baselineStress: 54,
		focus: row[1],
		sleepHours: row[2],
		screenTimeHours: row[3],
		tabLeaves: row[4],
		mood: row[5],
		energy: row[6],
		subjectiveStress: row[7],
		tags: row[8],
		isEpisode: row[9]
	};
});

export const TODAY_SUMMARY: TodaySummary = {
	personaName: 'Rani',
	date: DEMO_TODAY,
	activeDays: 30,
	stress: {
		score: 72,
		baseline: 54,
		sigma: 1.8,
		status: 'waspada'
	},
	focus: {
		score: 61,
		baseline: 74,
		sigma: -1.1
	},
	sleep: {
		hours: 5.5,
		baseline: 7.0
	},
	screenTime: {
		hours: 8.2,
		baselineHours: 6.0
	},
	typing: {
		errorRatePct: 9.4,
		baselineErrorPct: 5.2,
		pauseMs: 680,
		baselinePauseMs: 420
	},
	windowSignals: {
		tabLeavePerWindow: 12,
		baselineTabLeave: 5,
		idleRatioPct: 24,
		baselineIdlePct: 14,
		windowMinutes: 5
	},
	burnoutRiskPct: 64,
	goldenWindow: '09:00–11:30',
	slumpWindow: '14:00–15:30',
	optimalDurationMin: 50,
	confidence: 'tinggi',
	insight: {
		headline: 'Beban kognitifmu naik 3 hari terakhir — sisipkan jeda 10 menit sebelum lanjut.',
		body: 'Skor stres 72 (+1,8σ di atas baseline 54) bersamaan dengan tidur 5,5 jam dan pindah tab yang lebih sering di siang hari.',
		fallbackBody:
			'Skor stres 72 (+1,8σ dari baseline 54), fokus 61, dan tidur 5,5 jam. Pertimbangkan memecah tugas berat ke jam produktif 09:00–11:30 dan ambil jeda 10 menit.',
		actionLabel: 'Bahas bersama Coach AI',
		actionHref: '/app/coach'
	},
	explainerFactors: [
		{
			id: 'tab_leave',
			label: 'Frekuensi pindah tab',
			current: '12 kali / 5 mnt',
			baseline: '5 kali / 5 mnt',
			delta: '+140%',
			direction: 'up',
			note: 'Perpindahan konteks meningkat terutama sekitar pukul 14:00.'
		},
		{
			id: 'sleep',
			label: 'Durasi tidur',
			current: '5,5 jam',
			baseline: '7,0 jam',
			delta: '−1,5 jam',
			direction: 'down',
			note: 'Tidur di bawah baseline 3 malam berturut-turut.'
		},
		{
			id: 'screen_time',
			label: 'Waktu di Mindscape',
			current: '8,2 jam',
			baseline: '6,0 jam',
			delta: '+37%',
			direction: 'up',
			note: 'Durasi menatap layar meningkat tanpa menyimpan isi teks atau nama situs yang dibuka.'
		}
	]
};

export const INITIAL_FOCUS_TASKS: FocusTask[] = [
	{ id: 't-1', title: 'Rangkum bab 4 metodologi penelitian', category: 'berat', done: false },
	{ id: 't-2', title: 'Rapikan slide presentasi kelompok', category: 'ringan', done: false },
	{ id: 't-3', title: 'Cek referensi jurnal untuk daftar pustaka', category: 'ringan', done: true }
];

export const CHECKIN_TAGS = [
	'Tugas kuliah',
	'Deadline',
	'Kurang tidur',
	'Rapat padat',
	'Organisasi',
	'Olahraga',
	'Tidur cukup',
	'Istirahat'
] as const;

export const LANDING_DATA = {
	heroPreview: {
		stressScore: 72,
		baseline: 54,
		sigma: 1.8,
		goldenWindow: '09:00–11:30',
		sleepHours: 5.5
	},
	problems: [
		{
			title: 'Burnout baru terasa saat sudah parah',
			body: 'Tidak ada pemantauan objektif sehari-hari; mahasiswa dan pekerja muda sering baru sadar setelah kelelahan menumpuk.'
		},
		{
			title: 'Jurnal mood manual cepat ditinggalkan',
			body: 'Mencatat panjang setiap hari terasa membebani di tengah tugas dan deadline, sehingga data menjadi tidak konsisten.'
		},
		{
			title: 'Saran produktivitas terlalu seragam',
			body: 'Aturan kaku seperti Pomodoro 25 menit untuk semua orang tidak mempertimbangkan jam fokus alami tiap individu.'
		}
	],
	pillars: [
		{
			id: 'passive',
			title: 'Sensing pasif + check-in 30 detik',
			body: 'Membaca waktu di Mindscape, jeda, dan pindah tab langsung di Focus Room tanpa perlu memasang ekstensi browser.'
		},
		{
			id: 'baseline',
			title: 'Dibandingkan dengan dirimu sendiri',
			body: 'Baseline personal (EWMA) mempelajari kebiasaan normalmu sendiri, lalu mendeteksi penyimpangan dini tanpa label klinis.'
		},
		{
			id: 'preventive',
			title: 'Preventif, bukan sekadar reaktif',
			body: 'Focus DNA memetakan jam produktif dan jam lesu, sementara prediksi 7 hari memberi ruang untuk menyesuaikan beban lebih awal.'
		},
		{
			id: 'explainable',
			title: 'Transparan di balik kartu "Kenapa?"',
			body: 'Setiap insight dan saran Coach AI selalu menampilkan angka serta perbandingan baseline yang mendasarinya.'
		}
	],
	sdg: {
		code: 'SDG 3 · Target 3.4',
		title: 'Mendukung kesehatan mental dan kesejahteraan secara preventif',
		body: 'Mindscape dirancang untuk pelajar, mahasiswa, dan pekerja muda usia 16–30 tahun agar mengenali kelelahan lebih awal, menjaga ritme kerja sehat, dan tahu ke mana mencari bantuan profesional bila dibutuhkan.'
	}
};
