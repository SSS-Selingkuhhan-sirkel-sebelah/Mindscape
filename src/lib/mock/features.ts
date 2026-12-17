import { INDONESIA_HOTLINES, SAFETY_HOTLINE } from '#lib/config/safety.js';

export interface ConsentMeta {
	key: 'typing' | 'tabSwitch' | 'idle' | 'scroll' | 'checkin' | 'coachLlm' | 'focusNotes';
	apiSignal: string;
	label: string;
	description: string;
	collected: string;
	neverCollected: string;
}

export const CONSENT_ITEMS: ConsentMeta[] = [
	{
		key: 'typing',
		apiSignal: 'typing_dynamics',
		label: 'Ritme mengetik & jeda',
		description:
			'Menghitung pola kecepatan dan jeda saat kamu menulis di Focus Room, tanpa menyimpan isi ketikan.',
		collected: 'Ritme ketik dan durasi jeda',
		neverCollected: 'Huruf, kata, kalimat, atau isi catatan yang kamu ketik'
	},
	{
		key: 'tabSwitch',
		apiSignal: 'tab_activity',
		label: 'Aktivitas pindah tab',
		description: 'Menghitung berapa kali kamu berpindah tab dan berapa lama sesi tetap aktif.',
		collected: 'Jumlah pindah tab dan durasi sesi aktif',
		neverCollected: 'URL, judul halaman, atau nama situs yang kamu buka'
	},
	{
		key: 'idle',
		apiSignal: 'idle_activity',
		label: 'Waktu tanpa interaksi',
		description:
			'Mengukur jeda tanpa aktivitas selama sesi fokus untuk membedakan istirahat dan kelelahan.',
		collected: 'Durasi waktu tanpa input',
		neverCollected: 'Tangkapan layar, kamera, atau mikrofon'
	},
	{
		key: 'scroll',
		apiSignal: 'scroll_activity',
		label: 'Pola gulir halaman',
		description:
			'Opsional — membaca ritme gulir saat kamu bekerja sebagai sinyal tambahan aktivitas.',
		collected: 'Kecepatan gulir rata-rata',
		neverCollected: 'Konten halaman atau posisi teks yang dibaca'
	},
	{
		key: 'checkin',
		apiSignal: 'checkin_data',
		label: 'Check-in harian',
		description:
			'Menyimpan skala mood, energi, stres subjektif, jam tidur, dan tag konteks yang kamu isi secara sadar.',
		collected: 'Skor 1–5, durasi tidur, dan tag pilihan',
		neverCollected: 'Data lokasi atau kontak pribadi'
	},
	{
		key: 'coachLlm',
		apiSignal: 'coach_llm',
		label: 'Ringkasan angka untuk Coach AI',
		description:
			'Mengizinkan ringkasan angka agregat (dan pesan yang kamu kirim di chat) diproses oleh Coach AI.',
		collected: 'Skor stres/fokus, deviasi baseline, dan pesan chat refleksi',
		neverCollected: 'Nama, email, catatan Focus Room, atau data mentah'
	},
	{
		key: 'focusNotes',
		apiSignal: 'focus_notes',
		label: 'Sinkronisasi catatan Focus Room',
		description:
			'Opsional — menyimpan catatan sesi Focus Room secara terenkripsi (AES-256-GCM) agar bisa dibuka di perangkat lain.',
		collected: 'Catatan Focus Room terenkripsi per tanggal (retensi terbatas)',
		neverCollected: 'Tidak pernah dibagikan ke AI Coach atau pihak lain'
	}
];

export interface HourBlock {
	hour: number;
	label: string;
	score: number; // 0-100
	zone: 'emas' | 'stabil' | 'lesu' | 'istirahat';
	activeSeconds?: number;
	tabSwitches?: number;
	completedSessions?: number;
}

// 24 jam ritme fokus deterministik untuk persona Rani (jam produktif 09:00-11:30, jam lesu 14:00-15:30).
export const FOCUS_DNA_HOURS: HourBlock[] = [
	{
		hour: 0,
		label: '00',
		score: 15,
		zone: 'istirahat',
		activeSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	},
	{
		hour: 1,
		label: '01',
		score: 12,
		zone: 'istirahat',
		activeSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	},
	{
		hour: 2,
		label: '02',
		score: 10,
		zone: 'istirahat',
		activeSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	},
	{
		hour: 3,
		label: '03',
		score: 10,
		zone: 'istirahat',
		activeSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	},
	{
		hour: 4,
		label: '04',
		score: 14,
		zone: 'istirahat',
		activeSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	},
	{
		hour: 5,
		label: '05',
		score: 28,
		zone: 'istirahat',
		activeSeconds: 420,
		tabSwitches: 1,
		completedSessions: 0
	},
	{
		hour: 6,
		label: '06',
		score: 45,
		zone: 'stabil',
		activeSeconds: 1080,
		tabSwitches: 2,
		completedSessions: 0
	},
	{
		hour: 7,
		label: '07',
		score: 62,
		zone: 'stabil',
		activeSeconds: 1620,
		tabSwitches: 1,
		completedSessions: 0
	},
	{
		hour: 8,
		label: '08',
		score: 74,
		zone: 'stabil',
		activeSeconds: 2100,
		tabSwitches: 1,
		completedSessions: 1
	},
	{
		hour: 9,
		label: '09',
		score: 88,
		zone: 'emas',
		activeSeconds: 2520,
		tabSwitches: 1,
		completedSessions: 1
	},
	{
		hour: 10,
		label: '10',
		score: 92,
		zone: 'emas',
		activeSeconds: 2640,
		tabSwitches: 0,
		completedSessions: 1
	},
	{
		hour: 11,
		label: '11',
		score: 85,
		zone: 'emas',
		activeSeconds: 2400,
		tabSwitches: 1,
		completedSessions: 1
	},
	{
		hour: 12,
		label: '12',
		score: 58,
		zone: 'stabil',
		activeSeconds: 1320,
		tabSwitches: 2,
		completedSessions: 0
	},
	{
		hour: 13,
		label: '13',
		score: 48,
		zone: 'stabil',
		activeSeconds: 1140,
		tabSwitches: 3,
		completedSessions: 0
	},
	{
		hour: 14,
		label: '14',
		score: 34,
		zone: 'lesu',
		activeSeconds: 960,
		tabSwitches: 5,
		completedSessions: 0
	},
	{
		hour: 15,
		label: '15',
		score: 38,
		zone: 'lesu',
		activeSeconds: 1080,
		tabSwitches: 4,
		completedSessions: 0
	},
	{
		hour: 16,
		label: '16',
		score: 64,
		zone: 'stabil',
		activeSeconds: 1800,
		tabSwitches: 2,
		completedSessions: 1
	},
	{
		hour: 17,
		label: '17',
		score: 66,
		zone: 'stabil',
		activeSeconds: 1920,
		tabSwitches: 1,
		completedSessions: 0
	},
	{
		hour: 18,
		label: '18',
		score: 52,
		zone: 'stabil',
		activeSeconds: 1200,
		tabSwitches: 2,
		completedSessions: 0
	},
	{
		hour: 19,
		label: '19',
		score: 68,
		zone: 'stabil',
		activeSeconds: 1980,
		tabSwitches: 1,
		completedSessions: 1
	},
	{
		hour: 20,
		label: '20',
		score: 72,
		zone: 'stabil',
		activeSeconds: 2160,
		tabSwitches: 1,
		completedSessions: 1
	},
	{
		hour: 21,
		label: '21',
		score: 56,
		zone: 'stabil',
		activeSeconds: 1440,
		tabSwitches: 2,
		completedSessions: 0
	},
	{
		hour: 22,
		label: '22',
		score: 35,
		zone: 'istirahat',
		activeSeconds: 600,
		tabSwitches: 3,
		completedSessions: 0
	},
	{
		hour: 23,
		label: '23',
		score: 22,
		zone: 'istirahat',
		activeSeconds: 300,
		tabSwitches: 2,
		completedSessions: 0
	}
];

export interface ScheduleSlot {
	time: string;
	title: string;
	type: 'berat' | 'ringan' | 'jeda';
	note: string;
}

export const FOCUS_DNA_SCHEDULE: ScheduleSlot[] = [
	{
		time: '09:00–11:30',
		title: 'Tugas kognitif berat (jam produktif)',
		type: 'berat',
		note: 'Cocok untuk analisis, menulis makalah, atau coding inti. Bagi menjadi blok 50 menit.'
	},
	{
		time: '11:30–13:30',
		title: 'Istirahat siang & makan',
		type: 'jeda',
		note: 'Jauhkan layar minimal 30 menit agar beban mata dan mental turun.'
	},
	{
		time: '14:00–15:30',
		title: 'Tugas ringan & administratif (jam lesu)',
		type: 'ringan',
		note: 'Fokus alami turun di rentang ini. Prioritaskan balas pesan, merapikan catatan, atau jeda singkat.'
	},
	{
		time: '16:00–17:30',
		title: 'Kolaborasi atau review materi',
		type: 'ringan',
		note: 'Energi pulih sedang — cukup stabil untuk diskusi kelompok atau revisi ringan.'
	}
];

export const DEFAULT_SCHEDULE_UNDER_5_DAYS: ScheduleSlot[] = [
	{
		time: '09:00–11:00',
		title: 'Blok fokus utama (jadwal awal)',
		type: 'berat',
		note: 'Pola umum sebelum Focus DNA personal terbentuk dari minimal 5 hari aktif.'
	},
	{
		time: '13:30–15:00',
		title: 'Tugas ringan & jeda teratur',
		type: 'ringan',
		note: 'Sisipkan istirahat 5–10 menit tiap akhir sesi.'
	},
	{
		time: '16:00–17:00',
		title: 'Tutup hari & rekap tugas',
		type: 'jeda',
		note: 'Catat satu prioritas untuk esok agar pikiran tidak terus bekerja di malam hari.'
	}
];

export interface CoachSuggestion {
	id: string;
	title: string;
	duration: string;
	reason: string;
}

export interface CoachMessage {
	id: string;
	sender: 'coach' | 'user';
	text: string;
	time: string;
}

export const COACH_DATA = {
	insight:
		'Skor stresmu hari ini 72 (+1,8σ di atas baseline 54), sementara durasi tidur 5,5 jam sudah 3 malam di bawah kebiasaan normalmu (7,0 jam). Wajar jika konsentrasimu terasa lebih cepat terpecah siang ini.',
	fallbackInsight:
		'Ringkasan disusun dari template metrik lokal (layanan AI sedang tidak tersedia): skor stres 72 (+1,8σ dari baseline 54), fokus 61, dan tidur 5,5 jam. Utamakan jeda ringan sebelum melanjutkan tugas berat.',
	suggestions: [
		{
			id: 's-1',
			title: 'Ambil jeda layar 10 menit sebelum blok kerja berikutnya',
			duration: '10 mnt',
			reason:
				'Pindah tab naik ke 12 kali per 5 menit (baseline 5) dan waktu di Mindscape mencapai 8,2 jam.'
		},
		{
			id: 's-2',
			title: 'Pindahkan tugas berat ke jam produktif besok pagi (09:00–11:30)',
			duration: '50 mnt / blok',
			reason: 'Skor fokus hari ini 61 (−1,1σ), sedangkan ritme terbaikmu konsisten di pagi hari.'
		},
		{
			id: 's-3',
			title: 'Targetkan tidur lebih awal malam ini menuju 7,0 jam',
			duration: 'Malam ini',
			reason:
				'Tidur 5,5 jam selama 3 malam berturut-turut menjadi pendorong utama risiko burnout 64%.'
		}
	] satisfies CoachSuggestion[],
	payloadReadByCoach: {
		stress_score: 72,
		deviation: '+1,8σ',
		baseline_stress: 54,
		focus_score: 61,
		top_factors: ['tab_leave', 'sleep_hours', 'pause_ms'],
		peak_distraction: '14:00',
		sleep_hours: 5.5,
		forecast_risk: 0.64
	},
	initialMessages: [
		{
			id: 'm-1',
			sender: 'coach',
			text: 'Halo Rani. Aku hanya membaca ringkasan angkanya, bukan isi catatanmu. Hari ini stresmu di 72 (+1,8σ) dan tidur 5,5 jam. Ada bagian dari jadwal hari ini yang terasa paling berat?',
			time: '14:05'
		}
	] satisfies CoachMessage[],
	cannedReplies: [
		'Terima kasih sudah cerita. Dengan skor stres 72 dan fokus 61 hari ini, memecah tugas jadi 1 langkah kecil berdurasi 20 menit biasanya jauh lebih ringan daripada memaksa selesai sekaligus.',
		'Boleh dicoba: pilih satu tugas paling ringan dulu sampai pukul 15:30 (jam lesumu), lalu tutup layar lebih awal malam ini agar tidur kembali mendekati baseline 7,0 jam.',
		'Kedengarannya bebanmu memang sedang padat menjelang tenggat. Ingat, kamu tidak harus menyelesaikan semuanya hari ini — satu langkah ringan yang tuntas sudah cukup berarti.'
	]
};

export const PRIVACY_MATRIX = {
	collected: [
		'Ritme mengetik, jeda, dan durasi aplikasi saat berada di Focus Room',
		'Jumlah perpindahan tab dan proporsi waktu idle (hanya angka agregat)',
		'Isian check-in harian (mood, energi, stres 1–5, jam tidur, tag opsional)',
		'Ringkasan angka harian untuk membentuk baseline personal dan Focus DNA'
	],
	notCollected: [
		'Isi ketikan, kata-kata, atau teks catatan pribadimu',
		'URL, riwayat browser, atau nama situs/aplikasi lain yang kamu buka',
		'Rekaman layar, kamera, mikrofon, atau lokasi perangkat',
		'Nama asli atau isi catatan saat Coach AI menyusun ringkasan (hanya angka terstruktur)'
	]
};

export const HELP_RESOURCES = {
	hotline: SAFETY_HOTLINE,
	additionalHotlines: INDONESIA_HOTLINES,
	steps: [
		{
			title: 'Ambil satu tarikan napas perlahan',
			body: 'Kamu tidak perlu menyelesaikan masalah besar detik ini juga. Fokus pada menit ini saja.'
		},
		{
			title: 'Hubungi orang yang kamu percaya',
			body: 'Teman dekat, keluarga, atau dosen/rekan yang bisa menemani bicara meski singkat.'
		},
		{
			title: 'Pertimbangkan dukungan profesional',
			body: 'Unit konseling kampus, puskesmas dengan layanan psikolog, atau psikolog klinis berlisensi.'
		}
	]
};
