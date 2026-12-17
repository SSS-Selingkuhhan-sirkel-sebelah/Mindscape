/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, it } from 'bun:test';
import {
	CATEGORY_HINTS,
	GENERAL_TAG_HINT,
	TAG_HINTS,
	getScaleHint,
	getTagHint,
	type ScaleLevel,
	type ScaleQuestion
} from './checkinHints.js';

const QUESTIONS: ScaleQuestion[] = ['mood', 'energy', 'stress'];
const LEVELS: ScaleLevel[] = [1, 2, 3, 4, 5];

/** Kata yang tidak boleh muncul di teks keterangan (Req 5.4). */
const FORBIDDEN_TERMS = ['depresi', 'gangguan', 'diagnosis', 'klinis'];

const MOOD_BERAT_TEXT =
	'Pilih ini kalau hari ini terasa berat. Tidak apa-apa, jujur pada dirimu sudah cukup.';

/** Generator pseudo-acak deterministik (LCG) agar uji dapat diulang. */
function createRng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 _-';

function randomString(rng: () => number, maxLen = 16): string {
	const len = Math.floor(rng() * (maxLen + 1));
	let out = '';
	for (let i = 0; i < len; i++) out += ALPHABET[Math.floor(rng() * ALPHABET.length)];
	return out;
}

const hasOwn = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

/** Oracle independen untuk urutan resolusi: kode, label, kategori, umum. */
function expectedTagHint(code: string, label: string, category: string | null | undefined): string {
	if (code && hasOwn(TAG_HINTS, code)) return TAG_HINTS[code];
	if (label && hasOwn(TAG_HINTS, label)) return TAG_HINTS[label];
	if (category && hasOwn(CATEGORY_HINTS, category)) return CATEGORY_HINTS[category];
	return GENERAL_TAG_HINT;
}

function expectNoForbiddenTerms(text: string) {
	const lower = text.toLowerCase();
	for (const term of FORBIDDEN_TERMS) expect(lower.includes(term)).toBe(false);
}

describe('checkinHints', () => {
	// Feature: checkin-card-flow, Property 5: Hint skala tersedia untuk semua level
	// **Validates: Requirements 5.3, 5.4, 5.5**
	it('Property 5: hint skala tersedia, tidak kosong, dan bernada hangat untuk semua level', () => {
		for (const q of QUESTIONS) {
			for (const level of LEVELS) {
				const text = getScaleHint(q, level);
				expect(typeof text).toBe('string');
				expect(text.trim().length).toBeGreaterThan(0);
				expectNoForbiddenTerms(text);
			}
		}
		expect(getScaleHint('mood', 1)).toBe(MOOD_BERAT_TEXT);
	});

	// Feature: checkin-card-flow, Property 6: Resolusi hint tag berurutan dan tidak pernah kosong
	// **Validates: Requirements 5.6, 5.7, 5.8, 5.9**
	it('Property 6: hint tag mengikuti urutan kode, label, kategori, umum dan tidak pernah kosong', () => {
		const rng = createRng(20240601);
		const tagKeys = Object.keys(TAG_HINTS);
		const categoryKeys = Object.keys(CATEGORY_HINTS);
		const edgeStrings = ['', ' ', 'constructor', '__proto__', 'toString', 'hasOwnProperty'];

		const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
		const randomText = () => (rng() < 0.15 ? pick(edgeStrings) : randomString(rng));

		const samples: { code: string; label: string; category: string | null | undefined }[] = [];

		// Kasus tetap: kategori null/undefined/kosong dan semua string kosong.
		samples.push({ code: '', label: '', category: null });
		samples.push({ code: '', label: '', category: undefined });
		samples.push({ code: '', label: '', category: '' });
		samples.push({ code: 'zzz', label: 'zzz', category: 'kategori-baru' });

		// Setiap tag khusus yang dikenal, dengan label/kategori acak yang tidak relevan.
		for (const key of tagKeys) {
			samples.push({ code: key, label: randomText(), category: null });
			samples.push({ code: randomText(), label: key, category: pick(categoryKeys) });
		}
		// Setiap kategori yang dikenal dengan tag tak dikenal.
		for (const cat of categoryKeys) {
			samples.push({ code: 'tag-baru-' + cat, label: 'Tag Baru ' + cat, category: cat });
		}

		// Sampel acak deterministik.
		for (let i = 0; i < 300; i++) {
			const roll = rng();
			const category: string | null | undefined =
				roll < 0.2 ? null : roll < 0.3 ? undefined : roll < 0.6 ? pick(categoryKeys) : randomText();
			const code = rng() < 0.2 ? pick(tagKeys) : randomText();
			const label = rng() < 0.2 ? pick(tagKeys) : randomText();
			samples.push({ code, label, category });
		}

		for (const { code, label, category } of samples) {
			const result = getTagHint({ code, label, category });
			expect(typeof result).toBe('string');
			expect(result.trim().length).toBeGreaterThan(0);
			expect(result).toBe(expectedTagHint(code, label, category));
			expectNoForbiddenTerms(result);
		}
	});

	// Feature: checkin-card-flow, Property 6: Resolusi hint tag berurutan dan tidak pernah kosong
	// **Validates: Requirements 5.6, 5.7, 5.8**
	it('Property 6: contoh tiap cabang resolusi (khusus, kategori, umum)', () => {
		const firstTag = Object.keys(TAG_HINTS)[0];
		const firstCategory = Object.keys(CATEGORY_HINTS)[0];

		// Teks khusus menang atas kategori.
		expect(getTagHint({ code: firstTag, label: 'x', category: firstCategory })).toBe(
			TAG_HINTS[firstTag]
		);
		// Tanpa teks khusus, pakai kategori.
		expect(getTagHint({ code: 'baru', label: 'Baru', category: firstCategory })).toBe(
			CATEGORY_HINTS[firstCategory]
		);
		// Tanpa teks khusus dan kategori tak dikenal atau null, pakai teks umum.
		expect(getTagHint({ code: 'baru', label: 'Baru', category: 'tidak-ada' })).toBe(
			GENERAL_TAG_HINT
		);
		expect(getTagHint({ code: 'baru', label: 'Baru', category: null })).toBe(GENERAL_TAG_HINT);
		// Nama properti prototype tidak dianggap kunci.
		expect(getTagHint({ code: 'constructor', label: '__proto__', category: 'toString' })).toBe(
			GENERAL_TAG_HINT
		);
	});
});
