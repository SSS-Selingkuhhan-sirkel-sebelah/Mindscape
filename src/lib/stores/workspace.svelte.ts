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
import {
	emptyPrediksiState,
	mergePrediksiResults,
	type PrediksiState,
	type PrediksiStatus
} from '#lib/utils/forecast/merge.js';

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

	/** Status per endpoint (`/forecast`, `/insights/today`, `/quests/today`) untuk halaman Prediksi. */
	prediksiStatus = $state<PrediksiStatus>(emptyPrediksiState().status);
	prediksiLoading = $state(false);

	private inflightCore: Promise<void> | null = null;
	private inflightCoach: Promise<CoachInsightData | null> | null = null;
	private inflightPrediksi: Promise<void> | null = null;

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
		this.prediksiStatus = emptyPrediksiState().status;
		this.prediksiLoading = false;
		this.inflightCore = null;
		this.inflightCoach = null;
		this.inflightPrediksi = null;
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
		this.prediksiStatus = emptyPrediksiState().status;
		this.prediksiLoading = false;
		this.inflightPrediksi = null;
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

			// Isi status per endpoint untuk halaman Prediksi (data diisi oleh blok di bawah)
			this.prediksiStatus = mergePrediksiResults(this.prediksiSnapshot(), {
				forecast: forecastRes,
				dashboard: dashRes,
				quests: questsRes
			}).status;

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

	private prediksiSnapshot(): PrediksiState {
		return {
			data: { forecast: this.forecast, dashboard: this.dashboard, quests: this.quests },
			status: this.prediksiStatus
		};
	}

	/**
	 * Muat ulang `/forecast`, `/insights/today`, dan `/quests/today` secara single-flight.
	 * Bila `loadCore` sedang berjalan, tunggu dulu; setelah itu request hanya dikirim bila
	 * `force` atau ada endpoint yang gagal (selain consent). Hasil dibuang bila `userId` berubah.
	 */
	async refreshPrediksi(userId: string, opts: { force?: boolean } = {}): Promise<void> {
		this.syncUser(userId);
		if (this.inflightPrediksi) return this.inflightPrediksi;

		const force = opts.force ?? false;
		this.prediksiLoading = true;

		const work = async () => {
			if (this.inflightCore) {
				await this.inflightCore;
				if (this.userId !== userId) return;
				const { forecast, dashboard, quests } = this.prediksiStatus;
				const settled = [forecast, dashboard, quests].every((s) => s.ok || s.consentSignal);
				if (!force && settled) return;
			}

			const [forecast, dashboard, quests] = await Promise.allSettled([
				fetchBurnoutForecast(),
				fetchDashboardToday(),
				fetchQuestsToday()
			]);

			if (this.userId !== userId) return;

			const merged = mergePrediksiResults(this.prediksiSnapshot(), { forecast, dashboard, quests });
			this.forecast = merged.data.forecast;
			this.dashboard = merged.data.dashboard;
			this.quests = merged.data.quests;
			this.prediksiStatus = merged.status;
		};

		const run: Promise<void> = work().finally(() => {
			// Jangan sentuh state bila reset()/invalidate() sudah mengganti promise ini
			if (this.inflightPrediksi === run) {
				this.inflightPrediksi = null;
				this.prediksiLoading = false;
			}
		});

		this.inflightPrediksi = run;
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
