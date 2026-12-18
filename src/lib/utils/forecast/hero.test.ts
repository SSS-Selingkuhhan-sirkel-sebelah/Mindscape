/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import type { ApiForecastResponse } from '../../api/mindscape.js';
import { buildHeroSummary } from './hero';

/** Respons nyata `belum_cukup_data` saat baseline masih dipelajari (forecast_service.go). */
function earlyResponse(overrides: Partial<ApiForecastResponse> = {}): ApiForecastResponse {
	return {
		status: 'belum_cukup_data',
		generated_on: '2026-05-10',
		data_days: 0,
		days_needed: 7,
		horizon_days: 7,
		window_days: 60,
		summary: null,
		feedback: {
			code: 'data_terbatas',
			title: 'Baseline masih dipelajari',
			message: 'Kamu sudah punya 1 hari data.',
			available_days: 1,
			highlights: ['1 hari data sudah tercatat']
		},
		drivers: [],
		prevention_steps: [],
		forecast: [],
		...overrides
	};
}

describe('buildHeroSummary hari data', () => {
	test('server-early: data_days 0 dengan feedback.available_days 1 → dataDays 1', () => {
		const hero = buildHeroSummary({ source: 'server-early', forecast: earlyResponse() });

		expect(hero.dataDays).toBe(1);
		expect(hero.daysNeeded).toBe(7);
		expect(hero.targetDays).toBe(Math.max(7, hero.dataDays + hero.daysNeeded));
		expect(hero.dataDays / hero.targetDays).toBeGreaterThan(0);
		expect(hero.chips).toContain('1 hari data');
		expect(hero.ariaLabel).toContain(`1 dari ${hero.targetDays} hari data`);
	});

	test('data_days lebih besar dari available_days tetap dipakai', () => {
		const forecast = earlyResponse({ data_days: 4, days_needed: 3 });
		forecast.feedback = { ...forecast.feedback!, available_days: 2 };
		const hero = buildHeroSummary({ source: 'server-early', forecast });

		expect(hero.dataDays).toBe(4);
		expect(hero.daysNeeded).toBe(3);
		expect(hero.targetDays).toBe(7);
	});

	test('tanpa feedback dan tanpa days_needed memakai sisa max(0, 7 − dataDays)', () => {
		const hero = buildHeroSummary({
			source: 'server-early',
			forecast: earlyResponse({ data_days: 2, days_needed: undefined, feedback: null })
		});

		expect(hero.dataDays).toBe(2);
		expect(hero.daysNeeded).toBe(5);
		expect(hero.targetDays).toBe(7);
	});

	test('?state=learning tetap membatasi dataDays maksimal 6', () => {
		const forecast = earlyResponse();
		forecast.feedback = { ...forecast.feedback!, available_days: 20 };
		const hero = buildHeroSummary({ source: 'server-early', forecast, qaLearningDays: 3 });

		expect(hero.dataDays).toBe(6);
	});
});
