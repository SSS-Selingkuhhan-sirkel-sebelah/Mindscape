import { apiRequest } from './client.js';

export type ConsentSignalKey =
	| 'typing_dynamics'
	| 'tab_activity'
	| 'idle_activity'
	| 'scroll_activity'
	| 'checkin_data'
	| 'coach_llm'
	| 'focus_notes';

export type QuestAction = 'mulai' | 'selesai' | 'nanti' | 'lewati';
export type QuestStatus =
	'offered' | 'shown' | 'pending' | 'started' | 'later' | 'skipped' | 'done';

export interface UserProfile {
	id: string;
	displayName: string;
	email?: string;
	timezone: string;
	isDemo: boolean;
}

export interface ConsentEntry {
	signal: string;
	granted: boolean;
	policyVersion?: string;
	grantedAt?: string | null;
	revokedAt?: string | null;
	updatedAt?: string | null;
}

export interface ConsentsData {
	availableSignals: string[];
	map: Partial<Record<ConsentSignalKey, boolean>>;
	entries: ConsentEntry[];
}

export interface SafetyChannel {
	name: string;
	contact: string;
	note?: string;
}

export interface SafetyStatusData {
	active: boolean;
	pausedQuests: boolean;
	trigger?: string | null;
	severity?: string | null;
	eventId?: string | null;
	title?: string | null;
	message?: string | null;
	disclaimer?: string | null;
	channels: SafetyChannel[];
}

export interface CoachInsightData {
	insight: string;
	saran: string[];
	alasan: string[];
	inputSummary: Record<string, unknown>;
	fallbackUsed: boolean;
	disclaimer: string | null;
	baselineReady: boolean | null;
	dataDays: number | null;
	model: string | null;
	latencyMs: number | null;
	safety: SafetyStatusData | null;
	raw: Record<string, unknown>;
}

export type CoachScope = 'on_topic' | 'off_topic' | 'app_info';

export interface CoachTicketData {
	kind: string;
	domains: string[];
	handledBy: string;
	reason?: string | null;
}

export interface CoachChatData {
	threadId: string;
	reply: string;
	saran: string[];
	scope: CoachScope | null;
	ticket?: CoachTicketData | null;
	inputSummary: Record<string, unknown>;
	fallbackUsed: boolean;
	disclaimer: string | null;
	model: string | null;
	latencyMs: number | null;
	safety: SafetyStatusData | null;
	raw: Record<string, unknown>;
}

export interface InsightsTodayData {
	status: 'belum_ada_data' | 'belajar_baseline' | 'siap';
	stressScore: number | null;
	stressBaseline: number | null;
	stressSigma: number | null;
	focusScore: number | null;
	focusBaseline: number | null;
	sleepHours: number | null;
	sleepBaseline: number | null;
	mood: number | null;
	confidence: string | null;
	activeDays: number | null;
	baselineReady: boolean | null;
	conditions: string[];
	topFactors: string[];
	explainerPoints: string[];
	raw: Record<string, unknown>;
}

export interface ForecastData {
	status: 'belum_ada_data' | 'belum_cukup_data' | 'siap';
	riskPct: number | null;
	riskLabel: string | null;
	daysNeeded: number | null;
	confidence: string | null;
	drivers: string[];
	raw: Record<string, unknown>;
}

export interface QuestItem {
	logId: string;
	title: string;
	duration: string;
	reason: string;
	status: QuestStatus;
	category?: string;
	conditionCode?: string;
}

export interface QuestsTodayData {
	pausedBySafety: boolean;
	quests: QuestItem[];
	raw: Record<string, unknown>;
}

export interface WeeklyReflectionData {
	status: 'belum_ada_data' | 'belum_cukup_data' | 'siap';
	periodStart: string | null;
	periodEnd: string | null;
	summary: string | null;
	stressAvg: number | null;
	stressDelta: number | null;
	focusAvg: number | null;
	focusDelta: number | null;
	sleepAvg: number | null;
	sleepDelta: number | null;
	moodAvg: number | null;
	checkinDays: number | null;
	questCompleted: number | null;
	questTotal: number | null;
	bestDay: string | null;
	hardestDay: string | null;
	reflections: string[];
	raw: Record<string, unknown>;
}

const MONTH_SHORT_ID = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'Mei',
	'Jun',
	'Jul',
	'Agu',
	'Sep',
	'Okt',
	'Nov',
	'Des'
];

function isRecord(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asString(v: unknown): string | null {
	return typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;
}

function asNumber(v: unknown): number | null {
	if (typeof v === 'number' && Number.isFinite(v)) return v;
	if (typeof v === 'string' && v.trim() !== '') {
		const n = Number(v);
		if (Number.isFinite(n)) return n;
	}
	return null;
}

function asBoolean(v: unknown): boolean {
	return v === true;
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number | null {
	for (const key of keys) {
		const val = asNumber(obj[key]);
		if (val !== null) return val;
	}
	return null;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
	for (const key of keys) {
		const val = asString(obj[key]);
		if (val !== null) return val;
	}
	return null;
}

function formatIsoShortDate(iso: string): string {
	const parts = iso.split('-');
	if (parts.length !== 3) return iso;
	const monthIdx = Number(parts[1]) - 1;
	const day = Number(parts[2]);
	if (Number.isNaN(monthIdx) || Number.isNaN(day) || !MONTH_SHORT_ID[monthIdx]) return iso;
	return `${day} ${MONTH_SHORT_ID[monthIdx]}`;
}

function formatNumId(val: number, maxDigits = 1): string {
	return new Intl.NumberFormat('id-ID', {
		minimumFractionDigits: 0,
		maximumFractionDigits: maxDigits
	}).format(val);
}

function normalizeStringList(value: unknown): string[] {
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return trimmed ? [trimmed] : [];
	}
	if (Array.isArray(value)) {
		const out: string[] = [];
		for (const item of value) {
			if (typeof item === 'string' && item.trim()) {
				out.push(item.trim());
			} else if (isRecord(item)) {
				const text =
					pickString(item, [
						'question',
						'text',
						'title',
						'label',
						'message',
						'summary',
						'description'
					]) ?? null;
				if (text) out.push(text);
			}
		}
		return out;
	}
	if (isRecord(value)) {
		const text = pickString(value, ['summary', 'text', 'reason', 'message', 'headline']);
		if (text) return [text];
	}
	return [];
}

function parseHelpResources(rawList: unknown): SafetyChannel[] {
	const channels: SafetyChannel[] = [];
	if (!Array.isArray(rawList)) return channels;
	for (const ch of rawList) {
		if (!isRecord(ch)) continue;
		const name = pickString(ch, ['name', 'title', 'label']) ?? 'Layanan Bantuan';
		const contact = pickString(ch, ['contact', 'number', 'phone', 'value', 'tel']) ?? '';
		const note = pickString(ch, ['note', 'description', 'hours']) ?? undefined;
		if (name || contact) {
			channels.push({ name, contact, note });
		}
	}
	return channels;
}

/**
 * Mendukung dua bentuk response safety di BackendMindScape:
 * 1. `dto.SafetyStatusResponse` (`GET /safety/status`, `POST /safety/help`):
 *    `{ active, paused_quests, trigger, severity, event_id, help: { title, message, resources } }`
 * 2. `dto.CoachSafetyResponse` (`POST /coach/chat` -> `data.safety`):
 *    `{ title, message, resources, event_id, disclaimer }` (tanpa field `active`,
 *    keberadaannya menandakan safety aktif).
 */
function normalizeSafety(raw: unknown, treatAsCoachSafety = false): SafetyStatusData | null {
	if (!isRecord(raw)) return null;

	const helpObj = isRecord(raw.help) ? raw.help : null;
	const resourcesRaw =
		(helpObj ? helpObj.resources : undefined) ??
		raw.resources ??
		raw.channels ??
		raw.help_channels ??
		[];
	const channels = parseHelpResources(resourcesRaw);

	const eventId = pickString(raw, ['event_id', 'safety_event_id', 'id']);
	const active = treatAsCoachSafety
		? true
		: raw.active === true || Boolean(eventId && raw.active !== false);
	const pausedQuests = treatAsCoachSafety
		? true
		: raw.paused_quests === true || raw.paused_by_safety === true || active;

	const title =
		(helpObj ? pickString(helpObj, ['title']) : null) ?? pickString(raw, ['title', 'headline']);
	const message =
		(helpObj ? pickString(helpObj, ['message']) : null) ??
		pickString(raw, ['message', 'copy', 'notice']);
	const disclaimer =
		pickString(raw, ['disclaimer']) ?? (helpObj ? pickString(helpObj, ['disclaimer']) : null);

	return {
		active,
		pausedQuests,
		trigger: pickString(raw, ['trigger', 'reason']),
		severity: pickString(raw, ['severity', 'level']),
		eventId,
		title,
		message,
		disclaimer,
		channels
	};
}

function normalizeQuestStatus(raw: unknown): QuestStatus {
	const s = asString(raw)?.toLowerCase();
	if (s === 'done' || s === 'selesai' || s === 'completed') return 'done';
	if (s === 'started' || s === 'mulai') return 'started';
	if (s === 'later' || s === 'nanti') return 'later';
	if (s === 'skipped' || s === 'lewati') return 'skipped';
	if (s === 'shown') return 'shown';
	if (s === 'pending') return 'pending';
	return 'offered';
}

function normalizeCoachScope(
	raw: unknown,
	ticketKind: string | null,
	reply: string
): CoachScope | null {
	const s = asString(raw)?.toLowerCase();
	if (s === 'on_topic' || s === 'off_topic' || s === 'app_info') return s;

	const kind = ticketKind?.toLowerCase();
	if (kind === 'app_info') return 'app_info';
	if (kind === 'off_topic' || kind === 'nonsense') return 'off_topic';
	if (
		kind === 'greeting' ||
		kind === 'wellbeing' ||
		kind === 'data_query' ||
		kind === 'recommendation'
	) {
		return 'on_topic';
	}

	// Fallback deteksi respons deterministik dari `services/coach_scope.go`.
	const lower = reply.toLowerCase();
	if (lower.startsWith('maaf, pertanyaan itu di luar cakupan mindscape coach')) {
		return 'off_topic';
	}
	if (lower.startsWith('mindscape adalah aplikasi pendamping refleksi kesejahteraan')) {
		return 'app_info';
	}
	return 'on_topic';
}

export async function fetchMe(signal?: AbortSignal): Promise<UserProfile> {
	const raw = await apiRequest<unknown>('/me', { signal });
	const obj = isRecord(raw) ? raw : {};
	const userObj = isRecord(obj.user) ? obj.user : obj;
	return {
		id: pickString(userObj, ['id', 'user_id']) ?? '',
		displayName: pickString(userObj, ['display_name', 'name']) ?? 'Pengguna',
		email: pickString(userObj, ['email']) ?? undefined,
		timezone: pickString(userObj, ['timezone']) ?? 'Asia/Jakarta',
		isDemo: asBoolean(userObj.is_demo)
	};
}

export async function startDemoSession(timezone?: string): Promise<UserProfile> {
	const tz =
		timezone ||
		(typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '') ||
		'Asia/Jakarta';
	const raw = await apiRequest<unknown>('/demo/start', {
		method: 'POST',
		body: { timezone: tz },
		skipAuthExpiredEvent: true
	});
	const obj = isRecord(raw) ? raw : {};
	const userObj = isRecord(obj.user) ? obj.user : {};
	return {
		id: pickString(userObj, ['id']) ?? '',
		displayName: pickString(userObj, ['display_name', 'name']) ?? 'Mode Demo',
		email: pickString(userObj, ['email']) ?? undefined,
		timezone: pickString(userObj, ['timezone']) ?? tz,
		isDemo: true
	};
}

function parseConsentsPayload(raw: unknown): ConsentsData | null {
	if (!isRecord(raw)) return null;
	const availableSignals = Array.isArray(raw.available_signals)
		? raw.available_signals.filter((s): s is string => typeof s === 'string')
		: [];

	const map: Partial<Record<ConsentSignalKey, boolean>> = {};
	const entries: ConsentEntry[] = [];

	const consentsRaw = raw.consents ?? raw.signals ?? raw.items;
	if (!Array.isArray(consentsRaw) && availableSignals.length === 0) return null;

	if (Array.isArray(consentsRaw)) {
		for (const item of consentsRaw) {
			if (!isRecord(item)) continue;
			const sig = pickString(item, ['signal', 'key', 'name']);
			if (!sig) continue;
			const granted = asBoolean(item.granted);
			map[sig as ConsentSignalKey] = granted;
			entries.push({
				signal: sig,
				granted,
				policyVersion: pickString(item, ['policy_version']) ?? undefined,
				grantedAt: pickString(item, ['granted_at']),
				revokedAt: pickString(item, ['revoked_at']),
				updatedAt: pickString(item, ['updated_at'])
			});
		}
	}

	return { availableSignals, map, entries };
}

export async function fetchConsents(signal?: AbortSignal): Promise<ConsentsData> {
	const raw = await apiRequest<unknown>('/consents', { signal });
	return parseConsentsPayload(raw) ?? { availableSignals: [], map: {}, entries: [] };
}

export async function updateConsents(
	signals: Partial<Record<ConsentSignalKey, boolean>>,
	policyVersion = 'v1'
): Promise<ConsentsData> {
	const raw = await apiRequest<unknown>('/consents', {
		method: 'PUT',
		body: {
			signals,
			policy_version: policyVersion
		}
	});
	return parseConsentsPayload(raw) ?? fetchConsents();
}

export async function fetchCoachInsight(signal?: AbortSignal): Promise<CoachInsightData> {
	const raw = await apiRequest<unknown>('/coach/insight', { signal });
	const obj = isRecord(raw) ? raw : {};

	const insight =
		pickString(obj, ['insight', 'headline', 'summary', 'message']) ??
		'Ringkasan harian Coach tersedia berdasarkan data terstrukturmu.';
	// Sesuai `dto.CoachInsightResponse` & `parseCoachInsight`: maks 3 saran dan 5 alasan.
	const saran = normalizeStringList(obj.saran).slice(0, 3);
	const alasan = normalizeStringList(obj.alasan).slice(0, 5);
	const inputSummary = isRecord(obj.input_summary) ? obj.input_summary : {};
	const baselineReady =
		typeof inputSummary.baseline_ready === 'boolean' ? inputSummary.baseline_ready : null;
	const dataDays = pickNumber(inputSummary, ['data_days', 'active_days']);
	const fallbackUsed = asBoolean(obj.fallback_used);
	const disclaimer = pickString(obj, ['disclaimer']);
	const model = pickString(obj, ['model']);
	const latencyMs = pickNumber(obj, ['latency_ms']);
	const safety = obj.safety ? normalizeSafety(obj.safety, true) : null;

	return {
		insight,
		saran,
		alasan,
		inputSummary,
		baselineReady,
		dataDays,
		fallbackUsed,
		disclaimer,
		model,
		latencyMs,
		safety,
		raw: obj
	};
}

export async function sendCoachChat(
	message: string,
	threadId?: string | null
): Promise<CoachChatData> {
	const payload: { message: string; thread_id?: string } = { message };
	if (threadId && threadId.trim()) {
		payload.thread_id = threadId.trim();
	}

	const raw = await apiRequest<unknown>('/coach/chat', {
		method: 'POST',
		body: payload
	});
	const obj = isRecord(raw) ? raw : {};

	const safety = obj.safety ? normalizeSafety(obj.safety, true) : null;
	const reply =
		pickString(obj, ['reply', 'response', 'message']) ??
		safety?.message ??
		'Terima kasih sudah berbagi. Aku mencatat pesanmu.';

	// Sesuai `dto.CoachChatResponse`: `thread_id`, `reply`, `saran`, `safety`, `ticket`, `input_summary`, `fallback_used`, `disclaimer`.
	const saran = normalizeStringList(obj.saran).slice(0, 3);
	const ticketObj = isRecord(obj.ticket) ? obj.ticket : null;
	const ticket: CoachTicketData | null = ticketObj
		? {
				kind: pickString(ticketObj, ['kind']) ?? '',
				domains: Array.isArray(ticketObj.domains)
					? ticketObj.domains.filter((d): d is string => typeof d === 'string')
					: [],
				handledBy: pickString(ticketObj, ['handled_by']) ?? '',
				reason: pickString(ticketObj, ['reason'])
			}
		: null;
	const scope = safety ? null : normalizeCoachScope(obj.scope, ticket?.kind ?? null, reply);
	const inputSummary = isRecord(obj.input_summary) ? obj.input_summary : {};

	return {
		threadId: pickString(obj, ['thread_id']) ?? threadId ?? '',
		reply,
		saran,
		scope,
		ticket,
		inputSummary,
		fallbackUsed: asBoolean(obj.fallback_used),
		disclaimer: pickString(obj, ['disclaimer']),
		model: pickString(obj, ['model']),
		latencyMs: pickNumber(obj, ['latency_ms']),
		safety,
		raw: obj
	};
}

/**
 * Memetakan `dto.InsightTodayResponse`:
 * `{ date, summary, trend, insight, explainer: { question, factors: TopFactorResponse[] }, learning_baseline, data_days, disclaimer }`
 */
export async function fetchInsightsToday(signal?: AbortSignal): Promise<InsightsTodayData> {
	const raw = await apiRequest<unknown>('/insights/today', { signal });
	const obj = isRecord(raw) ? raw : {};

	const summaryObj = isRecord(obj.summary) ? obj.summary : null;
	const dataDays =
		pickNumber(obj, ['data_days']) ?? (summaryObj ? pickNumber(summaryObj, ['data_days']) : null);
	const baselineReady = summaryObj
		? typeof summaryObj.baseline_ready === 'boolean'
			? summaryObj.baseline_ready
			: null
		: null;
	const learningBaseline =
		typeof obj.learning_baseline === 'boolean' ? obj.learning_baseline : baselineReady === false;

	let status: InsightsTodayData['status'] = 'siap';
	if (!summaryObj || dataDays === 0) {
		status = 'belum_ada_data';
	} else if (learningBaseline || baselineReady === false) {
		status = 'belajar_baseline';
	}

	const stressScore = summaryObj ? pickNumber(summaryObj, ['stress_score']) : null;
	const focusScore = summaryObj ? pickNumber(summaryObj, ['focus_score']) : null;
	const sleepHours = summaryObj ? pickNumber(summaryObj, ['sleep_hours']) : null;
	const mood = summaryObj ? pickNumber(summaryObj, ['mood_avg', 'mood']) : null;
	const stressSigma = summaryObj ? pickNumber(summaryObj, ['deviation_sigma']) : null;
	const confidence = summaryObj ? pickString(summaryObj, ['confidence']) : null;
	const conditions = summaryObj ? normalizeStringList(summaryObj.conditions) : [];

	const explainerObj = isRecord(obj.explainer) ? obj.explainer : null;
	const rawFactors =
		(explainerObj && Array.isArray(explainerObj.factors) ? explainerObj.factors : null) ??
		(summaryObj && Array.isArray(summaryObj.top_factors) ? summaryObj.top_factors : []);

	const topFactors: string[] = [];
	const explainerPoints: string[] = [];
	let stressBaseline: number | null = null;
	let sleepBaseline: number | null = null;

	for (const factor of rawFactors) {
		if (!isRecord(factor)) continue;
		const code = pickString(factor, ['code']) ?? '';
		const label = pickString(factor, ['label']) ?? code;
		const value = pickNumber(factor, ['value']);
		const baseline = pickNumber(factor, ['baseline']);
		const sigma = pickNumber(factor, ['deviation_sigma']);

		if (label) topFactors.push(label);
		if (code === 'sleep_hours' && baseline !== null) {
			sleepBaseline = baseline;
		}
		if ((code === 'stress' || code === 'stress_score') && baseline !== null) {
			stressBaseline = baseline;
		}

		if (label && value !== null && baseline !== null) {
			const sigmaPart =
				sigma !== null
					? `, ${sigma > 0 ? '+' : sigma < 0 ? '−' : ''}${formatNumId(Math.abs(sigma), 1)}σ`
					: '';
			explainerPoints.push(
				`${label}: ${formatNumId(value, 1)} (baseline ${formatNumId(baseline, 1)}${sigmaPart})`
			);
		} else if (label) {
			explainerPoints.push(label);
		}
	}

	return {
		status,
		stressScore,
		stressBaseline,
		stressSigma,
		focusScore,
		focusBaseline: null,
		sleepHours,
		sleepBaseline,
		mood,
		confidence,
		activeDays: dataDays,
		baselineReady,
		conditions,
		topFactors,
		explainerPoints,
		raw: obj
	};
}

/**
 * Memetakan `dto.ForecastResponse`:
 * `{ status, data_days, days_needed, summary: { average_risk, peak_risk, peak_date, direction, risk_level }, drivers, forecast }`
 */
export async function fetchForecast(signal?: AbortSignal): Promise<ForecastData> {
	const raw = await apiRequest<unknown>('/forecast', { signal });
	const obj = isRecord(raw) ? raw : {};

	const statusRaw = pickString(obj, ['status'])?.toLowerCase();
	const status: ForecastData['status'] =
		statusRaw === 'belum_ada_data'
			? 'belum_ada_data'
			: statusRaw === 'belum_cukup_data'
				? 'belum_cukup_data'
				: 'siap';

	const summaryObj = isRecord(obj.summary) ? obj.summary : null;
	let riskVal =
		(summaryObj ? pickNumber(summaryObj, ['peak_risk', 'average_risk']) : null) ??
		pickNumber(obj, ['peak_risk', 'average_risk', 'burnout_risk']);

	const forecastArr = Array.isArray(obj.forecast) ? obj.forecast : [];
	if (riskVal === null && forecastArr.length > 0) {
		const vals: number[] = [];
		for (const pt of forecastArr) {
			if (!isRecord(pt)) continue;
			const v = pickNumber(pt, ['burnout_risk', 'risk', 'value']);
			if (v !== null) vals.push(v);
		}
		if (vals.length > 0) {
			riskVal = Math.max(...vals);
		}
	}

	let riskPct: number | null = null;
	if (riskVal !== null) {
		riskPct = riskVal <= 1 ? Math.round(riskVal * 100) : Math.round(riskVal);
	}

	const daysNeeded = pickNumber(obj, ['days_needed']);
	const riskLabel =
		(summaryObj ? pickString(summaryObj, ['risk_level', 'direction']) : null) ??
		(riskPct !== null ? (riskPct >= 65 ? 'tinggi' : riskPct >= 40 ? 'sedang' : 'rendah') : null);

	return {
		status,
		riskPct,
		riskLabel,
		daysNeeded,
		confidence: pickString(obj, ['method', 'confidence']),
		drivers: normalizeStringList(obj.drivers),
		raw: obj
	};
}

/**
 * Memetakan `dto.QuestTodayResponse` & `dto.QuestItemResponse`:
 * `{ date, time_bucket, paused_by_safety, conditions, quests: [{ log_id, title, description, category, duration_min, status, coach_text, explanation, condition_code }] }`
 */
export async function fetchQuestsToday(signal?: AbortSignal): Promise<QuestsTodayData> {
	const raw = await apiRequest<unknown>('/quests/today', { signal });
	const obj = isRecord(raw) ? raw : {};
	const pausedBySafety = asBoolean(obj.paused_by_safety);
	const questsRaw = Array.isArray(obj.quests) ? obj.quests : [];

	const quests: QuestItem[] = [];
	for (const item of questsRaw) {
		if (!isRecord(item)) continue;
		const logId = pickString(item, ['log_id', 'quest_log_id', 'id']);
		if (!logId) continue;

		const explanation = isRecord(item.explanation) ? item.explanation : {};
		const title = pickString(item, ['title', 'name']) ?? 'Langkah pemulihan ringan';
		const durationMin = pickNumber(item, ['duration_min', 'duration_minutes']);
		const duration = durationMin !== null ? `${durationMin} mnt` : '5–10 mnt';

		const reason =
			pickString(item, ['coach_text', 'description']) ??
			pickString(explanation, ['reason', 'summary', 'message', 'condition']) ??
			'Dipilih sesuai kondisimu hari ini.';

		const conditionCode =
			pickString(item, ['condition_code']) ??
			pickString(explanation, ['condition_code', 'condition']) ??
			undefined;

		quests.push({
			logId,
			title,
			duration,
			reason,
			status: normalizeQuestStatus(item.status),
			category: pickString(item, ['category']) ?? undefined,
			conditionCode
		});
	}

	return {
		pausedBySafety,
		quests: quests.slice(0, 3),
		raw: obj
	};
}

export async function respondQuest(
	questLogId: string,
	action: QuestAction
): Promise<{ status: QuestStatus }> {
	const raw = await apiRequest<unknown>(`/quests/${encodeURIComponent(questLogId)}/respond`, {
		method: 'POST',
		body: { action }
	});
	const obj = isRecord(raw) ? raw : {};
	return {
		status: normalizeQuestStatus(obj.status ?? action)
	};
}

export async function sendQuestFeedback(
	questLogId: string,
	action: QuestAction
): Promise<{ status: QuestStatus }> {
	const raw = await apiRequest<unknown>('/feedback', {
		method: 'POST',
		body: {
			quest_log_id: questLogId,
			action
		}
	});
	const obj = isRecord(raw) ? raw : {};
	return {
		status: normalizeQuestStatus(obj.status ?? action)
	};
}

/**
 * Memetakan `dto.WeeklyReflectionResponse`:
 * `{ status, period_start, period_end, stress: { average, delta }, focus: { average, delta }, sleep: { average, delta }, mood_average, checkin_days, quests: { issued, done, completion_pct }, best_day: { date, score }, hardest_day: { date, score }, summary, reflections }`
 */
export async function fetchWeeklyReflection(signal?: AbortSignal): Promise<WeeklyReflectionData> {
	const raw = await apiRequest<unknown>('/reflection/weekly', { signal });
	const obj = isRecord(raw) ? raw : {};

	const statusRaw = pickString(obj, ['status'])?.toLowerCase();
	const status: WeeklyReflectionData['status'] =
		statusRaw === 'belum_ada_data'
			? 'belum_ada_data'
			: statusRaw === 'belum_cukup_data'
				? 'belum_cukup_data'
				: 'siap';

	const stressObj = isRecord(obj.stress) ? obj.stress : {};
	const focusObj = isRecord(obj.focus) ? obj.focus : {};
	const sleepObj = isRecord(obj.sleep) ? obj.sleep : {};
	const questsObj = isRecord(obj.quests) ? obj.quests : {};

	const formatHighlight = (rawDay: unknown): string | null => {
		if (!isRecord(rawDay)) return asString(rawDay);
		const date = pickString(rawDay, ['date']);
		const score = pickNumber(rawDay, ['score']);
		if (!date) return null;
		const shortDate = formatIsoShortDate(date);
		return score !== null ? `${shortDate} (${formatNumId(score, 0)})` : shortDate;
	};

	return {
		status,
		periodStart: pickString(obj, ['period_start']),
		periodEnd: pickString(obj, ['period_end']),
		summary: pickString(obj, ['summary']),
		stressAvg: pickNumber(stressObj, ['average']),
		stressDelta: pickNumber(stressObj, ['delta']),
		focusAvg: pickNumber(focusObj, ['average']),
		focusDelta: pickNumber(focusObj, ['delta']),
		sleepAvg: pickNumber(sleepObj, ['average']),
		sleepDelta: pickNumber(sleepObj, ['delta']),
		moodAvg: pickNumber(obj, ['mood_average']),
		checkinDays: pickNumber(obj, ['checkin_days']),
		questCompleted: pickNumber(questsObj, ['done']),
		questTotal: pickNumber(questsObj, ['issued', 'total']),
		bestDay: formatHighlight(obj.best_day),
		hardestDay: formatHighlight(obj.hardest_day),
		reflections: normalizeStringList(obj.reflections).slice(0, 2),
		raw: obj
	};
}

export async function fetchSafetyStatus(signal?: AbortSignal): Promise<SafetyStatusData> {
	const raw = await apiRequest<unknown>('/safety/status', { signal });
	return (
		normalizeSafety(raw, false) ?? {
			active: false,
			pausedQuests: false,
			channels: []
		}
	);
}

export async function triggerSafetyHelp(
	trigger: 'manual_button' | 'mood_streak' = 'manual_button'
): Promise<SafetyStatusData> {
	const raw = await apiRequest<unknown>('/safety/help', {
		method: 'POST',
		body: { trigger }
	});
	return (
		normalizeSafety(raw, false) ?? {
			active: true,
			pausedQuests: true,
			trigger,
			channels: []
		}
	);
}

export async function acknowledgeSafetyEvent(eventId: string): Promise<SafetyStatusData> {
	const raw = await apiRequest<unknown>(
		`/safety/events/${encodeURIComponent(eventId)}/acknowledge`,
		{
			method: 'POST'
		}
	);
	return (
		normalizeSafety(raw, false) ?? {
			active: false,
			pausedQuests: false,
			channels: []
		}
	);
}
