/**
 * Penyimpanan status centang langkah pencegahan (Penahan_Gelombang) di localStorage.
 * Backend tidak punya endpoint untuk status `prevention_steps`, sehingga centang hanya
 * disimpan lokal per identitas sesi dan per `generated_on`; setiap proyeksi baru
 * memulai daftar centang baru.
 */
import { sessionStorageKey } from '../session.js';

/** Kunci: `prediksi-steps:{demo|account}:{userId}:{generated_on}`; untuk tamu `prediksi-steps:{generated_on}`. */
export function preventionStorageKey(
	userId: string | null,
	isDemo: boolean,
	generatedOn: string | null
): string {
	return `${sessionStorageKey('prediksi-steps', userId, isDemo)}:${generatedOn ?? 'none'}`;
}

/** Bentuk minimum localStorage yang dipakai modul ini (memudahkan test tanpa DOM). */
export interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

/** Array id unik terurut agar serialisasi round-trip deterministik. */
function normalizeIds(ids: readonly string[]): string[] {
	return [...new Set(ids)].sort();
}

/**
 * Membaca id langkah selesai dari storage.
 * Mengembalikan `[]` bila storage `null`, `getItem` melempar, JSON rusak,
 * atau isi bukan array string — halaman harus tetap berfungsi.
 */
export function loadStepState(storage: KeyValueStorage | null, key: string): string[] {
	if (!storage) return [];
	try {
		const raw = storage.getItem(key);
		if (raw === null) return [];
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return normalizeIds(parsed.filter((item): item is string => typeof item === 'string'));
	} catch {
		return [];
	}
}

/** Menyimpan id langkah selesai; menelan error kuota/akses storage. */
export function saveStepState(
	storage: KeyValueStorage | null,
	key: string,
	doneIds: string[]
): void {
	if (!storage) return;
	try {
		storage.setItem(key, JSON.stringify(normalizeIds(doneIds)));
	} catch {
		// Kuota penuh atau akses diblokir: centang tetap berlaku di memori halaman.
	}
}

/** Menambah atau menghapus satu id dari himpunan; tanpa duplikat, hasil terurut. */
export function toggleStep(doneIds: string[], id: string): string[] {
	return normalizeIds(
		doneIds.includes(id) ? doneIds.filter((item) => item !== id) : [...doneIds, id]
	);
}
