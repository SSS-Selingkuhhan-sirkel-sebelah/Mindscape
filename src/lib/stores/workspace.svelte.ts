import { isApiError } from '#lib/api/client.js';
import {
	fetchBurnoutForecast,
	fetchCheckins,
	fetchDashboardToday,
	fetchFocusDna,
	fetchFocusTasks,
	type ApiCheckinItem,
	type ApiFocusTaskItem,
	type ApiForecastResponse,
	type DashboardTodayResponse,
	type FocusDnaResponse
} from '#lib/api/mindscape.js';
import {
	fetchCoachInsight,
	fetchQuestsToday,
	fetchWeeklyReflection,
	type CoachInsightData,
	type QuestsTodayData,
	type WeeklyReflectionData
} from '#lib/api/coach.js';
import { addIsoDays } from '#lib/mock/demo.js';
import { localDateKey } from '#lib/utils/focusLocal.js';

/**
 * Cache reaktif lintas-halaman untuk data workspace yang sudah di-fetch dari API.
 * Mencegah "glitch" 1–2 detik kembali ke data demo saat berpindah tab di dalam /app.
 */
class WorkspaceStore {
	userId = $state<string | null>(null);
	dashboard = $state<DashboardTodayResponse | null>(null);
	quests = $state<QuestsTodayData | null>(null);
	focusDna = $state<FocusDnaResponse | null>(null);
	forecast = $state<ApiForecastResponse | null>(null);
	weekly = $state<WeeklyReflectionData | null>(null);
	coachInsight = $state<CoachInsightData | null>(null);
	checkins = $state<ApiCheckinItem[]>([]);
	focusTasksToday = $state<ApiFocusTaskItem[]>([]);
	checkinsLoaded = $state(false);
	focusTasksLoaded = $state(false);

	loadingCore = $state(false);
	loadingCoach = $state(false);
	loadedOnce = $state(false);

	consentSignal = $state<string | null>(null);
	consentMessage = $state<string | null>(null);
	coachConsentSignal = $state<string | null>(null);
	networkError = $state<string | null>(null);

	private inflightCore: Promise<void> | null = null;
	private inflightCoach: Promise<CoachInsightData | null> | null = null;

	reset() {
		this.userId = null;
		this.dashboard = null;
		this.quests = null;
		this.focusDna = null;
		this.forecast = null;
		this.weekly = null;
		this.coachInsight = null;
		this.checkins = [];
		this.focusTasksToday = [];
		this.checkinsLoaded = false;
		this.focusTasksLoaded = false;
		this.loadedOnce = false;
		this.consentSignal = null;
		this.consentMessage = null;
		this.coachConsentSignal = null;
		this.networkError = null;
		this.inflightCore = null;
		this.inflightCoach = null;
	}

	invalidate() {
		this.dashboard = null;
		this.quests = null;
		this.focusDna = null;
		this.forecast = null;
		this.weekly = null;
		this.coachInsight = null;
		this.checkins = [];
		this.focusTasksToday = [];
		this.checkinsLoaded = false;
		this.focusTasksLoaded = false;
		this.loadedOnce = false;
		this.networkError = null;
		this.consentSignal = null;
		this.consentMessage = null;
		this.coachConsentSignal = null;
	}

	upsertLocalCheckin(item: ApiCheckinItem) {
		const next = [...this.checkins.filter((c) => c.checkin_date !== item.checkin_date), item].sort(
			(a, b) => a.checkin_date.localeCompare(b.checkin_date)
		);
		this.checkins = next;
		this.checkinsLoaded = true;
	}

	setLocalFocusTasks(tasks: ApiFocusTaskItem[]) {
		this.focusTasksToday = tasks;
		this.focusTasksLoaded = true;
	}

	syncUser(nextUserId: string | null) {
		if (nextUserId !== this.userId) {
			this.reset();
			this.userId = nextUserId;
		}
	}

	async loadCore(userId: string, force = false): Promise<void> {
		this.syncUser(userId);
		if (!force && this.loadedOnce && !this.networkError && !this.consentSignal) return;
		if (this.inflightCore) return this.inflightCore;

		this.loadingCore = true;
		this.consentSignal = null;
		this.consentMessage = null;
		this.networkError = null;

		const run = (async () => {
			const todayIso = localDateKey();
			const fromIso = addIsoDays(todayIso, -13);
			const [dashRes, questsRes, dnaRes, forecastRes, weeklyRes, checkinsRes, tasksRes] =
				await Promise.allSettled([
					fetchDashboardToday(),
					fetchQuestsToday(),
					fetchFocusDna(),
					fetchBurnoutForecast(),
					fetchWeeklyReflection(),
					fetchCheckins({ from: fromIso, to: todayIso }),
					fetchFocusTasks(todayIso)
				]);

			// Abaikan hasil lama bila sesi berubah di tengah jalan
			if (this.userId !== userId) return;

			const recordConsent = (reason: unknown, fallbackSignal = 'typing_dynamics') => {
				if (isApiError(reason) && reason.status === 403 && reason.code === 'CONSENT_REQUIRED') {
					if (!this.consentSignal) {
						this.consentSignal = reason.details?.signal || fallbackSignal;
						this.consentMessage = reason.message;
					}
					return true;
				}
				return false;
			};

			if (dashRes.status === 'fulfilled') {
				this.dashboard = dashRes.value;
			} else if (!recordConsent(dashRes.reason, 'typing_dynamics')) {
				if (isApiError(dashRes.reason)) this.networkError = dashRes.reason.message;
			}

			if (questsRes.status === 'fulfilled') {
				this.quests = questsRes.value;
			}

			if (dnaRes.status === 'fulfilled') {
				this.focusDna = dnaRes.value;
			} else {
				recordConsent(dnaRes.reason, 'typing_dynamics');
			}

			if (forecastRes.status === 'fulfilled') {
				this.forecast = forecastRes.value;
			} else {
				recordConsent(forecastRes.reason, 'typing_dynamics');
			}

			if (weeklyRes.status === 'fulfilled') {
				this.weekly = weeklyRes.value;
			}

			if (checkinsRes.status === 'fulfilled') {
				this.checkins = [...checkinsRes.value.checkins].sort((a, b) =>
					a.checkin_date.localeCompare(b.checkin_date)
				);
				this.checkinsLoaded = true;
			}

			if (tasksRes.status === 'fulfilled') {
				this.focusTasksToday = tasksRes.value.tasks;
				this.focusTasksLoaded = true;
			}

			this.loadedOnce = true;
			this.loadingCore = false;
			this.inflightCore = null;
		})();

		this.inflightCore = run;
		return run;
	}

	async loadCoachInsight(userId: string, force = false): Promise<CoachInsightData | null> {
		this.syncUser(userId);
		if (!force && this.coachInsight) return this.coachInsight;
		if (this.inflightCoach) return this.inflightCoach;

		this.loadingCoach = true;
		this.coachConsentSignal = null;

		const run = (async () => {
			try {
				const res = await fetchCoachInsight();
				if (this.userId !== userId) return null;
				this.coachInsight = res;
				return res;
			} catch (err) {
				if (isApiError(err) && err.status === 403 && err.code === 'CONSENT_REQUIRED') {
					this.coachConsentSignal = err.details?.signal || 'coach_llm';
					this.coachInsight = null;
				}
				return null;
			} finally {
				this.loadingCoach = false;
				this.inflightCoach = null;
			}
		})();

		this.inflightCoach = run;
		return run;
	}
}

export const workspace = new WorkspaceStore();
