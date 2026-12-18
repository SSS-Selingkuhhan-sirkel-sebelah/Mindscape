/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import {
	loadStepState,
	preventionStorageKey,
	saveStepState,
	toggleStep
} from './preventionStorage.js';
import {
	memoryStorage,
	quotaExceededStorage,
	throwingStorage
} from './arbitraries.test-helpers.js';

describe('preventionStorageKey', () => {
	test('tamu (tanpa userId) menghasilkan kunci tanpa identitas akun', () => {
		expect(preventionStorageKey(null, false, '2026-05-07')).toBe('prediksi-steps:2026-05-07');
	});

	test('sesi demo dan account dipisahkan pada kunci', () => {
		expect(preventionStorageKey('u-1', true, '2026-05-07')).toBe(
			'prediksi-steps:demo:u-1:2026-05-07'
		);
		expect(preventionStorageKey('u-1', false, '2026-05-07')).toBe(
			'prediksi-steps:account:u-1:2026-05-07'
		);
	});

	test('generated_on null memakai penanda none', () => {
		expect(preventionStorageKey('u-1', false, null)).toBe('prediksi-steps:account:u-1:none');
	});

	test('identitas atau generated_on berbeda menghasilkan kunci berbeda', () => {
		const a = preventionStorageKey('u-1', false, '2026-05-07');
		const b = preventionStorageKey('u-1', false, '2026-05-08');
		const c = preventionStorageKey('u-2', false, '2026-05-07');
		expect(new Set([a, b, c]).size).toBe(3);
	});
});

describe('loadStepState', () => {
	test('mengembalikan [] bila storage null', () => {
		expect(loadStepState(null, 'k')).toEqual([]);
	});

	test('mengembalikan [] bila kunci belum ada', () => {
		expect(loadStepState(memoryStorage(), 'k')).toEqual([]);
	});

	test('mengembalikan [] bila JSON rusak', () => {
		expect(loadStepState(memoryStorage({ k: '{bukan json' }), 'k')).toEqual([]);
	});

	test('mengembalikan [] bila isi bukan array string', () => {
		expect(loadStepState(memoryStorage({ k: '{"a":1}' }), 'k')).toEqual([]);
		expect(loadStepState(memoryStorage({ k: '42' }), 'k')).toEqual([]);
	});

	test('membuang entri non-string dari array campuran', () => {
		const storage = memoryStorage({ k: '["s1",42,null,"s2"]' });
		expect(loadStepState(storage, 'k')).toEqual(['s1', 's2']);
	});

	test('hasil unik dan terurut', () => {
		const storage = memoryStorage({ k: '["b","a","b"]' });
		expect(loadStepState(storage, 'k')).toEqual(['a', 'b']);
	});

	test('tidak melempar saat storage melempar error', () => {
		expect(loadStepState(throwingStorage(), 'k')).toEqual([]);
	});
});

describe('saveStepState', () => {
	test('menyimpan id unik terurut sehingga bisa dimuat kembali', () => {
		const storage = memoryStorage();
		saveStepState(storage, 'k', ['b', 'a', 'b']);
		expect(loadStepState(storage, 'k')).toEqual(['a', 'b']);
	});

	test('tidak melempar saat storage null', () => {
		expect(() => saveStepState(null, 'k', ['a'])).not.toThrow();
	});

	test('tidak melempar saat penulisan kena batas kuota', () => {
		expect(() => saveStepState(quotaExceededStorage(), 'k', ['a'])).not.toThrow();
	});

	test('tidak melempar saat storage melempar error', () => {
		expect(() => saveStepState(throwingStorage(), 'k', ['a'])).not.toThrow();
	});
});

describe('toggleStep', () => {
	test('menambah id yang belum ada', () => {
		expect(toggleStep(['a'], 'b')).toEqual(['a', 'b']);
	});

	test('menghapus id yang sudah ada', () => {
		expect(toggleStep(['a', 'b'], 'a')).toEqual(['b']);
	});

	test('tidak menduplikasi id', () => {
		expect(toggleStep(['a', 'a'], 'a')).toEqual([]);
	});

	test('tidak mengubah array masukan', () => {
		const input = ['a'];
		toggleStep(input, 'b');
		expect(input).toEqual(['a']);
	});
});
