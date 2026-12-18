/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { DRIVER_SCALES, driverImpact, mapDrivers } from './drivers.js';

describe('DRIVER_SCALES', () => {
	test('memuat empat faktor kontrak dengan satuan aslinya', () => {
		expect(DRIVER_SCALES.stress_score).toEqual({
			max: 100,
			unit: '/100',
			decimals: 0,
			higherIsWorse: true
		});
		expect(DRIVER_SCALES.sleep_hours).toEqual({
			max: 10,
			unit: ' jam',
			decimals: 1,
			higherIsWorse: false
		});
		expect(DRIVER_SCALES.mood_avg).toEqual({
			max: 5,
			unit: '/5',
			decimals: 1,
			higherIsWorse: false
		});
		expect(DRIVER_SCALES.focus_score).toEqual({
			max: 100,
			unit: '/100',
			decimals: 0,
			higherIsWorse: false
		});
	});
});

describe('driverImpact', () => {
	test('stres naik memberatkan, stres turun meringankan', () => {
		expect(driverImpact('stress_score', 'naik')).toBe('memberatkan');
		expect(driverImpact('stress_score', 'turun')).toBe('meringankan');
	});

	test('tidur/mood/fokus turun memberatkan, naik meringankan', () => {
		for (const factor of ['sleep_hours', 'mood_avg', 'focus_score']) {
			expect(driverImpact(factor, 'turun')).toBe('memberatkan');
			expect(driverImpact(factor, 'naik')).toBe('meringankan');
		}
	});

	test('arah stabil atau faktor tak dikenal menghasilkan netral', () => {
		expect(driverImpact('stress_score', 'stabil')).toBe('netral');
		expect(driverImpact('sleep_hours', 'stabil')).toBe('netral');
		expect(driverImpact('tab_switch_count', 'naik')).toBe('netral');
	});
});

describe('mapDrivers', () => {
	test('null/undefined menghasilkan array kosong', () => {
		expect(mapDrivers(null)).toEqual([]);
		expect(mapDrivers(undefined)).toEqual([]);
	});

	test('memetakan nilai, meteran, delta, dan tone per faktor', () => {
		const views = mapDrivers([
			{
				factor: 'sleep_hours',
				label: 'Durasi tidur',
				direction: 'turun',
				value: 6.24,
				delta: -1.34
			},
			{
				factor: 'stress_score',
				label: 'Skor stres',
				direction: 'naik',
				value: 72,
				delta: 8
			},
			{
				factor: 'mood_avg',
				label: 'Mood rata-rata',
				direction: 'stabil',
				value: 3,
				delta: null
			}
		]);

		expect(views[0]).toMatchObject({
			valueText: '6,2 jam',
			meterPct: 62.4,
			deltaText: '−1,3 jam',
			arrow: 'down',
			impact: 'memberatkan',
			tone: 'amber',
			impactLabel: 'Memberatkan'
		});
		expect(views[1]).toMatchObject({
			valueText: '72/100',
			meterPct: 72,
			deltaText: '+8/100',
			arrow: 'up',
			impact: 'memberatkan',
			tone: 'amber'
		});
		expect(views[2]).toMatchObject({
			valueText: '3/5',
			meterPct: 60,
			deltaText: null,
			arrow: 'flat',
			impact: 'netral',
			tone: 'ocean',
			impactLabel: 'Netral'
		});
	});

	test('meteran dibatasi ke 0..100 dan delta tidak terhingga menjadi null', () => {
		const [view] = mapDrivers([
			{ factor: 'focus_score', label: 'Fokus', direction: 'turun', value: 240, delta: NaN }
		]);
		expect(view.meterPct).toBe(100);
		expect(view.deltaText).toBeNull();

		const [negative] = mapDrivers([
			{ factor: 'focus_score', label: 'Fokus', direction: 'turun', value: -10, delta: null }
		]);
		expect(negative.meterPct).toBe(0);
	});

	test('faktor tak dikenal memakai clamp nilai langsung dan impact netral', () => {
		const [view] = mapDrivers([
			{ factor: 'tab_switch_count', label: 'Pindah tab', direction: 'naik', value: 140, delta: 12 }
		]);
		expect(view.meterPct).toBe(100);
		expect(view.impact).toBe('netral');
		expect(view.tone).toBe('ocean');
		expect(view.valueText).toBe('140');
		expect(view.deltaText).toBe('+12');
	});
});
