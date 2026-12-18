/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { resolveDataSource, type DataSourceInput } from './dataSource';

const base: DataSourceInput = {
	sessionMode: 'account',
	forecastStatus: null,
	hasError: false,
	consentBlocked: false,
	qaLearning: false
};

describe('resolveDataSource', () => {
	test('baris 1: qaLearning selalu server-early, mengalahkan status siap', () => {
		expect(resolveDataSource({ ...base, qaLearning: true, forecastStatus: 'siap' })).toBe(
			'server-early'
		);
	});

	test('baris 2: consentBlocked → illustration dan nilai lama disembunyikan', () => {
		expect(resolveDataSource({ ...base, consentBlocked: true, forecastStatus: 'siap' })).toBe(
			'illustration'
		);
	});

	test('baris 3: status siap → server meski refresh terakhir gagal (cache tetap tampil)', () => {
		expect(resolveDataSource({ ...base, forecastStatus: 'siap', hasError: true })).toBe('server');
	});

	test('baris 4: belum_cukup_data / belum_ada_data → server-early', () => {
		expect(resolveDataSource({ ...base, forecastStatus: 'belum_cukup_data' })).toBe('server-early');
		expect(resolveDataSource({ ...base, forecastStatus: 'belum_ada_data' })).toBe('server-early');
	});

	test('baris 5: guest / demo tanpa status → illustration', () => {
		expect(resolveDataSource({ ...base, sessionMode: 'guest' })).toBe('illustration');
		expect(resolveDataSource({ ...base, sessionMode: 'demo', hasError: true })).toBe(
			'illustration'
		);
	});

	test('baris 6: hasError untuk account tanpa status → error', () => {
		expect(resolveDataSource({ ...base, hasError: true })).toBe('error');
	});

	test('baris 7: account atau resolving sebelum respons pertama → server-early', () => {
		expect(resolveDataSource({ ...base })).toBe('server-early');
		expect(resolveDataSource({ ...base, sessionMode: 'resolving' })).toBe('server-early');
	});
});
