import { apiRequest, getApiBaseUrl } from './client.js';
import type { SafetyStatusData } from './coach.js';

/* ---------- 00 Health ---------- */
export interface HealthStatus {
	status: string;
	database: string;
	time?: string;
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthStatus> {
	const base = getApiBaseUrl().replace(/\/api\/v1$/, '');
	const res = await fetch(`${base}/healthz`, { signal });
	try {
		const json = (await res.json()) as { data?: HealthStatus };
		if (json?.data) return json.data;
	} catch {
		// Abaikan bila body bukan JSON.
	}
	return { status: res.ok ? 'ok' : 'error', database: res.ok ? 'up' : 'down' };
}

/* ---------- 04 Check-in ---------- */
export interface ActivityTagItem {
	code: string;
	label: string;
	category: string;
}

export interface ApiCheckinItem {
	id: string;
	checkin_date: string;
	mood: number;
	energy?: number | null;
	stress_self?: number | null;
	sleep_hours?: number | null;
	note?: string | null;
	tags: string[];
	created_at?: string;
	updated_at?: string;
}

export interface CheckinUpsertPayload {
	checkin_date?: string;
	mood: number;
	energy?: number;
	stress_self?: number;
	sleep_hours?: number;
	note?: string;
	tags?: string[];
}

export interface CheckinUpsertResult {
	checkin: ApiCheckinItem;
	safety: SafetyStatusData | null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseSafetyFromCheckin(raw: unknown): SafetyStatusData | null {
	if (!isRecord(raw)) return null;
	const help = isRecord(raw.help) ? raw.help : null;
	const resList = (help ? help.resources : undefined) ?? raw.resources ?? [];
	const channels = Array.isArray(resList)
		? resList.filter(isRecord).map((c) => ({
				name: typeof c.name === 'string' && c.name ? c.name : 'Layanan Bantuan',
				contact: typeof c.contact === 'string' ? c.contact : '',
				note: typeof c.note === 'string' ? c.note : undefined
			}))
		: [];
	const eventId = typeof raw.event_id === 'string' ? raw.event_id : null;
	const active = raw.active === true || Boolean(eventId && raw.active !== false);
	if (!active) return null;
	return {
		active,
		pausedQuests: raw.paused_quests === true || active,
		trigger: typeof raw.trigger === 'string' ? raw.trigger : null,
		severity: typeof raw.severity === 'string' ? raw.severity : null,
		eventId,
		title: typeof (help?.title ?? raw.title) === 'string' ? String(help?.title ?? raw.title) : null,
		message:
			typeof (help?.message ?? raw.message) === 'string'
				? String(help?.message ?? raw.message)
				: null,
		disclaimer:
			typeof (raw.disclaimer ?? help?.disclaimer) === 'string'
				? String(raw.disclaimer ?? help?.disclaimer)
				: null,
		channels
	};
}

function normalizeCheckinTags(rawTags: unknown): string[] {
	if (!Array.isArray(rawTags)) return [];
	const out: string[] = [];
	const seen = new Set<string>();
	for (const item of rawTags) {
		let code = '';
		if (typeof item === 'string') {
			code = item.trim();
		} else if (isRecord(item) && typeof item.code === 'string') {
			code = item.code.trim();
		}
		if (code && !seen.has(code)) {
			seen.add(code);
			out.push(code);
		}
	}
	return out;
}

function normalizeCheckinItem(raw: Record<string, unknown>): ApiCheckinItem {
	return {
		id: typeof raw.id === 'string' ? raw.id : '',
		checkin_date: typeof raw.checkin_date === 'string' ? raw.checkin_date : '',
		mood: typeof raw.mood === 'number' ? raw.mood : Number(raw.mood) || 3,
		energy: typeof raw.energy === 'number' ? raw.energy : null,
		stress_self: typeof raw.stress_self === 'number' ? raw.stress_self : null,
		sleep_hours: typeof raw.sleep_hours === 'number' ? raw.sleep_hours : null,
		note: typeof raw.note === 'string' ? raw.note : null,
		tags: normalizeCheckinTags(raw.tags),
		created_at: typeof raw.created_at === 'string' ? raw.created_at : undefined,
		updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : undefined
	};
}

export async function fetchActivityTags(signal?: AbortSignal): Promise<ActivityTagItem[]> {
	const data = await apiRequest<{ tags?: ActivityTagItem[] }>('/activity-tags', { signal });
	return Array.isArray(data?.tags) ? data.tags : [];
}

export async function fetchCheckins(
	params?: { from?: string; to?: string },
	signal?: AbortSignal
): Promise<{ from: string; to: string; checkins: ApiCheckinItem[] }> {
	const qs = new URLSearchParams();
	if (params?.from) qs.set('from', params.from);
	if (params?.to) qs.set('to', params.to);
	const suffix = qs.toString() ? `?${qs.toString()}` : '';
	const data = await apiRequest<{ from?: string; to?: string; checkins?: unknown[] }>(
		`/checkins${suffix}`,
		{ signal }
	);
	const checkins = Array.isArray(data?.checkins)
		? data.checkins.filter(isRecord).map(normalizeCheckinItem)
		: [];
	return {
		from: data?.from ?? '',
		to: data?.to ?? '',
		checkins
	};
}

export async function upsertCheckin(payload: CheckinUpsertPayload): Promise<CheckinUpsertResult> {
	const body: Record<string, unknown> = { mood: payload.mood };
	if (payload.checkin_date) body.checkin_date = payload.checkin_date;
	if (payload.energy !== undefined) body.energy = payload.energy;
	if (payload.stress_self !== undefined) body.stress_self = payload.stress_self;
	if (payload.sleep_hours !== undefined) body.sleep_hours = Number(payload.sleep_hours.toFixed(1));
	if (payload.note && payload.note.trim()) body.note = payload.note.trim();
	if (payload.tags) body.tags = payload.tags;

	const raw = await apiRequest<Record<string, unknown>>('/checkins', {
		method: 'POST',
		body
	});
	const safety = raw?.safety ? parseSafetyFromCheckin(raw.safety) : null;
	return {
		checkin: normalizeCheckinItem(isRecord(raw) ? raw : {}),
		safety
	};
}

/* ---------- 05 Focus Room Windows ---------- */
export type WindowTaskType = 'deep_work' | 'study' | 'admin' | 'creative' | 'general';

export interface WindowIngestPayload {
	window_start: string;
	window_end: string;
	typing_wpm: number;
	error_rate: number;
	pause_ms_median: number;
	tab_leave_count: number;
	idle_ratio: number;
	scroll_velocity?: number;
	task_type?: WindowTaskType;
	session_id?: string;
}

export interface WindowIngestResponse {
	id: number | string;
	window_start: string;
	window_end: string;
	hour_of_day?: number;
}

export async function ingestWindow(payload: WindowIngestPayload): Promise<WindowIngestResponse> {
	// Strict JSON: kirim hanya field yang diizinkan oleh backend (tidak ada keystrokes/URL/user_id).
	const body: Record<string, unknown> = {
		window_start: payload.window_start,
		window_end: payload.window_end,
		typing_wpm: Number(Math.max(0, Math.min(300, payload.typing_wpm)).toFixed(2)),
		error_rate: Number(Math.max(0, Math.min(1, payload.error_rate)).toFixed(4)),
		pause_ms_median: Math.max(0, Math.min(60000, Math.round(payload.pause_ms_median))),
		tab_leave_count: Math.max(0, Math.min(1000, Math.round(payload.tab_leave_count))),
		idle_ratio: Number(Math.max(0, Math.min(1, payload.idle_ratio)).toFixed(4))
	};
	if (payload.scroll_velocity !== undefined) {
		body.scroll_velocity = Number(Math.max(0, Math.min(20000, payload.scroll_velocity)).toFixed(1));
	}
	if (payload.task_type) body.task_type = payload.task_type;
	if (payload.session_id) body.session_id = payload.session_id;

	return apiRequest<WindowIngestResponse>('/windows', {
		method: 'POST',
		body
	});
}

/* ---------- 06 Insights / Dashboard ---------- */
export interface ApiTopFactor {
	code: string;
	label: string;
	value: number;
	baseline: number;
	deviation_sigma: number;
}

export interface ApiDailySummary {
	summary_date: string;
	stress_score: number | null;
	focus_score: number | null;
	sleep_hours?: number | null;
	mood_avg?: number | null;
	deviation_sigma: number | null;
	top_factors: ApiTopFactor[];
	conditions: string[];
	baseline_ready: boolean;
	data_days: number;
	confidence?: 'rendah' | 'sedang' | 'tinggi' | null;
	computed_at: string;
}

export interface ApiTrendPoint {
	date: string;
	stress_score: number | null;
	focus_score: number | null;
	deviation_sigma?: number | null;
	conditions?: string[];
}

export interface ApiInsightCard {
	code: string;
	title: string;
	message: string;
	tone: 'tenang' | 'netral' | 'perhatian';
}

export interface DashboardTodayResponse {
	date: string;
	summary: ApiDailySummary | null;
	trend: ApiTrendPoint[];
	trend_days?: number;
	insight: ApiInsightCard;
	explainer?: {
		question: string;
		factors: ApiTopFactor[];
	} | null;
	learning_baseline: boolean;
	data_days: number;
	disclaimer?: string;
}

export async function fetchDashboardToday(signal?: AbortSignal): Promise<DashboardTodayResponse> {
	return apiRequest<DashboardTodayResponse>('/insights/today', { signal });
}

export async function recomputeInsights(date?: string): Promise<Record<string, unknown>> {
	return apiRequest<Record<string, unknown>>('/insights/recompute', {
		method: 'POST',
		body: date ? { date } : {}
	});
}

/* ---------- 07 Focus DNA ---------- */
export interface FocusDnaCluster {
	label: 'jam_emas' | 'stabil' | 'lesu';
	hours: number[];
	avg_focus_score: number;
	avg_focus_minutes: number;
	member_count: number;
	window_count: number;
}

export interface FocusDnaScheduleBlock {
	start: string;
	end: string;
	task_type: string;
	difficulty: 'berat' | 'sedang' | 'ringan';
	title: string;
	cluster_label: string;
	reason: string;
}

export interface FocusDnaResponse {
	status: 'belum_ada_data' | 'belum_cukup_data' | 'siap';
	reason?: string;
	for_date?: string;
	timezone?: string;
	data_label?: string;
	active_days: number;
	min_active_days: number;
	days_needed: number;
	distinct_hours?: number;
	k?: number;
	silhouette?: number;
	quality?: string;
	computed_at?: string;
	golden_hours: number[];
	stable_hours: number[];
	sluggish_hours: number[];
	optimal_focus_minutes?: number | null;
	duration_source?: string;
	clusters: FocusDnaCluster[];
	schedule?: {
		for_date?: string;
		rule?: string;
		note?: string;
		blocks: FocusDnaScheduleBlock[];
	};
	explainer?: {
		method?: string;
		features_used?: string[];
		note?: string;
	};
	disclaimer?: string;
}

export async function fetchFocusDna(signal?: AbortSignal): Promise<FocusDnaResponse> {
	return apiRequest<FocusDnaResponse>('/focus-dna', { signal });
}

export interface FocusDnaAcceptedScheduleResponse {
	date: string;
	status: string;
	accepted_slots: string[];
	updated_at?: string | null;
}

export async function fetchFocusDnaSchedule(
	date?: string,
	signal?: AbortSignal
): Promise<FocusDnaAcceptedScheduleResponse> {
	const suffix = date ? `?date=${encodeURIComponent(date)}` : '';
	return apiRequest<FocusDnaAcceptedScheduleResponse>(`/focus-dna/schedule${suffix}`, { signal });
}

export async function saveFocusDnaSchedule(
	date: string,
	acceptedSlots: string[]
): Promise<FocusDnaAcceptedScheduleResponse> {
	return apiRequest<FocusDnaAcceptedScheduleResponse>('/focus-dna/schedule', {
		method: 'PUT',
		body: {
			date,
			accepted_slots: acceptedSlots
		}
	});
}

/* ---------- 07B Focus Tasks & Notes Sync ---------- */
export interface ApiFocusTaskItem {
	id: string;
	title: string;
	category: 'berat' | 'sedang' | 'ringan';
	done: boolean;
	position: number;
}

export interface FocusTasksResponse {
	date: string;
	tasks: ApiFocusTaskItem[];
	updated_at: string;
}

export interface FocusNoteResponse {
	date: string;
	note: string;
	session_id: string | null;
	encrypted: boolean;
	retention_days: number;
	expires_at?: string | null;
	updated_at?: string | null;
}

export async function fetchFocusTasks(
	date?: string,
	signal?: AbortSignal
): Promise<FocusTasksResponse> {
	const suffix = date ? `?date=${encodeURIComponent(date)}` : '';
	return apiRequest<FocusTasksResponse>(`/focus/tasks${suffix}`, { signal });
}

export async function saveFocusTasks(
	date: string,
	tasks: ApiFocusTaskItem[]
): Promise<FocusTasksResponse> {
	return apiRequest<FocusTasksResponse>('/focus/tasks', {
		method: 'PUT',
		body: { date, tasks }
	});
}

export async function fetchFocusNote(
	date?: string,
	signal?: AbortSignal
): Promise<FocusNoteResponse> {
	const suffix = date ? `?date=${encodeURIComponent(date)}` : '';
	return apiRequest<FocusNoteResponse>(`/focus/notes${suffix}`, { signal });
}

export async function saveFocusNote(
	date: string,
	note: string,
	sessionId: string | null = null
): Promise<FocusNoteResponse> {
	return apiRequest<FocusNoteResponse>('/focus/notes', {
		method: 'PUT',
		body: {
			date,
			note,
			session_id: sessionId
		}
	});
}

/* ---------- 08 Forecast Burnout 7 Hari ---------- */
export interface ApiForecastDriver {
	factor: string;
	label: string;
	direction: 'naik' | 'turun' | 'stabil';
	value: number;
	delta?: number | null;
}

export interface ApiForecastPreventionStep {
	id: string;
	title: string;
	reason: string;
}

export interface ApiForecastFeedback {
	code: string;
	title: string;
	message: string;
	available_days: number;
	highlights: string[];
}

export interface ApiForecastDay {
	target_date: string;
	burnout_risk: number; // 0..1
	risk_lower: number; // 0..1
	risk_upper: number; // 0..1
}

/** Metode proyeksi dari backend (`forecast_engine.go`). Nilai lain tetap diterima demi kompatibilitas. */
export type ApiForecastMethod = 'linear' | 'holt_winters' | (string & {});

/** Arah tren rata-rata risiko 7 hari ke depan. */
export type ApiForecastDirection = 'naik' | 'turun' | 'stabil';

/** Level dari rata-rata risiko: < 0.33 rendah, < 0.66 sedang, selain itu tinggi. */
export type ApiForecastRiskLevel = 'rendah' | 'sedang' | 'tinggi';

export interface ApiForecastResponse {
	status: 'belum_ada_data' | 'belum_cukup_data' | 'siap';
	generated_on?: string;
	/** `linear` (regresi linear) atau `holt_winters` (Holt-Winters musiman 7 hari). `omitempty` di server. */
	method?: ApiForecastMethod;
	data_days: number;
	/** `omitempty` di server: tidak dikirim saat bernilai 0 (status `siap`). */
	days_needed?: number;
	horizon_days?: number;
	window_days?: number;
	summary?: {
		average_risk: number;
		peak_risk: number;
		peak_date: string;
		direction: ApiForecastDirection;
		risk_level: ApiForecastRiskLevel;
	} | null;
	feedback?: ApiForecastFeedback | null;
	drivers: ApiForecastDriver[];
	prevention_steps?: ApiForecastPreventionStep[];
	forecast: ApiForecastDay[];
	residual_std?: number;
	backtest_mae?: number | null;
	backtest_days?: number;
	disclaimer?: string;
}

export async function fetchBurnoutForecast(signal?: AbortSignal): Promise<ApiForecastResponse> {
	return apiRequest<ApiForecastResponse>('/forecast', { signal });
}

/* ---------- 14 Privasi (Hapus Data) ---------- */
export interface DeleteMyDataResponse {
	deleted: boolean;
	deleted_at: string;
	message: string;
}

export async function deleteMyData(confirm: string): Promise<DeleteMyDataResponse> {
	return apiRequest<DeleteMyDataResponse>('/me/data', {
		method: 'DELETE',
		body: { confirm }
	});
}

/* ---------- 15 Activity Tracking (Waktu Aktif) ---------- */
export interface ActivityTodaySummary {
	status: string;
	for_date: string;
	timezone: string;
	data_label?: string;
	active_seconds: number;
	active_minutes: number;
	sessions: number;
	target_minutes: number;
	progress_percent: number;
	target_reached: boolean;
	open_seconds: number;
	focus_seconds: number;
	focus_ratio?: number | null;
	tab_switch_count: number;
	distraction_rate: number;
	running_session_id?: string | null;
	running_since?: string | null;
	last_seen_at?: string | null;
	longest_undistracted_session?: {
		session_id: string;
		session_date: string;
		started_at?: string;
		ended_at?: string;
		duration_seconds: number;
		still_running: boolean;
	} | null;
	provisional?: boolean;
	note?: string;
}

export interface ActivitySessionResult {
	session_id: string;
	session_date: string;
	started_at: string;
	last_seen_at: string;
	running: boolean;
	resumed?: boolean;
	rotated?: boolean;
	today: ActivityTodaySummary;
}

export interface ActivityRhythmHour {
	hour: number;
	label: string;
	score: number;
	zone: 'produktif' | 'stabil' | 'lesu' | 'istirahat';
	has_data: boolean;
	active_seconds: number;
	active_minutes: number;
	tab_switch_count: number;
	avg_tab_switch: number;
	completed_events: number;
	focus_minutes: number;
	active_days: number;
}

export interface ActivityRhythmWindow {
	start_hour: number;
	end_hour: number;
	start: string;
	end: string;
	label: string;
	hours: number[];
	avg_score: number;
	active_minutes: number;
	distraction_rate_per_hour?: number;
	provisional?: boolean;
}

export interface ActivityRhythmResponse {
	status: 'belum_ada_data' | 'mengumpulkan_data' | 'siap';
	for_date: string;
	range_days: number;
	from_date?: string;
	to_date?: string;
	timezone?: string;
	data_label?: string;
	days_with_data: number;
	days_needed: number;
	min_days: number;
	provisional: boolean;
	confidence: string;
	note?: string;
	active_seconds: number;
	tab_switch_count: number;
	distraction_rate: number;
	peak_hour?: number;
	productive_window?: ActivityRhythmWindow | null;
	distraction_window?: ActivityRhythmWindow | null;
	longest_undistracted_session?: {
		session_id: string;
		session_date: string;
		started_at?: string;
		ended_at?: string;
		duration_seconds: number;
		still_running: boolean;
	} | null;
	trend?: {
		today_avg_score?: number | null;
		last_7_days_avg_score?: number | null;
		delta_percent?: number | null;
		direction: string;
	} | null;
	explainer?: {
		method: string;
		weights: Record<string, number>;
		zones: Array<{ code: string; label: string; range: string }>;
		features_used: string[];
		note: string;
	};
	disclaimer?: string;
	hours: ActivityRhythmHour[];
}

export async function startActivitySession(): Promise<ActivitySessionResult> {
	return apiRequest<ActivitySessionResult>('/activity/sessions/start', {
		method: 'POST',
		body: {}
	});
}

export async function heartbeatActivitySession(
	sessionId: string,
	tabSwitchDelta = 0
): Promise<ActivitySessionResult> {
	return apiRequest<ActivitySessionResult>('/activity/sessions/heartbeat', {
		method: 'POST',
		body: {
			session_id: sessionId,
			tab_switch_delta: Math.max(0, Math.min(100, Math.round(tabSwitchDelta)))
		}
	});
}

export async function stopActivitySession(
	sessionId: string,
	tabSwitchDelta = 0,
	keepalive = false
): Promise<ActivitySessionResult> {
	return apiRequest<ActivitySessionResult>('/activity/sessions/stop', {
		method: 'POST',
		keepalive,
		body: {
			session_id: sessionId,
			tab_switch_delta: Math.max(0, Math.min(100, Math.round(tabSwitchDelta)))
		}
	});
}

export async function fetchActivityToday(signal?: AbortSignal): Promise<ActivityTodaySummary> {
	return apiRequest<ActivityTodaySummary>('/activity/today', { signal });
}

export async function fetchActivityRhythm(
	days = 7,
	signal?: AbortSignal
): Promise<ActivityRhythmResponse> {
	const safeDays = Math.max(1, Math.min(30, Math.round(days)));
	return apiRequest<ActivityRhythmResponse>(`/activity/rhythm?days=${safeDays}`, { signal });
}
