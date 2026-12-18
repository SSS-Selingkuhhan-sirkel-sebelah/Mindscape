/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { buildIllustrationView } from './illustration.js';
import { riskZone } from './risk.js';

const ANCHOR = '2026-05-12';

describe('buildIllustrationView', () => {
	test('series memiliki 7 titik konteks dan 7 titik proyeksi dengan anchor sesuai masukan', () => {
		const view = buildIllustrationView(ANCHOR);
		expect(view.series.anchorDate).toBe(ANCHOR);
		expect(view.series.context).toHaveLength(7);
		expect(view.series.projection).toHaveLength(7);
	});

	test('titik konteks berakhir pada anchor dan mendahului proyeksi', () => {
		const { context, projection } = buildIllustrationView(ANCHOR).series;
		expect(context[context.length - 1].date).toBe(ANCHOR);
		const firstProjectionDate = projection[0].date;
		for (const point of context) {
			expect(point.date < firstProjectionDate).toBe(true);
			expect(point.value).toBeGreaterThanOrEqual(0);
			expect(point.value).toBeLessThanOrEqual(100);
		}
	});

	test('titik proyeksi memiliki pita valid dan zona sesuai nilai', () => {
		const { projection } = buildIllustrationView(ANCHOR).series;
		for (const point of projection) {
			expect(point.lower).toBeLessThanOrEqual(point.value);
			expect(point.value).toBeLessThanOrEqual(point.upper);
			expect(point.lower).toBeGreaterThanOrEqual(0);
			expect(point.upper).toBeLessThanOrEqual(100);
			expect(point.zone).toBe(riskZone(point.value));
		}
	});

	test('ringkasan risiko dipetakan dari preview (rata-rata 64, puncak 77)', () => {
		const view = buildIllustrationView(ANCHOR);
		expect(view.avgPct).toBe(64);
		expect(view.peakPct).toBe(77);
		expect(view.peakDate).toBe(view.series.projection[2].date);
	});

	test('driver contoh berisi campuran memberatkan dan netral dalam rentang meteran valid', () => {
		const { drivers } = buildIllustrationView(ANCHOR);
		expect(drivers).toHaveLength(3);
		const impacts = drivers.map((d) => d.impact);
		expect(impacts).toContain('memberatkan');
		expect(impacts).toContain('netral');
		for (const driver of drivers) {
			expect(driver.meterPct).toBeGreaterThanOrEqual(0);
			expect(driver.meterPct).toBeLessThanOrEqual(100);
		}
		const [sleep, , stress] = drivers;
		expect(sleep.factor).toBe('sleep_hours');
		expect(sleep.valueText).toBe('5,5 jam');
		expect(sleep.deltaText).toBe('−1,5 jam');
		expect(sleep.tone).toBe('amber');
		expect(stress.factor).toBe('stress_score');
		expect(stress.impact).toBe('memberatkan');
	});

	test('langkah contoh berbentuk ApiForecastPreventionStep dan tidak berbagi referensi antar pemanggilan', () => {
		const first = buildIllustrationView(ANCHOR);
		const second = buildIllustrationView(ANCHOR);
		expect(first.steps).toHaveLength(3);
		for (const step of first.steps) {
			expect(typeof step.id).toBe('string');
			expect(typeof step.title).toBe('string');
			expect(typeof step.reason).toBe('string');
		}
		expect(first.steps).toEqual(second.steps);
		expect(first.steps[0]).not.toBe(second.steps[0]);
	});

	test('tanggal mengikuti anchor yang berbeda', () => {
		const other = buildIllustrationView('2026-01-01');
		expect(other.series.context[6].date).toBe('2026-01-01');
		expect(other.series.projection[0].date).toBe('2026-01-02');
	});
});
