export type ConfidenceLevel = 'rendah' | 'sedang' | 'tinggi';

export interface DailyMetric {
	date: string; // YYYY-MM-DD
	label: string; // e.g., "13 Des"
	stress: number; // 0-100
	baselineStress: number;
	focus: number; // 0-100
	sleepHours: number;
	screenTimeHours: number;
	tabLeaves: number;
	mood: number; // 1-5
	energy: number; // 1-5
	subjectiveStress: number; // 1-5
	tags: string[];
	isEpisode?: boolean;
	primaryPoints?: number;
	maxPoints?: number;
	filledMenus?: number;
}

export interface ExplainerFactor {
	id: string;
	label: string;
	current: string;
	baseline: string;
	delta: string;
	direction: 'up' | 'down' | 'neutral';
	note: string;
}

export interface TodaySummary {
	personaName: string;
	date: string;
	activeDays: number;
	stress: {
		score: number;
		baseline: number;
		sigma: number;
		status: 'tenang' | 'waspada';
	};
	focus: {
		score: number;
		baseline: number;
		sigma: number;
	};
	sleep: {
		hours: number;
		baseline: number;
	};
	screenTime: {
		hours: number;
		baselineHours: number;
	};
	typing: {
		errorRatePct: number;
		baselineErrorPct: number;
		pauseMs: number;
		baselinePauseMs: number;
	};
	windowSignals: {
		tabLeavePerWindow: number;
		baselineTabLeave: number;
		idleRatioPct: number;
		baselineIdlePct: number;
		windowMinutes: number;
	};
	burnoutRiskPct: number;
	goldenWindow: string;
	slumpWindow: string;
	optimalDurationMin: number;
	confidence: ConfidenceLevel;
	insight: {
		headline: string;
		body: string;
		fallbackBody: string;
		actionLabel: string;
		actionHref: '/app/coach';
	};
	explainerFactors: ExplainerFactor[];
}

export interface FocusTask {
	id: string;
	title: string;
	category: 'berat' | 'ringan';
	done: boolean;
}

export interface ConsentState {
	typing: boolean;
	tabSwitch: boolean;
	idle: boolean;
	scroll: boolean;
	checkin: boolean;
	coachLlm: boolean;
	focusNotes: boolean;
}

export interface CheckinEntry {
	date: string;
	mood: number;
	energy: number;
	subjectiveStress: number;
	sleepHours: number;
	bedTime?: string;
	wakeTime?: string;
	tags: string[];
	updatedAt: string;
}
