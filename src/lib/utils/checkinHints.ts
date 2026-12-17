/**
 * Teks keterangan (hint) untuk opsi check-in dan resolver-nya.
 * Fungsi murni: tidak boleh mengimpor DOM, store, atau modul jaringan (Req 15.2).
 * Semua teks berbahasa Indonesia yang hangat dan tanpa istilah diagnosis (Req 5.4).
 */
export type ScaleQuestion = 'mood' | 'energy' | 'stress';
export type ScaleLevel = 1 | 2 | 3 | 4 | 5;

export const MOOD_HINTS: Record<ScaleLevel, string> = {
	1: 'Pilih ini kalau hari ini terasa berat. Tidak apa-apa, jujur pada dirimu sudah cukup.',
	2: 'Pilih ini kalau suasana hatimu sedang kurang baik, tapi harimu masih bisa dijalani.',
	3: 'Pilih ini kalau harimu terasa datar, tidak terlalu baik dan tidak terlalu buruk.',
	4: 'Pilih ini kalau kamu merasa cukup nyaman dan lumayan ringan hari ini.',
	5: 'Pilih ini kalau suasana hatimu sedang baik dan terasa lega.'
};

export const ENERGY_HINTS: Record<ScaleLevel, string> = {
	1: 'Pilih ini kalau tubuh dan pikiranmu terasa sangat lelah dan sulit digerakkan.',
	2: 'Pilih ini kalau tenagamu terasa tipis dan butuh istirahat lebih sering.',
	3: 'Pilih ini kalau tenagamu cukup untuk menjalani hari seperti biasa.',
	4: 'Pilih ini kalau kamu merasa bertenaga dan siap mengerjakan banyak hal.',
	5: 'Pilih ini kalau tenagamu sedang penuh dan terasa mudah bergerak.'
};

export const STRESS_HINTS: Record<ScaleLevel, string> = {
	1: 'Pilih ini kalau pikiranmu terasa tenang dan tidak ada yang menekan.',
	2: 'Pilih ini kalau ada sedikit beban, tapi mudah kamu atasi.',
	3: 'Pilih ini kalau ada beban yang terasa, tapi masih bisa kamu kendalikan.',
	4: 'Pilih ini kalau bebanmu terasa banyak dan mulai sulit ditanggung.',
	5: 'Pilih ini kalau hari ini terasa sangat menekan. Kamu tidak sendirian.'
};

/**
 * Teks khusus per tag. Kunci boleh berupa kode atau label tag.
 * Tag bawaan (CHECKIN_TAGS di src/lib/mock/demo.ts) memakai label sebagai kode,
 * sehingga satu kunci mencakup keduanya. Kode `deadline` dipakai oleh data server.
 */
export const TAG_HINTS: Record<string, string> = {
	'Tugas kuliah': 'Pilih kalau tugas atau urusan kuliah ikut menyita pikiran dan waktumu hari ini.',
	Deadline: 'Pilih kalau ada tenggat yang terasa mendesak dan membuatmu terburu-buru.',
	deadline: 'Pilih kalau ada tenggat yang terasa mendesak dan membuatmu terburu-buru.',
	'Kurang tidur': 'Pilih kalau tidurmu semalam kurang dari yang kamu butuhkan.',
	'Rapat padat': 'Pilih kalau hari ini penuh rapat atau pertemuan sehingga sulit mengatur jeda.',
	Organisasi: 'Pilih kalau kegiatan organisasi atau kepanitiaan ikut mengisi harimu.',
	Olahraga: 'Pilih kalau kamu bergerak atau berolahraga hari ini, sesingkat apa pun.',
	'Tidur cukup': 'Pilih kalau tidurmu semalam terasa cukup dan membuatmu segar.',
	Istirahat: 'Pilih kalau kamu sempat rehat dengan tenang di sela kesibukan hari ini.'
};

/** Teks cadangan per kategori tag. Kategori `umum` dipakai oleh tag bawaan. */
export const CATEGORY_HINTS: Record<string, string> = {
	umum: 'Pilih kalau hal ini ikut mewarnai harimu.',
	kerja: 'Pilih kalau urusan pekerjaan atau tugas ikut memengaruhi harimu.',
	akademik: 'Pilih kalau urusan belajar atau kuliah ikut memengaruhi harimu.',
	tidur: 'Pilih kalau kualitas atau lama tidurmu ikut memengaruhi harimu.',
	fisik: 'Pilih kalau aktivitas tubuhmu ikut memengaruhi harimu.',
	sosial: 'Pilih kalau orang di sekitarmu atau kegiatan bersama ikut memengaruhi harimu.',
	istirahat: 'Pilih kalau waktu rehatmu ikut memengaruhi harimu.'
};

export const GENERAL_TAG_HINT = 'Pilih kalau hal ini ikut memengaruhi harimu.';

const HINTS_BY_QUESTION: Record<ScaleQuestion, Record<ScaleLevel, string>> = {
	mood: MOOD_HINTS,
	energy: ENERGY_HINTS,
	stress: STRESS_HINTS
};

/** Pencarian aman: hanya kunci milik sendiri, bukan warisan prototype (mis. "constructor"). */
function lookup(table: Record<string, string>, key: string | null | undefined): string | undefined {
	if (typeof key !== 'string' || key.length === 0) return undefined;
	if (!Object.prototype.hasOwnProperty.call(table, key)) return undefined;
	const value = table[key];
	return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function getScaleHint(q: ScaleQuestion, level: ScaleLevel): string {
	return HINTS_BY_QUESTION[q][level];
}

/** Urutan pencarian: kode, label, kategori, lalu teks umum. Hasil selalu tidak kosong. */
export function getTagHint(tag: { code: string; label: string; category?: string | null }): string {
	return (
		lookup(TAG_HINTS, tag.code) ??
		lookup(TAG_HINTS, tag.label) ??
		lookup(CATEGORY_HINTS, tag.category) ??
		GENERAL_TAG_HINT
	);
}
