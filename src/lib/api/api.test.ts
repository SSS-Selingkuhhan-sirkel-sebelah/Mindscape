/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
// @ts-nocheck
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { ApiError, apiRequest } from './client.js';
import { fetchCheckins, upsertCheckin } from './mindscape.js';
import { sendCoachChat, updateConsents } from './coach.js';
import { DEMO_TODAY, getCurrentCalendarDate } from '../mock/demo.js';
import { buildForecastPreview } from '../mock/should.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
	globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, status = 200): Promise<Response> {
	return Promise.resolve(
		new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' }
		})
	);
}

function toUrlString(input: RequestInfo | URL): string {
	if (typeof input === 'string') return input;
	if (input instanceof URL) return input.toString();
	return input.url;
}

describe('API client & backend contract alignment', () => {
	it('throws 401 directly without calling /auth/refresh', async () => {
		const calls: string[] = [];
		globalThis.fetch = mock((input: RequestInfo | URL) => {
			calls.push(toUrlString(input));
			return jsonResponse(
				{ error: { code: 'UNAUTHORIZED', message: 'Token akses tidak ditemukan' } },
				401
			);
		}) as typeof fetch;

		let caught: unknown;
		try {
			await apiRequest('/me');
		} catch (err) {
			caught = err;
		}

		expect(calls.length).toBe(1);
		expect(calls[0]).toContain('/me');
		expect(calls.some((u) => u.includes('/auth/refresh'))).toBe(false);
		expect(caught).toBeInstanceOf(ApiError);
		expect((caught as ApiError).status).toBe(401);
		expect((caught as ApiError).code).toBe('UNAUTHORIZED');
	});

	it('normalizes backend CheckinResponse ActivityTagResponse[] objects into tag code strings', async () => {
		globalThis.fetch = mock((_input: RequestInfo | URL, init?: RequestInit) => {
			if (init?.method === 'POST') {
				return jsonResponse(
					{
						data: {
							id: 'chk-1',
							checkin_date: '2026-12-17',
							mood: 4,
							energy: 3,
							stress_self: 2,
							sleep_hours: 7.5,
							tags: [
								{ code: 'tidur_cukup', label: 'Tidur cukup', category: 'kesehatan' },
								{ code: 'fokus_baik', label: 'Fokus baik', category: 'kerja' }
							]
						}
					},
					201
				);
			}
			return jsonResponse({
				data: {
					from: '2026-12-11',
					to: '2026-12-17',
					checkins: [
						{
							id: 'chk-1',
							checkin_date: '2026-12-17',
							mood: 4,
							tags: [{ code: 'deadline', label: 'Deadline padat', category: 'kerja' }]
						}
					]
				}
			});
		}) as typeof fetch;

		const list = await fetchCheckins();
		expect(list.checkins[0]?.tags).toEqual(['deadline']);

		const saved = await upsertCheckin({ mood: 4, tags: ['tidur_cukup', 'fokus_baik'] });
		expect(saved.checkin.tags).toEqual(['tidur_cukup', 'fokus_baik']);
	});

	it('parses PUT /consents payload directly including focus_notes without extra GET', async () => {
		const calls: Array<{ url: string; method: string }> = [];
		globalThis.fetch = mock((input: RequestInfo | URL, init?: RequestInit) => {
			calls.push({ url: toUrlString(input), method: init?.method ?? 'GET' });
			return jsonResponse({
				data: {
					available_signals: ['typing_dynamics', 'focus_notes'],
					consents: [
						{ signal: 'typing_dynamics', granted: true, policy_version: 'v1' },
						{ signal: 'focus_notes', granted: true, policy_version: 'v1' }
					]
				}
			});
		}) as typeof fetch;

		const res = await updateConsents({ focus_notes: true });
		expect(calls).toHaveLength(1);
		expect(calls[0]?.method).toBe('PUT');
		expect(res.map.focus_notes).toBe(true);
		expect(res.availableSignals).toContain('focus_notes');
	});

	it('maps backend CoachChatResponse ticket.kind into CoachScope', async () => {
		globalThis.fetch = mock(() =>
			jsonResponse({
				data: {
					thread_id: '11111111-1111-1111-1111-111111111111',
					reply: 'Ini informasi fitur Mindscape.',
					saran: [],
					ticket: {
						kind: 'app_info',
						domains: ['app'],
						handled_by: 'template',
						reason: 'in_scope'
					},
					input_summary: { date: '2026-12-17', baseline_ready: false, data_days: 0 },
					fallback_used: false
				}
			})
		) as typeof fetch;

		const chat = await sendCoachChat('Apa itu Focus DNA?');
		expect(chat.scope).toBe('app_info');
		expect(chat.ticket?.kind).toBe('app_info');
		expect(chat.ticket?.handledBy).toBe('template');
	});

	it('anchors demo and forecast preview on current calendar date with 7 days forward', () => {
		expect(DEMO_TODAY).toBe(getCurrentCalendarDate());

		const preview = buildForecastPreview('2026-12-17');
		const actuals = preview.points.filter((p) => p.kind === 'actual');
		const forecasts = preview.points.filter((p) => p.kind === 'forecast');

		expect(actuals).toHaveLength(7);
		expect(actuals[0]?.date).toBe('2026-12-11');
		expect(actuals[actuals.length - 1]?.date).toBe('2026-12-17');

		expect(forecasts).toHaveLength(7);
		expect(forecasts[0]?.date).toBe('2026-12-18');
		expect(forecasts[forecasts.length - 1]?.date).toBe('2026-12-24');
		expect(preview.peakDate).toBe('2026-12-20');
		expect(preview.peakDayLabel).toBe('20 Des');
	});
});
