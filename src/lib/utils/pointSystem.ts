import type { ApiCheckinItem, ApiTrendPoint } from '#lib/api/mindscape.js';
import { formatShortDate } from '#lib/mock/demo.js';
import type { DailyProductiveRecord } from '#lib/stores/productiveTime.svelte.js';
import type { DailyMetric } from '#lib/types/domain.js';

export type PointTier = 'belum_diisi' | 'minimal' | 'sedang' | 'maksimal';
export type ScaleLevel = 1 | 2 | 3 | 4 | 5;
export type MenuPlaygroundId = 'checkin' | 'focus_room' | 'recovery' | 'rhythm';

export interface PointOptionRule {
	level: ScaleLevel;
	label: string;
	stressPoints: number;
	focusPoints: number;
	statement: string;
}

export interface SleepBracketRule {
	id: string;
	label: string;
	minHours: number;
	maxHours: number;
	stressPoints: number;
	focusPoints: number;
	statement: string;
}

export interface PointSystemConfig {
	menuMax: Record<MenuPlaygroundId, number>;
	stressSelf: Record<ScaleLevel, PointOptionRule>;
	mood: Record<ScaleLevel, PointOptionRule>;
	energy: Record<ScaleLevel, PointOptionRule>;
	sleepBrackets: SleepBracketRule[];
}

export const MENU_MAX_POINTS: Record<MenuPlaygroundId, number> = {
	checkin: 35,
	focus_room: 35,
	recovery: 15,
	rhythm: 15
};

export const STRESS_SELF_POINTS: Record<ScaleLevel, PointOptionRule> = {
	1: {
		level: 1,
		label: 'Tenang',
		stressPoints: 1,
		focusPoints: 12,
		statement: 'Pikiran tenang · beban terasa minimal'
	},
	2: {
		level: 2,
		label: 'Ringan',
		stressPoints: 3,
		focusPoints: 9,
		statement: 'Tekanan ringan dan masih terkendali'
	},
	3: {
		level: 3,
		label: 'Sedang',
		stressPoints: 6,
		focusPoints: 6,
		statement: 'Beban di titik tengah · jaga ritme jeda'
	},
	4: {
		level: 4,
		label: 'Tinggi',
		stressPoints: 9,
		focusPoints: 3,
		statement: 'Tekanan tinggi · kurangi beban bertahap'
	},
	5: {
		level: 5,
		label: 'Tertekan',
		stressPoints: 12,
		focusPoints: 1,
		statement: 'Tekanan puncak · prioritaskan ruang istirahat'
	}
};

export const MOOD_POINTS: Record<ScaleLevel, PointOptionRule> = {
	1: {
		level: 1,
		label: 'Berat',
		stressPoints: 8,
		focusPoints: 1,
		statement: 'Suasana hati terasa berat'
	},
	2: {
		level: 2,
		label: 'Kurang',
		stressPoints: 6,
		focusPoints: 3,
		statement: 'Suasana hati kurang nyaman'
	},
	3: {
		level: 3,
		label: 'Biasa',
		stressPoints: 4,
		focusPoints: 5,
		statement: 'Suasana hati berada di titik tengah'
	},
	4: {
		level: 4,
		label: 'Cukup',
		stressPoints: 2,
		focusPoints: 7,
		statement: 'Suasana hati cukup stabil'
	},
	5: {
		level: 5,
		label: 'Baik',
		stressPoints: 1,
		focusPoints: 8,
		statement: 'Suasana hati sangat baik'
	}
};

export const ENERGY_POINTS: Record<ScaleLevel, PointOptionRule> = {
	1: {
		level: 1,
		label: 'Sangat rendah',
		stressPoints: 7,
		focusPoints: 1,
		statement: 'Energi minimal · butuh pemulihan'
	},
	2: {
		level: 2,
		label: 'Rendah',
		stressPoints: 5,
		focusPoints: 3,
		statement: 'Energi mulai menurun'
	},
	3: {
		level: 3,
		label: 'Sedang',
		stressPoints: 4,
		focusPoints: 4,
		statement: 'Energi di level tengah'
	},
	4: {
		level: 4,
		label: 'Baik',
		stressPoints: 2,
		focusPoints: 6,
		statement: 'Energi cukup kuat untuk fokus'
	},
	5: {
		level: 5,
		label: 'Penuh',
		stressPoints: 1,
		focusPoints: 7,
		statement: 'Energi penuh dan siap produktif'
	}
};

export const SLEEP_POINT_RULES: SleepBracketRule[] = [
	{
		id: 'very_short',
		label: '< 5,0 jam',
		minHours: 0,
		maxHours: 5.0,
		stressPoints: 8,
		focusPoints: 1,
		statement: 'Tidur sangat singkat (< 5 jam)'
	},
	{
		id: 'short',
		label: '5,0–5,9 jam',
		minHours: 5.0,
		maxHours: 6.0,
		stressPoints: 6,
		focusPoints: 3,
		statement: 'Tidur kurang dari ideal (5–5,9 jam)'
	},
	{
		id: 'light',
		label: '6,0–6,9 jam',
		minHours: 6.0,
		maxHours: 7.0,
		stressPoints: 4,
		focusPoints: 5,
		statement: 'Tidur cukup ringan (6–6,9 jam)'
	},
	{
		id: 'ideal',
		label: '7,0–8,5 jam',
		minHours: 7.0,
		maxHours: 8.51,
		stressPoints: 1,
		focusPoints: 8,
		statement: 'Durasi tidur ideal (7–8,5 jam)'
	},
	{
		id: 'long',
		label: '> 8,5 jam',
		minHours: 8.51,
		maxHours: 24,
		stressPoints: 2,
		focusPoints: 6,
		statement: 'Tidur panjang (> 8,5 jam)'
	}
];

export const DEFAULT_POINT_CONFIG: PointSystemConfig = {
	menuMax: MENU_MAX_POINTS,
	stressSelf: STRESS_SELF_POINTS,
	mood: MOOD_POINTS,
	energy: ENERGY_POINTS,
	sleepBrackets: SLEEP_POINT_RULES
};

const RESTORATIVE_TAG_HINTS = [
	'olahraga',
	'istirahat',
	'tidur_cukup',
	'tidur cukup',
	'fokus_baik',
	'fokus baik'
];
const STRAIN_TAG_HINTS = ['deadline', 'kurang_tidur', 'kurang tidur', 'rapat_padat', 'rapat padat'];

function clampInt(val: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, Math.round(val)));
}

export function clampScaleLevel(
	value: number | null | undefined,
	fallback: ScaleLevel = 3
): ScaleLevel {
	if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
	const rounded = Math.round(value);
	if (rounded <= 1) return 1;
	if (rounded === 2) return 2;
	if (rounded === 3) return 3;
	if (rounded === 4) return 4;
	return 5;
}

export function resolvePointTier(earned: number, maxPoints: number, filled: boolean): PointTier {
	if (!filled || maxPoints <= 0) return 'belum_diisi';
	const ratio = earned / maxPoints;
	if (ratio >= 0.72) return 'maksimal';
	if (ratio >= 0.42) return 'sedang';
	return 'minimal';
}

export function tierLabel(tier: PointTier): string {
	switch (tier) {
		case 'maksimal':
			return 'Maksimal';
		case 'sedang':
			return 'Tengah';
		case 'minimal':
			return 'Minimal';
		default:
			return 'Belum diisi';
	}
}

export interface CheckinPointInput {
	filled: boolean;
	mood?: number | null;
	energy?: number | null;
	subjectiveStress?: number | null;
	sleepHours?: number | null;
	tags?: string[];
}

export interface CheckinPointBreakdown {
	filled: boolean;
	maxPoints: number;
	earnedPoints: number;
	stressPoints: number;
	focusPoints: number;
	tier: PointTier;
	statement: string;
	stressSelfRule: PointOptionRule;
	moodRule: PointOptionRule;
	energyRule: PointOptionRule;
	sleepRule: SleepBracketRule;
}

function pickSleepRule(hours: number, brackets: SleepBracketRule[]): SleepBracketRule {
	const safe = Number.isFinite(hours) ? Math.max(0, Math.min(24, hours)) : 7;
	return (
		brackets.find((b) => safe >= b.minHours && safe < b.maxHours) ?? brackets[brackets.length - 1]
	);
}

/**
 * Menghitung poin Check-in Harian (default maks 35 poin) dengan pernyataan per poin
 * untuk Stres yang dirasa (1-5), Mood (1-5), Energi (1-5), dan Jam tidur.
 */
export function evaluateCheckinPoints(
	input: CheckinPointInput,
	config: PointSystemConfig = DEFAULT_POINT_CONFIG
): CheckinPointBreakdown {
	const maxPoints = config.menuMax.checkin;
	const stressSelfRule = config.stressSelf[clampScaleLevel(input.subjectiveStress, 3)];
	const moodRule = config.mood[clampScaleLevel(input.mood, 3)];
	const energyRule = config.energy[clampScaleLevel(input.energy, 3)];
	const sleepRule = pickSleepRule(input.sleepHours ?? 7, config.sleepBrackets);

	if (!input.filled) {
		return {
			filled: false,
			maxPoints,
			earnedPoints: 0,
			stressPoints: 0,
			focusPoints: 0,
			tier: 'belum_diisi',
			statement: 'Isi Check-in 30 detik untuk langsung memasukkan poin ke indeks harian.',
			stressSelfRule,
			moodRule,
			energyRule,
			sleepRule
		};
	}

	let rawStress =
		stressSelfRule.stressPoints +
		moodRule.stressPoints +
		energyRule.stressPoints +
		sleepRule.stressPoints;
	let rawFocus =
		stressSelfRule.focusPoints +
		moodRule.focusPoints +
		energyRule.focusPoints +
		sleepRule.focusPoints;

	const normalizedTags = (input.tags ?? []).map((t) => t.trim().toLowerCase());
	const hasRestorative = normalizedTags.some((t) =>
		RESTORATIVE_TAG_HINTS.some((h) => t.includes(h))
	);
	const hasStrain = normalizedTags.some((t) => STRAIN_TAG_HINTS.some((h) => t.includes(h)));
	if (hasRestorative && !hasStrain) {
		rawFocus += 1;
		rawStress -= 1;
	} else if (hasStrain && !hasRestorative) {
		rawStress += 1;
		rawFocus -= 1;
	}

	const stressPoints = clampInt(rawStress, 1, maxPoints);
	const focusPoints = clampInt(rawFocus, 1, maxPoints);
	const earnedPoints = focusPoints;
	const tier = resolvePointTier(earnedPoints, maxPoints, true);

	return {
		filled: true,
		maxPoints,
		earnedPoints,
		stressPoints,
		focusPoints,
		tier,
		statement: `${stressSelfRule.statement} · ${sleepRule.statement}`,
		stressSelfRule,
		moodRule,
		energyRule,
		sleepRule
	};
}

export interface FocusRoomPointInput {
	tasksCount: number;
	doneTasksCount: number;
	heavyDoneCount?: number;
	completedSessions: number;
	focusWindowCount?: number;
	activeSecondsInFocus?: number;
	tabLeaveCount?: number;
	idleRatio?: number;
	errorRate?: number;
}

export interface MenuPointResult {
	id: MenuPlaygroundId;
	label: string;
	href: string;
	filled: boolean;
	maxPoints: number;
	earnedPoints: number;
	stressPoints: number;
	focusPoints: number;
	tier: PointTier;
	statement: string;
}

/**
 * Menghitung poin Menu Playground Focus Room (default maks 35 poin).
 * Tetap masuk ke indeks walaupun pengguna hanya mengisi tugas, timer, atau sinyal agregat.
 */
export function evaluateFocusRoomPoints(
	input: FocusRoomPointInput,
	config: PointSystemConfig = DEFAULT_POINT_CONFIG
): MenuPointResult {
	const maxPoints = config.menuMax.focus_room;
	const tasksCount = Math.max(0, Math.round(input.tasksCount));
	const doneTasksCount = Math.max(0, Math.min(tasksCount, Math.round(input.doneTasksCount)));
	const completedSessions = Math.max(0, Math.round(input.completedSessions));
	const focusWindowCount = Math.max(0, Math.round(input.focusWindowCount ?? 0));
	const activeSec = Math.max(0, Math.round(input.activeSecondsInFocus ?? 0));

	const filled = tasksCount > 0 || completedSessions > 0 || focusWindowCount > 0 || activeSec >= 30;

	if (!filled) {
		return {
			id: 'focus_room',
			label: 'Focus Room',
			href: '/app/focus',
			filled: false,
			maxPoints,
			earnedPoints: 0,
			stressPoints: 0,
			focusPoints: 0,
			tier: 'belum_diisi',
			statement: 'Tambahkan tugas atau mulai satu sesi fokus untuk menambah poin.'
		};
	}

	// 1. Sub-poin Tugas (maks 12)
	let taskFocus = 6;
	let taskStress = 3;
	if (tasksCount > 0) {
		if (doneTasksCount === 0) {
			taskFocus = 4;
			taskStress = 4;
		} else if (doneTasksCount < tasksCount) {
			taskFocus = 8;
			taskStress = 3;
		} else {
			taskFocus = 12;
			taskStress = 1;
		}
	}

	// 2. Sub-poin Sesi & Durasi Fokus (maks 13)
	let sessionFocus = 4;
	let sessionStress = 4;
	if (completedSessions >= 1 || activeSec >= 2700) {
		sessionFocus = 13;
		sessionStress = 2;
	} else if (focusWindowCount >= 1 || activeSec >= 600) {
		sessionFocus = 9;
		sessionStress = 3;
	} else if (activeSec >= 30) {
		sessionFocus = 6;
		sessionStress = 3;
	}

	// 3. Sub-poin Stabilitas Sinyal (maks 10)
	const hasSignals = focusWindowCount > 0 || activeSec >= 60 || completedSessions > 0;
	let stabilityFocus = 6;
	let stabilityStress = 3;
	if (hasSignals) {
		const tabs = Math.max(0, input.tabLeaveCount ?? 0);
		const idle = Math.max(0, Math.min(1, input.idleRatio ?? 0));
		const err = Math.max(0, Math.min(1, input.errorRate ?? 0));
		if (tabs <= 2 && idle <= 0.25 && err <= 0.08) {
			stabilityFocus = 10;
			stabilityStress = 2;
		} else if (tabs <= 6 && idle <= 0.5 && err <= 0.15) {
			stabilityFocus = 6;
			stabilityStress = 6;
		} else {
			stabilityFocus = 2;
			stabilityStress = 10;
		}
	}

	const focusPoints = clampInt(taskFocus + sessionFocus + stabilityFocus, 1, maxPoints);
	const stressPoints = clampInt(taskStress + sessionStress + stabilityStress, 1, maxPoints);
	const earnedPoints = focusPoints;

	const parts: string[] = [];
	if (completedSessions > 0) parts.push(`${completedSessions} sesi tuntas`);
	else if (focusWindowCount > 0) parts.push(`${focusWindowCount} window sinkron`);
	if (tasksCount > 0) parts.push(`${doneTasksCount}/${tasksCount} tugas selesai`);
	if (parts.length === 0) parts.push('Aktivitas Focus Room tercatat');

	return {
		id: 'focus_room',
		label: 'Focus Room',
		href: '/app/focus',
		filled: true,
		maxPoints,
		earnedPoints,
		stressPoints,
		focusPoints,
		tier: resolvePointTier(earnedPoints, maxPoints, true),
		statement: parts.join(' · ')
	};
}

export interface RecoveryPointInput {
	completedCount: number;
	startedCount?: number;
}

/**
 * Menghitung poin Menu Langkah Ringan / Pemulihan (default maks 15 poin).
 */
export function evaluateRecoveryPoints(
	input: RecoveryPointInput,
	config: PointSystemConfig = DEFAULT_POINT_CONFIG
): MenuPointResult {
	const maxPoints = config.menuMax.recovery;
	const completed = Math.max(0, Math.round(input.completedCount));
	const started = Math.max(0, Math.round(input.startedCount ?? 0));
	const filled = completed > 0 || started > 0;

	if (!filled) {
		return {
			id: 'recovery',
			label: 'Langkah Pemulihan',
			href: '/app',
			filled: false,
			maxPoints,
			earnedPoints: 0,
			stressPoints: 0,
			focusPoints: 0,
			tier: 'belum_diisi',
			statement: 'Ambil satu jeda napas atau regangan singkat untuk poin pemulihan.'
		};
	}

	let focusPoints = 4;
	let stressPoints = 4;
	let statement = 'Jeda pemulihan baru dimulai';

	if (completed >= 3) {
		focusPoints = maxPoints;
		stressPoints = 1;
		statement = `${completed} langkah pemulihan tuntas (maksimal)`;
	} else if (completed === 2) {
		focusPoints = 11;
		stressPoints = 2;
		statement = '2 langkah pemulihan selesai';
	} else if (completed === 1) {
		focusPoints = 7;
		stressPoints = 3;
		statement = '1 langkah pemulihan selesai';
	}

	focusPoints = clampInt(focusPoints, 1, maxPoints);
	stressPoints = clampInt(stressPoints, 1, maxPoints);

	return {
		id: 'recovery',
		label: 'Langkah Pemulihan',
		href: '/app',
		filled: true,
		maxPoints,
		earnedPoints: focusPoints,
		stressPoints,
		focusPoints,
		tier: resolvePointTier(focusPoints, maxPoints, true),
		statement
	};
}

export interface RhythmPointInput {
	activeSeconds: number;
	tabSwitches?: number;
	acceptedSlotsCount?: number;
}

/**
 * Menghitung poin Menu Ritme & Waktu Aktif (default maks 15 poin).
 */
export function evaluateRhythmPoints(
	input: RhythmPointInput,
	config: PointSystemConfig = DEFAULT_POINT_CONFIG
): MenuPointResult {
	const maxPoints = config.menuMax.rhythm;
	const activeSec = Math.max(0, Math.round(input.activeSeconds));
	const tabSwitches = Math.max(0, Math.round(input.tabSwitches ?? 0));
	const acceptedSlots = Math.max(0, Math.round(input.acceptedSlotsCount ?? 0));
	const filled = activeSec >= 60 || acceptedSlots > 0;

	if (!filled) {
		return {
			id: 'rhythm',
			label: 'Ritme & Waktu Aktif',
			href: '/app/focus-dna',
			filled: false,
			maxPoints,
			earnedPoints: 0,
			stressPoints: 0,
			focusPoints: 0,
			tier: 'belum_diisi',
			statement: 'Aktif minimal 1 menit atau jadwalkan blok di Focus DNA.'
		};
	}

	let focusPoints = 5;
	let stressPoints = 4;
	if (activeSec >= 2700 || acceptedSlots >= 3) {
		focusPoints = maxPoints;
		stressPoints = 1;
	} else if (activeSec >= 900 || acceptedSlots >= 2) {
		focusPoints = 10;
		stressPoints = 3;
	}

	if (tabSwitches >= 8) {
		stressPoints = clampInt(stressPoints + 5, 1, maxPoints);
		focusPoints = clampInt(focusPoints - 3, 2, maxPoints);
	} else if (tabSwitches >= 4) {
		stressPoints = clampInt(stressPoints + 2, 1, maxPoints);
	}

	focusPoints = clampInt(focusPoints, 1, maxPoints);
	stressPoints = clampInt(stressPoints, 1, maxPoints);
	const activeMin = Math.max(1, Math.round(activeSec / 60));

	return {
		id: 'rhythm',
		label: 'Ritme & Waktu Aktif',
		href: '/app/focus-dna',
		filled: true,
		maxPoints,
		earnedPoints: focusPoints,
		stressPoints,
		focusPoints,
		tier: resolvePointTier(focusPoints, maxPoints, true),
		statement:
			acceptedSlots > 0
				? `${activeMin} mnt aktif · ${acceptedSlots} blok Focus DNA terjadwal`
				: `${activeMin} mnt aktif · ${tabSwitches}x pindah tab`
	};
}

export interface DailyPointSummaryInput {
	checkin: CheckinPointInput;
	focusRoom: FocusRoomPointInput;
	recovery: RecoveryPointInput;
	rhythm: RhythmPointInput;
}

export interface DailyPointSummary {
	hasAnyInput: boolean;
	filledMenuCount: number;
	totalMenuCount: number;
	totalEarnedPoints: number;
	totalMaxPoints: number;
	filledEarnedPoints: number;
	filledMaxPoints: number;
	stressIndex: number | null;
	focusIndex: number | null;
	tier: PointTier;
	headlineStatement: string;
	checkinDetail: CheckinPointBreakdown;
	menus: MenuPointResult[];
}

/**
 * Menggabungkan poin dari semua menu playground.
 * Walaupun hanya 1 menu yang diisi, indeks Stres (0-100) dan Indeks Fokus (0-100)
 * langsung terbentuk dari rasio poin menu yang terisi.
 */
export function computeDailyPointSummary(
	input: DailyPointSummaryInput,
	config: PointSystemConfig = DEFAULT_POINT_CONFIG
): DailyPointSummary {
	const checkinDetail = evaluateCheckinPoints(input.checkin, config);
	const checkinMenu: MenuPointResult = {
		id: 'checkin',
		label: 'Check-in Harian',
		href: '/app/checkin',
		filled: checkinDetail.filled,
		maxPoints: checkinDetail.maxPoints,
		earnedPoints: checkinDetail.earnedPoints,
		stressPoints: checkinDetail.stressPoints,
		focusPoints: checkinDetail.focusPoints,
		tier: checkinDetail.tier,
		statement: checkinDetail.statement
	};
	const focusRoomMenu = evaluateFocusRoomPoints(input.focusRoom, config);
	const recoveryMenu = evaluateRecoveryPoints(input.recovery, config);
	const rhythmMenu = evaluateRhythmPoints(input.rhythm, config);

	const menus = [checkinMenu, focusRoomMenu, recoveryMenu, rhythmMenu];
	const filledMenus = menus.filter((m) => m.filled);
	const hasAnyInput = filledMenus.length > 0;

	const totalMaxPoints = menus.reduce((acc, m) => acc + m.maxPoints, 0);
	const totalEarnedPoints = menus.reduce((acc, m) => acc + m.earnedPoints, 0);
	const filledMaxPoints = filledMenus.reduce((acc, m) => acc + m.maxPoints, 0);
	const filledEarnedPoints = filledMenus.reduce((acc, m) => acc + m.earnedPoints, 0);
	const filledStressSum = filledMenus.reduce((acc, m) => acc + m.stressPoints, 0);
	const filledFocusSum = filledMenus.reduce((acc, m) => acc + m.focusPoints, 0);

	const stressIndex =
		hasAnyInput && filledMaxPoints > 0
			? clampInt((filledStressSum / filledMaxPoints) * 100, 0, 100)
			: null;
	const focusIndex =
		hasAnyInput && filledMaxPoints > 0
			? clampInt((filledFocusSum / filledMaxPoints) * 100, 0, 100)
			: null;

	const tier = resolvePointTier(filledEarnedPoints, filledMaxPoints, hasAnyInput);

	let headlineStatement =
		'Isi salah satu menu (Check-in, Focus Room, atau Langkah Pemulihan) untuk langsung menghitung poin & indeks hari ini.';
	if (hasAnyInput) {
		if (stressIndex !== null && stressIndex >= 68) {
			headlineStatement = `Beban terpantau tinggi (${filledEarnedPoints}/${filledMaxPoints} pt dari ${filledMenus.length} menu) — ambil jeda singkat untuk menurunkan ketegangan.`;
		} else if (tier === 'maksimal') {
			headlineStatement = `Ritme terjaga optimal (${filledEarnedPoints}/${filledMaxPoints} pt dari ${filledMenus.length} menu terisi). Pertahankan pola sehatmu hari ini.`;
		} else if (tier === 'sedang') {
			headlineStatement = `Poin hari ini berada di titik tengah (${filledEarnedPoints}/${filledMaxPoints} pt dari ${filledMenus.length} menu terisi) — tetap jaga jeda teratur.`;
		} else {
			headlineStatement = `Data awal masuk (${filledEarnedPoints}/${filledMaxPoints} pt dari ${filledMenus.length} menu) — energi terlihat rendah, ringankan target hari ini.`;
		}
	}

	return {
		hasAnyInput,
		filledMenuCount: filledMenus.length,
		totalMenuCount: menus.length,
		totalEarnedPoints,
		totalMaxPoints,
		filledEarnedPoints,
		filledMaxPoints,
		stressIndex,
		focusIndex,
		tier,
		headlineStatement,
		checkinDetail,
		menus
	};
}

export interface BuildTrendParams {
	todayIso: string;
	apiTrend?: ApiTrendPoint[];
	checkins?: ApiCheckinItem[];
	productiveDays?: Record<string, DailyProductiveRecord>;
	todaySummary?: DailyPointSummary | null;
	todayCheckin?: {
		sleepHours?: number;
		mood?: number;
		energy?: number;
		subjectiveStress?: number;
		tags?: string[];
	} | null;
	baselineStress?: number;
	maxDays?: number;
}

/**
 * Menyusun data tren 14 hari dari hari pertama user punya data (tidak memaksa >= 7 hari).
 * Hari ini selalu ditonjolkan memakai data menu aktual yang sudah diisi user.
 */
export function buildPointTrendSeries(params: BuildTrendParams): DailyMetric[] {
	const {
		todayIso,
		apiTrend = [],
		checkins = [],
		productiveDays = {},
		todaySummary = null,
		todayCheckin = null,
		baselineStress = 54,
		maxDays = 14
	} = params;

	const byDate = new Map<string, DailyMetric>();

	for (const pt of apiTrend) {
		if (!pt?.date) continue;
		if (pt.stress_score === null && pt.focus_score === null) continue;
		const stress = pt.stress_score !== null ? clampInt(pt.stress_score, 0, 100) : 50;
		const focus = pt.focus_score !== null ? clampInt(pt.focus_score, 0, 100) : 50;
		byDate.set(pt.date, {
			date: pt.date,
			label: formatShortDate(pt.date),
			stress,
			baselineStress,
			focus,
			sleepHours: 0,
			screenTimeHours: 0,
			tabLeaves: 0,
			mood: 3,
			energy: 3,
			subjectiveStress: 3,
			tags: pt.conditions ?? [],
			isEpisode: (pt.deviation_sigma ?? 0) >= 1.5 || stress >= 68,
			primaryPoints: focus,
			maxPoints: 100
		});
	}

	// Masukkan data check-in aktual user walaupun belum ada skor dari backend
	for (const chk of checkins) {
		const date = chk.checkin_date;
		if (!date) continue;
		const evalChk = evaluateCheckinPoints({
			filled: true,
			mood: chk.mood,
			energy: chk.energy ?? 3,
			subjectiveStress: chk.stress_self ?? 3,
			sleepHours: chk.sleep_hours ?? 7,
			tags: chk.tags ?? []
		});
		const prod = productiveDays[date];
		const tabSwitches = prod
			? Object.values(prod.hourly ?? {}).reduce((a, b) => a + (b.tabSwitches || 0), 0)
			: 0;
		const completedSessions = prod
			? Object.values(prod.hourly ?? {}).reduce((a, b) => a + (b.completedSessions || 0), 0)
			: 0;

		const rhythmMenu = prod
			? evaluateRhythmPoints({ activeSeconds: prod.totalSeconds, tabSwitches })
			: null;
		const focusMenu =
			completedSessions > 0
				? evaluateFocusRoomPoints({
						tasksCount: 0,
						doneTasksCount: 0,
						completedSessions,
						activeSecondsInFocus: prod?.totalSeconds ?? 0,
						tabLeaveCount: tabSwitches
					})
				: null;

		const activeMenus = [
			{
				s: evalChk.stressPoints,
				f: evalChk.focusPoints,
				m: evalChk.maxPoints,
				e: evalChk.earnedPoints
			},
			...(rhythmMenu?.filled
				? [
						{
							s: rhythmMenu.stressPoints,
							f: rhythmMenu.focusPoints,
							m: rhythmMenu.maxPoints,
							e: rhythmMenu.earnedPoints
						}
					]
				: []),
			...(focusMenu?.filled
				? [
						{
							s: focusMenu.stressPoints,
							f: focusMenu.focusPoints,
							m: focusMenu.maxPoints,
							e: focusMenu.earnedPoints
						}
					]
				: [])
		];

		const sumMax = activeMenus.reduce((acc, x) => acc + x.m, 0);
		const sumStress = activeMenus.reduce((acc, x) => acc + x.s, 0);
		const sumFocus = activeMenus.reduce((acc, x) => acc + x.f, 0);
		const sumEarned = activeMenus.reduce((acc, x) => acc + x.e, 0);

		const existing = byDate.get(date);
		const pointStress = clampInt((sumStress / sumMax) * 100, 0, 100);
		const pointFocus = clampInt((sumFocus / sumMax) * 100, 0, 100);

		byDate.set(date, {
			date,
			label: formatShortDate(date),
			stress: existing ? existing.stress : pointStress,
			baselineStress,
			focus: existing ? existing.focus : pointFocus,
			sleepHours: chk.sleep_hours ?? existing?.sleepHours ?? 0,
			screenTimeHours: prod ? Number((prod.totalSeconds / 3600).toFixed(1)) : 0,
			tabLeaves: tabSwitches,
			mood: clampScaleLevel(chk.mood, 3),
			energy: clampScaleLevel(chk.energy, 3),
			subjectiveStress: clampScaleLevel(chk.stress_self, 3),
			tags: chk.tags ?? [],
			isEpisode: (existing ? existing.stress : pointStress) >= 68,
			primaryPoints: sumEarned,
			maxPoints: sumMax,
			filledMenus: activeMenus.length
		});
	}

	// Masukkan hari produktif (Focus Room / Activity) walaupun user belum check-in di hari tersebut
	for (const [date, prod] of Object.entries(productiveDays)) {
		if (!date || byDate.has(date)) continue;
		const tabSwitches = Object.values(prod.hourly ?? {}).reduce(
			(a, b) => a + (b.tabSwitches || 0),
			0
		);
		const completedSessions = Object.values(prod.hourly ?? {}).reduce(
			(a, b) => a + (b.completedSessions || 0),
			0
		);
		const rhythmMenu = evaluateRhythmPoints({ activeSeconds: prod.totalSeconds, tabSwitches });
		const focusMenu = evaluateFocusRoomPoints({
			tasksCount: 0,
			doneTasksCount: 0,
			completedSessions,
			activeSecondsInFocus: completedSessions > 0 ? prod.totalSeconds : 0,
			tabLeaveCount: tabSwitches
		});
		const filled = [rhythmMenu, focusMenu].filter((m) => m.filled);
		if (filled.length === 0) continue;

		const sumMax = filled.reduce((acc, m) => acc + m.maxPoints, 0);
		const stress = clampInt(
			(filled.reduce((acc, m) => acc + m.stressPoints, 0) / sumMax) * 100,
			0,
			100
		);
		const focus = clampInt(
			(filled.reduce((acc, m) => acc + m.focusPoints, 0) / sumMax) * 100,
			0,
			100
		);

		byDate.set(date, {
			date,
			label: formatShortDate(date),
			stress,
			baselineStress,
			focus,
			sleepHours: 0,
			screenTimeHours: Number((prod.totalSeconds / 3600).toFixed(1)),
			tabLeaves: tabSwitches,
			mood: 3,
			energy: 3,
			subjectiveStress: 3,
			tags: [],
			isEpisode: stress >= 68,
			primaryPoints: filled.reduce((acc, m) => acc + m.earnedPoints, 0),
			maxPoints: sumMax,
			filledMenus: filled.length
		});
	}

	// Sinkronkan titik Hari Ini dengan live DailyPointSummary bila sudah ada minimal 1 input menu
	if (todaySummary && todaySummary.hasAnyInput) {
		const prevToday = byDate.get(todayIso);
		const stress = todaySummary.stressIndex ?? prevToday?.stress ?? 50;
		const focus = todaySummary.focusIndex ?? prevToday?.focus ?? 50;
		byDate.set(todayIso, {
			date: todayIso,
			label: formatShortDate(todayIso),
			stress,
			baselineStress,
			focus,
			sleepHours: todayCheckin?.sleepHours ?? prevToday?.sleepHours ?? 0,
			screenTimeHours: prevToday?.screenTimeHours ?? 0,
			tabLeaves: prevToday?.tabLeaves ?? 0,
			mood: todayCheckin?.mood ? clampScaleLevel(todayCheckin.mood, 3) : (prevToday?.mood ?? 3),
			energy: todayCheckin?.energy
				? clampScaleLevel(todayCheckin.energy, 3)
				: (prevToday?.energy ?? 3),
			subjectiveStress: todayCheckin?.subjectiveStress
				? clampScaleLevel(todayCheckin.subjectiveStress, 3)
				: (prevToday?.subjectiveStress ?? 3),
			tags: todayCheckin?.tags ?? prevToday?.tags ?? [],
			isEpisode: stress >= 68,
			primaryPoints: todaySummary.filledEarnedPoints,
			maxPoints: todaySummary.filledMaxPoints,
			filledMenus: todaySummary.filledMenuCount
		});
	}

	return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-maxDays);
}
