import { isApiError } from '#lib/api/client.js';
import {
	fetchActivityRhythm,
	fetchActivityToday,
	heartbeatActivitySession,
	startActivitySession,
	stopActivitySession,
	type ActivityRhythmResponse,
	type ActivityTodaySummary
} from '#lib/api/mindscape.js';
import type { HourBlock } from '#lib/mock/features.js';
import { sessionStorageKey } from '#lib/utils/session.js';

const isBrowser = typeof window !== 'undefined';

const STORAGE_KEY = 'mindscape_productive_time_v1';
const NOTICE_SESSION_KEY = 'mindscape_productive_notice_dismissed';
const IDLE_THRESHOLD_MS = 120_000; // 2 menit tanpa interaksi dianggap idle

export interface HourlyFocusStats {
	activeSeconds: number; // detik aktif (tab visible & ada interaksi <= 2 menit terakhir)
	openSeconds: number; // total detik web terbuka pada jam ini
	tabSwitches: number; // jumlah pindah tab keluar dari Mindscape pada jam ini
	completedSessions: number; // jumlah sesi Focus Room yang diselesaikan pada jam ini
}

export interface DailyProductiveRecord {
	date: string; // YYYY-MM-DD (zona waktu lokal pengguna)
	totalSeconds: number;
	sessions: number;
	firstOpenedAt: string; // HH:MM
	lastClosedAt: string; // HH:MM
	hourly?: Record<number, HourlyFocusStats>;
}

interface StoredProductiveState {
	days: Record<string, DailyProductiveRecord>;
}

function emptyHourlyStats(): HourlyFocusStats {
	return {
		activeSeconds: 0,
		openSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	};
}

/**
 * Formula skor fokus per jam (0–100):
 * - Durasi aktif nyata (45%): target 45 mnt aktif (2700 dtk) = 45 poin (min 8 poin bila aktif > 0 dtk)
 * - Stabilitas / minim pindah tab (35%): 0–1x pindah tab = 35 poin, tiap tambahan -7 poin
 * - Penyelesaian sesi Focus Room (20%): +20 poin per sesi tuntas (maks 20)
 */
export function computeHourlyScore(stats: HourlyFocusStats): number {
	const hasActivity = stats.activeSeconds > 0 || stats.completedSessions > 0;
	if (!hasActivity) return 0;

	const rawActivePts = Math.round((stats.activeSeconds / 2700) * 45);
	const activePts = Math.min(45, stats.activeSeconds > 0 ? Math.max(8, rawActivePts) : 0);
	const stabilityPts = Math.max(0, 35 - Math.max(0, stats.tabSwitches - 1) * 7);
	const sessionPts = Math.min(20, stats.completedSessions * 20);

	return Math.max(0, Math.min(100, activePts + stabilityPts + sessionPts));
}

export function classifyFocusZone(score: number, hasActivity: boolean): HourBlock['zone'] {
	if (!hasActivity || score <= 0) return 'istirahat';
	if (score >= 75) return 'emas';
	if (score >= 45) return 'stabil';
	return 'lesu';
}

function cloneHourlyMap(
	source?: Record<number, HourlyFocusStats>
): Record<number, HourlyFocusStats> {
	const out: Record<number, HourlyFocusStats> = {};
	if (!source) return out;
	for (const [k, v] of Object.entries(source)) {
		const h = Number(k);
		if (Number.isInteger(h) && h >= 0 && h <= 23 && v) {
			out[h] = {
				activeSeconds: Math.max(0, Math.floor(v.activeSeconds || 0)),
				openSeconds: Math.max(0, Math.floor(v.openSeconds || 0)),
				tabSwitches: Math.max(0, Math.floor(v.tabSwitches || 0)),
				completedSessions: Math.max(0, Math.floor(v.completedSessions || 0))
			};
		}
	}
	return out;
}

function getLocalDateKey(date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function getHHMM(date = new Date()): string {
	const h = String(date.getHours()).padStart(2, '0');
	const m = String(date.getMinutes()).padStart(2, '0');
	return `${h}:${m}`;
}

export function formatProductiveTimer(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const h = Math.floor(safe / 3600);
	const m = Math.floor((safe % 3600) / 60);
	const s = safe % 60;
	return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatProductiveHuman(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const h = Math.floor(safe / 3600);
	const m = Math.floor((safe % 3600) / 60);
	const s = safe % 60;
	if (h > 0) return `${h} jam ${m} mnt`;
	if (m > 0) return `${m} mnt ${s} dtk`;
	return `${s} dtk`;
}

export function formatDateShortId(isoDate: string): string {
	const months = [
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
	const [, m, d] = isoDate.split('-').map(Number);
	if (!m || !d) return isoDate;
	return `${d} ${months[m - 1] ?? ''}`;
}

function readStorage(key: string): StoredProductiveState {
	if (!isBrowser) return { days: {} };
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return { days: {} };
		const parsed = JSON.parse(raw) as Partial<StoredProductiveState>;
		if (parsed && typeof parsed.days === 'object' && parsed.days !== null) {
			return { days: parsed.days };
		}
	} catch {
		// Abaikan bila storage tidak tersedia atau rusak
	}
	return { days: {} };
}

function writeStorage(state: StoredProductiveState, key: string) {
	if (!isBrowser) return;
	try {
		localStorage.setItem(key, JSON.stringify(state));
	} catch {
		// Abaikan kuota storage penuh
	}
}

class ProductiveTimeStore {
	activeDate = $state<string>(getLocalDateKey());
	todaySeconds = $state<number>(0);
	todaySessions = $state<number>(1);
	firstOpenedAt = $state<string>(getHHMM());
	resumedSameDay = $state<boolean>(false);
	tracking = $state<boolean>(false);
	daysMap = $state<Record<string, DailyProductiveRecord>>({});
	todayHourly = $state<Record<number, HourlyFocusStats>>({});
	noticeDismissed = $state<boolean>(false);

	// Sinkronisasi ke API Activity Tracking (`/api/v1/activity/*`, Folder 15 Postman)
	remoteSessionId = $state<string | null>(null);
	remoteToday = $state<ActivityTodaySummary | null>(null);
	remoteRhythm = $state<ActivityRhythmResponse | null>(null);
	remoteSynced = $state<boolean>(false);

	private tickTimer: ReturnType<typeof setInterval> | null = null;
	private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
	private pendingTabDelta = 0;
	private lastCheckpointMs = 0;
	private lastInteractionMs = Date.now();
	private listenersBound = false;
	private cleanupListeners: (() => void) | null = null;
	private identityKey = $state<string | null>(null);
	private scopeKey = STORAGE_KEY;
	private identityGeneration = 0;

	/** Format HH:MM:SS berjalan real-time */
	todayTimerDisplay = $derived(formatProductiveTimer(this.todaySeconds));

	/** Format ringkas mudah dibaca (mis. "1 jam 12 mnt" / "4 mnt 20 dtk") */
	todayHumanDisplay = $derived(formatProductiveHuman(this.todaySeconds));

	/** Total detik aktif nyata hari ini (tab visible & tidak idle) */
	todayActiveSeconds = $derived.by(() => {
		let sum = 0;
		for (const bucket of Object.values(this.todayHourly)) {
			sum += bucket.activeSeconds;
		}
		return sum;
	});

	/** Format mudah dibaca untuk durasi aktif nyata hari ini */
	todayActiveHumanDisplay = $derived(formatProductiveHuman(this.todayActiveSeconds));

	/** Rasio efisiensi fokus: porsi waktu aktif dibanding total waktu buka web (0–100%) */
	todayFocusRatioPct = $derived.by(() => {
		if (this.todaySeconds <= 0) return 0;
		return Math.min(100, Math.round((this.todayActiveSeconds / this.todaySeconds) * 100));
	});

	/** Total perpindahan tab hari ini */
	todayTabSwitches = $derived.by(() => {
		let sum = 0;
		for (const bucket of Object.values(this.todayHourly)) {
			sum += bucket.tabSwitches;
		}
		return sum;
	});

	/** Total sesi Focus Room yang diselesaikan hari ini */
	todayCompletedSessions = $derived.by(() => {
		let sum = 0;
		for (const bucket of Object.values(this.todayHourly)) {
			sum += bucket.completedSessions;
		}
		return sum;
	});

	/** Peta 24 jam hari ini (live dari aktivitas nyata) */
	todayHourlyBlocks = $derived.by<HourBlock[]>(() => {
		return Array.from({ length: 24 }, (_, hour) => {
			const stats = this.todayHourly[hour] ?? emptyHourlyStats();
			const hasActivity = stats.activeSeconds > 0 || stats.completedSessions > 0;
			const score = computeHourlyScore(stats);
			return {
				hour,
				label: String(hour).padStart(2, '0'),
				score,
				zone: classifyFocusZone(score, hasActivity),
				activeSeconds: stats.activeSeconds,
				tabSwitches: stats.tabSwitches,
				completedSessions: stats.completedSessions
			};
		});
	});

	/** Rata-rata skor fokus pada jam-jam aktif hari ini */
	todayAverageScore = $derived.by(() => {
		const active = this.todayHourlyBlocks.filter(
			(b) => (b.activeSeconds ?? 0) > 0 || (b.completedSessions ?? 0) > 0
		);
		if (active.length === 0) return 0;
		const sum = active.reduce((acc, b) => acc + b.score, 0);
		return Math.round(sum / active.length);
	});

	/** Jumlah jam berbeda yang memiliki aktivitas fokus hari ini */
	todayActiveHourCount = $derived.by(() => {
		return this.todayHourlyBlocks.filter(
			(b) => (b.activeSeconds ?? 0) > 0 || (b.completedSessions ?? 0) > 0
		).length;
	});

	/** Daftar riwayat harian terurut dari terbaru (termasuk hari ini) */
	historyDays = $derived.by<DailyProductiveRecord[]>(() => {
		const copy: Record<string, DailyProductiveRecord> = {
			...this.daysMap,
			[this.activeDate]: {
				date: this.activeDate,
				totalSeconds: this.todaySeconds,
				sessions: this.todaySessions,
				firstOpenedAt: this.firstOpenedAt,
				lastClosedAt: getHHMM(),
				hourly: this.todayHourly
			}
		};
		return Object.values(copy).sort((a, b) => b.date.localeCompare(a.date));
	});

	/**
	 * Mulai pelacakan durasi laptop sejak pengguna masuk ke area `/app` hingga tab ditutup.
	 * - Hari yang sama: melanjutkan durasi & statistik per jam yang tersimpan sebelumnya.
	 * - Hari berbeda: otomatis membuat entri hari baru dan menyimpan hari lama terpisah.
	 */
	syncIdentity(userId: string | null, isDemo: boolean) {
		const key = sessionStorageKey(STORAGE_KEY, userId, isDemo);
		if (this.identityKey === key) return;
		this.identityKey = key;
		this.scopeKey = key;
		this.identityGeneration += 1;

		const oldSessionId = this.remoteSessionId;
		if (oldSessionId) void stopActivitySession(oldSessionId, 0).catch(() => undefined);

		this.daysMap = {};
		this.todaySeconds = 0;
		this.todaySessions = 1;
		this.todayHourly = {};
		this.resumedSameDay = false;
		this.remoteSessionId = null;
		this.remoteToday = null;
		this.remoteRhythm = null;
		this.remoteSynced = false;
		this.pendingTabDelta = 0;

		const now = new Date();
		const todayKey = getLocalDateKey(now);
		const nowHHMM = getHHMM(now);
		const stored = readStorage(key);
		this.daysMap = { ...stored.days };
		this.activeDate = todayKey;
		const existing = stored.days[todayKey];
		if (existing) {
			this.todaySeconds = Math.max(0, Math.floor(existing.totalSeconds || 0));
			this.todaySessions = existing.sessions || 1;
			this.firstOpenedAt = existing.firstOpenedAt || nowHHMM;
			this.todayHourly = cloneHourlyMap(existing.hourly);
			this.resumedSameDay = true;
		} else {
			this.firstOpenedAt = nowHHMM;
		}
		this.lastCheckpointMs = Date.now();
		this.lastInteractionMs = Date.now();

		if (this.tracking) void this.connectRemoteSession();
	}

	startTracking() {
		if (!isBrowser || this.tracking) return;

		try {
			this.noticeDismissed = sessionStorage.getItem(NOTICE_SESSION_KEY) === '1';
		} catch {
			this.noticeDismissed = false;
		}

		const now = new Date();
		const todayKey = getLocalDateKey(now);
		const nowHHMM = getHHMM(now);
		const stored = readStorage(this.scopeKey);
		this.daysMap = { ...stored.days };
		this.activeDate = todayKey;

		const existing = stored.days[todayKey];
		if (existing) {
			// Hari yang sama → lanjutkan durasi sebelumnya & tambah jumlah sesi
			this.todaySeconds = Math.max(0, Math.floor(existing.totalSeconds || 0));
			this.todaySessions = (existing.sessions || 1) + 1;
			this.firstOpenedAt = existing.firstOpenedAt || nowHHMM;
			this.todayHourly = cloneHourlyMap(existing.hourly);
			this.resumedSameDay = true;
		} else {
			// Hari baru → mulai catatan baru dari 00:00:00 (hari sebelumnya tetap tersimpan terpisah)
			this.todaySeconds = 0;
			this.todaySessions = 1;
			this.firstOpenedAt = nowHHMM;
			this.todayHourly = {};
			this.resumedSameDay = false;
		}

		this.persistCurrent(nowHHMM);
		this.lastCheckpointMs = Date.now();
		this.lastInteractionMs = Date.now();
		this.tracking = true;

		this.tickTimer = setInterval(() => {
			this.syncElapsed(false);
		}, 1000);

		// Sinkronisasi ke server bila sesi login/demo aktif (best-effort, tidak pernah blokir lokal)
		void this.connectRemoteSession();
		this.heartbeatTimer = setInterval(() => {
			void this.sendRemoteHeartbeat();
		}, 60_000);

		if (!this.listenersBound) {
			const handleFlush = () => {
				this.syncElapsed(true);
				void this.stopRemoteSession(true);
			};
			const handleInteraction = () => {
				this.lastInteractionMs = Date.now();
			};
			const handleVisibility = () => {
				if (document.visibilityState === 'hidden') {
					this.syncElapsed(true);
					this.recordTabSwitch();
				} else {
					this.lastCheckpointMs = Date.now();
					this.lastInteractionMs = Date.now();
				}
			};

			window.addEventListener('pagehide', handleFlush);
			window.addEventListener('beforeunload', handleFlush);
			document.addEventListener('visibilitychange', handleVisibility);
			window.addEventListener('pointerdown', handleInteraction, { passive: true });
			window.addEventListener('keydown', handleInteraction, { passive: true });
			window.addEventListener('scroll', handleInteraction, { passive: true });

			this.listenersBound = true;
			this.cleanupListeners = () => {
				window.removeEventListener('pagehide', handleFlush);
				window.removeEventListener('beforeunload', handleFlush);
				document.removeEventListener('visibilitychange', handleVisibility);
				window.removeEventListener('pointerdown', handleInteraction);
				window.removeEventListener('keydown', handleInteraction);
				window.removeEventListener('scroll', handleInteraction);
				this.listenersBound = false;
			};
		}
	}

	stopTracking() {
		if (!this.tracking) return;
		this.syncElapsed(true);
		void this.stopRemoteSession();
		if (this.tickTimer) {
			clearInterval(this.tickTimer);
			this.tickTimer = null;
		}
		if (this.heartbeatTimer) {
			clearInterval(this.heartbeatTimer);
			this.heartbeatTimer = null;
		}
		this.cleanupListeners?.();
		this.cleanupListeners = null;
		this.tracking = false;
	}

	async connectRemoteSession() {
		if (!isBrowser) return;
		const generation = this.identityGeneration;
		try {
			const started = await startActivitySession();
			if (generation !== this.identityGeneration) {
				void stopActivitySession(started.session_id, 0).catch(() => undefined);
				return;
			}
			this.remoteSessionId = started.session_id;
			this.applyRemoteToday(started.today);
			this.remoteSynced = true;
		} catch {
			// Tamu (401) atau consent tab_activity mati (403): tetap lanjut lokal.
			if (generation === this.identityGeneration) this.remoteSessionId = null;
		}
	}

	async sendRemoteHeartbeat() {
		if (!isBrowser || !this.remoteSessionId) return;
		if (document.visibilityState !== 'visible') return;
		const generation = this.identityGeneration;
		const delta = this.pendingTabDelta;
		this.pendingTabDelta = 0;
		try {
			const res = await heartbeatActivitySession(this.remoteSessionId, delta);
			if (generation !== this.identityGeneration) return;
			if (res.session_id) this.remoteSessionId = res.session_id;
			this.applyRemoteToday(res.today);
			this.remoteSynced = true;
		} catch (err) {
			this.pendingTabDelta += delta;
			if (isApiError(err) && err.status === 409) {
				// Sesi sudah ditutup di server -> buka sesi baru.
				this.remoteSessionId = null;
				void this.connectRemoteSession();
			} else if (isApiError(err) && (err.status === 401 || err.status === 403)) {
				this.remoteSessionId = null;
			}
		}
	}

	async stopRemoteSession(keepalive = false) {
		const sid = this.remoteSessionId;
		if (!sid) return;
		const delta = this.pendingTabDelta;
		this.pendingTabDelta = 0;
		this.remoteSessionId = null;
		try {
			await stopActivitySession(sid, delta, keepalive);
		} catch {
			// Best effort saat tab ditutup.
		}
	}

	async refreshRemoteSummary(days = 7, signal?: AbortSignal) {
		try {
			const [today, rhythm] = await Promise.all([
				fetchActivityToday(signal),
				fetchActivityRhythm(days, signal)
			]);
			this.applyRemoteToday(today);
			this.remoteRhythm = rhythm;
			this.remoteSynced = true;
		} catch {
			// Abaikan bila belum autentikasi atau consent mati.
		}
	}

	private applyRemoteToday(today: ActivityTodaySummary | null | undefined) {
		if (!today) return;
		this.remoteToday = today;
		if (today.active_seconds > this.todaySeconds) {
			this.todaySeconds = today.active_seconds;
		}
		if (today.sessions > this.todaySessions) {
			this.todaySessions = today.sessions;
		}
	}

	/** Catat penyelesaian 1 sesi Focus Room pada jam berjalan (+20 poin bonus sesi) */
	recordFocusSessionComplete() {
		const now = new Date();
		const hour = now.getHours();
		const prev = this.todayHourly[hour] ?? emptyHourlyStats();
		this.todayHourly = {
			...this.todayHourly,
			[hour]: {
				...prev,
				completedSessions: prev.completedSessions + 1
			}
		};
		this.persistCurrent(getHHMM(now));
	}

	dismissNotice() {
		this.noticeDismissed = true;
		if (!isBrowser) return;
		try {
			sessionStorage.setItem(NOTICE_SESSION_KEY, '1');
		} catch {
			// Abaikan
		}
	}

	reset() {
		this.stopTracking();
		this.daysMap = {};
		this.remoteSessionId = null;
		this.remoteToday = null;
		this.remoteRhythm = null;
		this.remoteSynced = false;
		this.pendingTabDelta = 0;
		const now = new Date();
		const todayKey = getLocalDateKey(now);
		const nowHHMM = getHHMM(now);
		this.activeDate = todayKey;
		this.todaySeconds = 0;
		this.todaySessions = 1;
		this.firstOpenedAt = nowHHMM;
		this.todayHourly = {};
		this.resumedSameDay = false;
		this.lastCheckpointMs = Date.now();
		this.lastInteractionMs = Date.now();
		if (isBrowser) {
			try {
				localStorage.removeItem(this.scopeKey);
			} catch {
				// Abaikan
			}
		}
	}

	private recordTabSwitch() {
		this.pendingTabDelta += 1;
		const now = new Date();
		const hour = now.getHours();
		const prev = this.todayHourly[hour] ?? emptyHourlyStats();
		this.todayHourly = {
			...this.todayHourly,
			[hour]: {
				...prev,
				tabSwitches: prev.tabSwitches + 1
			}
		};
		this.persistCurrent(getHHMM(now));
	}

	private syncElapsed(forcePersist: boolean) {
		const now = new Date();
		const nowMs = now.getTime();
		const deltaSec = Math.max(0, Math.floor((nowMs - this.lastCheckpointMs) / 1000));

		if (deltaSec > 0) {
			this.todaySeconds += deltaSec;
			this.lastCheckpointMs += deltaSec * 1000;

			const hour = now.getHours();
			const isVisible = !isBrowser || document.visibilityState === 'visible';
			const isActivelyEngaged = isVisible && nowMs - this.lastInteractionMs <= IDLE_THRESHOLD_MS;
			const prev = this.todayHourly[hour] ?? emptyHourlyStats();

			this.todayHourly = {
				...this.todayHourly,
				[hour]: {
					...prev,
					openSeconds: prev.openSeconds + deltaSec,
					activeSeconds: prev.activeSeconds + (isActivelyEngaged ? deltaSec : 0)
				}
			};
		}

		// Cek pergantian hari (lewat tengah malam saat tab masih terbuka)
		const currentKey = getLocalDateKey(now);
		if (currentKey !== this.activeDate) {
			this.persistCurrent('23:59');
			this.activeDate = currentKey;
			this.todaySeconds = 0;
			this.todaySessions = 1;
			this.firstOpenedAt = getHHMM(now);
			this.todayHourly = {};
			this.resumedSameDay = false;
			this.lastCheckpointMs = nowMs;
			this.persistCurrent(getHHMM(now));
			return;
		}

		if (forcePersist || this.todaySeconds % 5 === 0) {
			this.persistCurrent(getHHMM(now));
		}
	}

	private persistCurrent(closedAt: string) {
		const record: DailyProductiveRecord = {
			date: this.activeDate,
			totalSeconds: this.todaySeconds,
			sessions: this.todaySessions,
			firstOpenedAt: this.firstOpenedAt,
			lastClosedAt: closedAt,
			hourly: this.todayHourly
		};
		this.daysMap = { ...this.daysMap, [this.activeDate]: record };
		writeStorage({ days: this.daysMap }, this.scopeKey);
	}
}

export const productiveTime = new ProductiveTimeStore();
