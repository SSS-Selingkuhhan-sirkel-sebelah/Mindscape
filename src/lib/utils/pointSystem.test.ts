/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { describe, expect, it } from 'bun:test';
import {
	buildPointTrendSeries,
	computeDailyPointSummary,
	DEFAULT_POINT_CONFIG,
	evaluateCheckinPoints,
	evaluateFocusRoomPoints,
	STRESS_SELF_POINTS
} from './pointSystem.js';

describe('Point Primary System', () => {
	it('evaluates Check-in up to max 35 points with min, mid, and max tiers', () => {
		const minCase = evaluateCheckinPoints({
			filled: true,
			mood: 1,
			energy: 1,
			subjectiveStress: 5,
			sleepHours: 4.5
		});
		expect(minCase.maxPoints).toBe(35);
		expect(minCase.earnedPoints).toBe(4);
		expect(minCase.stressPoints).toBe(35);
		expect(minCase.tier).toBe('minimal');

		const midCase = evaluateCheckinPoints({
			filled: true,
			mood: 3,
			energy: 3,
			subjectiveStress: 3,
			sleepHours: 6.5
		});
		expect(midCase.earnedPoints).toBe(20);
		expect(midCase.stressPoints).toBe(18);
		expect(midCase.tier).toBe('sedang');

		const maxCase = evaluateCheckinPoints({
			filled: true,
			mood: 5,
			energy: 5,
			subjectiveStress: 1,
			sleepHours: 7.5
		});
		expect(maxCase.earnedPoints).toBe(35);
		expect(maxCase.stressPoints).toBe(4);
		expect(maxCase.tier).toBe('maksimal');
	});

	it('allows custom point tuning per Stres yang dirasa (1-5) level', () => {
		const customConfig = {
			...DEFAULT_POINT_CONFIG,
			stressSelf: {
				...STRESS_SELF_POINTS,
				3: {
					...STRESS_SELF_POINTS[3],
					stressPoints: 8,
					focusPoints: 4,
					statement: 'Custom mid stress'
				}
			}
		};
		const res = evaluateCheckinPoints(
			{ filled: true, mood: 3, energy: 3, subjectiveStress: 3, sleepHours: 7.5 },
			customConfig
		);
		expect(res.stressSelfRule.statement).toBe('Custom mid stress');
		expect(res.stressPoints).toBe(17); // 8 + 4 + 4 + 1
		expect(res.focusPoints).toBe(21); // 4 + 5 + 4 + 8
	});

	it('computes immediate Stress & Focus indexes even when only ONE menu is filled', () => {
		// Case A: Only Check-in filled
		const onlyCheckin = computeDailyPointSummary({
			checkin: { filled: true, mood: 4, energy: 4, subjectiveStress: 2, sleepHours: 7.5 },
			focusRoom: { tasksCount: 0, doneTasksCount: 0, completedSessions: 0 },
			recovery: { completedCount: 0 },
			rhythm: { activeSeconds: 10 }
		});
		expect(onlyCheckin.hasAnyInput).toBe(true);
		expect(onlyCheckin.filledMenuCount).toBe(1);
		expect(onlyCheckin.filledMaxPoints).toBe(35);
		expect(onlyCheckin.stressIndex).toBe(Math.round((8 / 35) * 100));
		expect(onlyCheckin.focusIndex).toBe(Math.round((30 / 35) * 100));

		// Case B: Only Focus Room filled (no check-in)
		const onlyFocus = computeDailyPointSummary({
			checkin: { filled: false },
			focusRoom: { tasksCount: 2, doneTasksCount: 2, completedSessions: 1, tabLeaveCount: 1 },
			recovery: { completedCount: 0 },
			rhythm: { activeSeconds: 10 }
		});
		expect(onlyFocus.hasAnyInput).toBe(true);
		expect(onlyFocus.filledMenuCount).toBe(1);
		expect(onlyFocus.filledMaxPoints).toBe(35);
		expect(onlyFocus.focusIndex).toBe(100);
		expect(onlyFocus.stressIndex).toBe(Math.round((5 / 35) * 100));

		// Case C: Only Recovery step filled
		const onlyRecovery = computeDailyPointSummary({
			checkin: { filled: false },
			focusRoom: { tasksCount: 0, doneTasksCount: 0, completedSessions: 0 },
			recovery: { completedCount: 1 },
			rhythm: { activeSeconds: 10 }
		});
		expect(onlyRecovery.hasAnyInput).toBe(true);
		expect(onlyRecovery.filledMaxPoints).toBe(15);
		expect(onlyRecovery.focusIndex).toBe(Math.round((7 / 15) * 100));
		expect(onlyRecovery.stressIndex).toBe(Math.round((3 / 15) * 100));
	});

	it('returns empty indexes only when zero menus have been filled', () => {
		const empty = computeDailyPointSummary({
			checkin: { filled: false },
			focusRoom: { tasksCount: 0, doneTasksCount: 0, completedSessions: 0 },
			recovery: { completedCount: 0 },
			rhythm: { activeSeconds: 0 }
		});
		expect(empty.hasAnyInput).toBe(false);
		expect(empty.stressIndex).toBeNull();
		expect(empty.focusIndex).toBeNull();
	});

	it('evaluates Focus Room points accurately across task and session states', () => {
		const minimalFocus = evaluateFocusRoomPoints({
			tasksCount: 1,
			doneTasksCount: 0,
			completedSessions: 0
		});
		expect(minimalFocus.filled).toBe(true);
		expect(minimalFocus.maxPoints).toBe(35);
		expect(minimalFocus.earnedPoints).toBe(14); // 4 + 4 + 6
	});

	it('builds 14-day trend series starting immediately from Day 1 without requiring 7 days', () => {
		const summary = computeDailyPointSummary({
			checkin: { filled: true, mood: 4, energy: 4, subjectiveStress: 2, sleepHours: 7.5 },
			focusRoom: { tasksCount: 0, doneTasksCount: 0, completedSessions: 0 },
			recovery: { completedCount: 0 },
			rhythm: { activeSeconds: 0 }
		});

		const series = buildPointTrendSeries({
			todayIso: '2026-12-17',
			apiTrend: [],
			checkins: [
				{
					id: 'c1',
					checkin_date: '2026-12-17',
					mood: 4,
					energy: 4,
					stress_self: 2,
					sleep_hours: 7.5,
					tags: []
				}
			],
			todaySummary: summary,
			todayCheckin: { sleepHours: 7.5, mood: 4, energy: 4, subjectiveStress: 2, tags: [] }
		});

		expect(series).toHaveLength(1);
		expect(series[0]?.date).toBe('2026-12-17');
		expect(series[0]?.primaryPoints).toBe(30);
		expect(series[0]?.maxPoints).toBe(35);
		expect(series[0]?.stress).toBe(23);
		expect(series[0]?.focus).toBe(86);
	});
});
