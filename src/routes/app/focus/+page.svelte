<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ArrowLeft,
		CheckCircle2,
		ChevronDown,
		CloudUpload,
		Eye,
		EyeOff,
		Lock,
		Monitor,
		Moon,
		ShieldCheck,
		Sun,
		Wind
	} from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { fade, slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import HelpButton from '#lib/components/domain/HelpButton.svelte';
	import FocusTimer from '#lib/components/domain/FocusTimer.svelte';
	import TaskList from '#lib/components/domain/TaskList.svelte';
	import MicroBreakCard from '#lib/components/domain/MicroBreakCard.svelte';
	import AmbientSoundControl from '#lib/components/domain/AmbientSoundControl.svelte';
	import { isApiError } from '#lib/api/client.js';
	import {
		fetchFocusNote,
		fetchFocusTasks,
		ingestWindow,
		saveFocusNote,
		saveFocusTasks
	} from '#lib/api/mindscape.js';
	import { INITIAL_FOCUS_TASKS, TODAY_SUMMARY } from '#lib/mock/demo.js';
	import { checkSafetyText } from '#lib/safety.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { evaluateFocusRoomPoints, tierLabel } from '#lib/utils/pointSystem.js';
	import { demoDataAllowed } from '#lib/utils/session.js';
	import {
		localDateKey,
		readFocusTasks,
		writeFocusTasks,
		readFocusNotes,
		writeFocusNotes,
		readFocusSignals,
		writeFocusSignals
	} from '#lib/utils/focusLocal.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { reveal } from '#lib/utils/reveal.js';
	import type { FocusTask } from '#lib/types/domain.js';

	type TimerStatus = 'idle' | 'running' | 'paused' | 'done';

	const WINDOW_MIN_MS = 60_000;
	const WINDOW_AUTO_FLUSH_MS = 5 * 60_000;
	const WINDOW_MAX_MS = 29 * 60_000;
	const IDLE_WINDOW_THRESHOLD_MS = 15_000;
	const SIGNAL_LABELS: Record<string, string> = {
		typing_dynamics: 'Dinamika ketik & jeda',
		tab_activity: 'Frekuensi pindah tab',
		idle_activity: 'Proporsi waktu idle',
		scroll_activity: 'Kecepatan gulir'
	};

	let tasks = $state<FocusTask[]>(INITIAL_FOCUS_TASKS.map((t) => ({ ...t })));
	let notes = $state('');
	let focusStorageKey = $state<string | null>(null);
	let remoteTasksReady = $state(false);
	let remoteNotesReady = $state(false);
	let notesSyncedToServer = $state(false);
	let lastSavedTasksJson = '';
	let lastSavedNotes = '';
	const canUseDemo = $derived(demoDataAllowed(auth.sessionMode));

	$effect(() => {
		const key = `${auth.sessionMode}:${auth.user?.id ?? 'anon'}`;
		if (focusStorageKey === key) return;
		focusStorageKey = key;
		remoteTasksReady = false;
		remoteNotesReady = false;
		notesSyncedToServer = false;
		const savedTasks = readFocusTasks(auth.user?.id ?? null);
		tasks =
			savedTasks ?? (auth.isPersonalAccount ? [] : INITIAL_FOCUS_TASKS.map((t) => ({ ...t })));
		notes = readFocusNotes(auth.user?.id ?? null);
		const savedSignals = readFocusSignals(auth.user?.id ?? null);
		if (savedSignals) {
			sentWindowCount = savedSignals.sentWindowCount;
			totalFocusWindowSec = savedSignals.activeSecondsInFocus;
		} else {
			sentWindowCount = 0;
			totalFocusWindowSec = 0;
		}
		lastSavedTasksJson = JSON.stringify(tasks);
		lastSavedNotes = notes;
	});

	$effect(() => {
		if (!focusStorageKey) return;
		writeFocusTasks(auth.user?.id ?? null, tasks);
		const snapshot = tasks.map((t, position) => ({
			id: t.id,
			title: t.title.trim().slice(0, 280) || 'Tugas',
			category: t.category,
			done: t.done,
			position
		}));
		workspace.setLocalFocusTasks(snapshot);
		if (!auth.isAuthenticated || !remoteTasksReady) return;
		const serialized = JSON.stringify(snapshot);
		if (serialized === lastSavedTasksJson) return;
		const expectedUserId = auth.user?.id ?? null;
		const timer = setTimeout(() => {
			if ((auth.user?.id ?? null) !== expectedUserId) return;
			void saveFocusTasks(localDateKey(), snapshot)
				.then(() => {
					lastSavedTasksJson = serialized;
				})
				.catch(() => undefined);
		}, 500);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		if (!focusStorageKey) return;
		writeFocusNotes(auth.user?.id ?? null, notes);
		if (!auth.isAuthenticated || !remoteNotesReady || !consent.state.focusNotes) return;
		if (notes === lastSavedNotes) return;
		const currentNote = notes.slice(0, 10_000);
		const expectedUserId = auth.user?.id ?? null;
		const timer = setTimeout(() => {
			if ((auth.user?.id ?? null) !== expectedUserId) return;
			void saveFocusNote(localDateKey(), currentNote, null)
				.then(() => {
					lastSavedNotes = currentNote;
					notesSyncedToServer = true;
				})
				.catch((err) => {
					if (isApiError(err) && err.status === 403 && err.code === 'CONSENT_REQUIRED') {
						notesSyncedToServer = false;
					}
				});
		}, 800);
		return () => clearTimeout(timer);
	});
	let quietMode = $state(false);
	let signalOpen = $state(false);
	let showMicroBreak = $state(false);
	let mobileTab = $state<'catatan' | 'tugas' | 'sinyal'>('catatan');
	let safetyPrompt = $state(false);
	let timerStatus = $state<TimerStatus>('idle');

	// Pengumpul statistik perilaku murni agregat di memori lokal (TIDAK menyimpan huruf/isi ketikan).
	let windowStartMs = $state(Date.now());
	let windowElapsedSec = $state(0);
	let keyCount = $state(0);
	let charCount = $state(0);
	let backspaceCount = $state(0);
	let pauseMsMedian = $state(0);
	let tabLeaveCount = $state(0);
	let windowTotalTicks = $state(0);
	let windowActiveTicks = $state(0);
	let windowIdleTicks = $state(0);
	let scrollVelocity = $state(0);

	// Buffer non-reaktif di memori (hanya angka durasi/kecepatan, tidak pernah simpan teks).
	let pauseGaps: number[] = [];
	let lastKeyMs: number | null = null;
	let lastInteractionMs = Date.now();
	let scrollSpeedSum = 0;
	let scrollSampleCount = 0;
	let lastWindowScrollY = 0;
	let lastWindowScrollMs: number | null = null;
	let lastNotesScrollTop = 0;
	let lastNotesScrollMs: number | null = null;

	// Status sinkronisasi POST /windows
	let syncingWindow = $state(false);
	let sentWindowCount = $state(0);
	let totalFocusWindowSec = $state(0);
	let lastSyncLabel = $state<string | null>(null);
	let syncNotice = $state<string | null>(null);

	const hasAnySensingConsent = $derived(
		consent.state.typing || consent.state.tabSwitch || consent.state.idle
	);
	const sensingActive = $derived(hasAnySensingConsent);
	const hasRequiredIngestConsent = $derived(
		consent.state.typing && consent.state.tabSwitch && consent.state.idle
	);

	const liveErrorRate = $derived(backspaceCount / Math.max(1, keyCount));
	const liveTypingWpm = $derived.by(() => {
		if (charCount <= 0) return 0;
		const activeMinutes = Math.max(windowActiveTicks, 1) / 60;
		return Math.min(300, Math.max(0, charCount / 5 / activeMinutes));
	});
	const liveIdleRatio = $derived(
		windowTotalTicks > 0 ? Math.min(1, Math.max(0, windowIdleTicks / windowTotalTicks)) : 0
	);

	const focusRoomPoints = $derived(
		evaluateFocusRoomPoints({
			tasksCount: tasks.length,
			doneTasksCount: tasks.filter((t) => t.done).length,
			completedSessions: productiveTime.todayCompletedSessions,
			focusWindowCount: sentWindowCount,
			activeSecondsInFocus: Math.max(totalFocusWindowSec, windowActiveTicks),
			tabLeaveCount,
			idleRatio: liveIdleRatio,
			errorRate: liveErrorRate
		})
	);
	const canFlushByDuration = $derived(windowElapsedSec >= 60);
	const windowElapsedLabel = $derived.by(() => {
		const m = Math.floor(windowElapsedSec / 60);
		const s = windowElapsedSec % 60;
		return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	});

	const activeTask = $derived(tasks.find((t) => !t.done) ?? null);
	const activeTaskTitle = $derived(activeTask ? activeTask.title : 'Refleksi bebas');
	const timerEyebrow = $derived(
		activeTask?.category === 'ringan'
			? 'SESI FOKUS · TUGAS RINGAN'
			: 'SESI FOKUS · TUGAS BERAT (JAM PRODUKTIF)'
	);

	const signalRows = $derived([
		{
			id: 'typing_wpm',
			label: 'Kecepatan ketik',
			enabled: consent.state.typing,
			value: `${formatNumber(liveTypingWpm, 0)} WPM`,
			baseline: `${keyCount} ketukan · ${windowElapsedLabel} mnt`
		},
		{
			id: 'pause',
			label: 'Rasio koreksi & jeda',
			enabled: consent.state.typing,
			value: `${formatNumber(liveErrorRate * 100, 1)}% · ${Math.round(pauseMsMedian)} ms`,
			baseline: canUseDemo
				? `baseline ${formatNumber(TODAY_SUMMARY.typing.baselineErrorPct, 1)}% · ${TODAY_SUMMARY.typing.baselinePauseMs} ms`
				: 'baseline pribadi belum tersedia'
		},
		{
			id: 'tab',
			label: 'Perpindahan tab',
			enabled: consent.state.tabSwitch,
			value: `${tabLeaveCount}x / window`,
			baseline: canUseDemo
				? `baseline ${TODAY_SUMMARY.windowSignals.baselineTabLeave}x / 5 mnt`
				: 'baseline pribadi belum tersedia'
		},
		{
			id: 'idle',
			label: 'Waktu diam',
			enabled: consent.state.idle,
			value: `${Math.round(liveIdleRatio * 100)}%`,
			baseline: canUseDemo
				? `baseline ${TODAY_SUMMARY.windowSignals.baselineIdlePct}%`
				: 'baseline pribadi belum tersedia'
		},
		{
			id: 'scroll',
			label: 'Kecepatan gulir',
			enabled: consent.state.scroll,
			value: `${formatNumber(scrollVelocity, 0)} px/dtk`,
			baseline: 'sinyal opsional'
		}
	]);

	function computeMedian(values: number[]): number {
		if (values.length === 0) return 0;
		const sorted = [...values].sort((a, b) => a - b);
		const mid = Math.floor(sorted.length / 2);
		return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
	}

	function resetWindowCollector(nowMs = Date.now()) {
		windowStartMs = nowMs;
		windowElapsedSec = 0;
		keyCount = 0;
		charCount = 0;
		backspaceCount = 0;
		pauseMsMedian = 0;
		tabLeaveCount = 0;
		windowTotalTicks = 0;
		windowActiveTicks = 0;
		windowIdleTicks = 0;
		scrollVelocity = 0;
		pauseGaps = [];
		lastKeyMs = null;
		scrollSpeedSum = 0;
		scrollSampleCount = 0;
		lastInteractionMs = nowMs;
	}

	function recordScrollDelta(deltaPx: number, dtMs: number) {
		if (!consent.state.scroll) return;
		if (dtMs < 16 || dtMs > 2000 || deltaPx <= 0) return;
		const speed = Math.min(20_000, deltaPx / (dtMs / 1000));
		scrollSpeedSum += speed;
		scrollSampleCount += 1;
		scrollVelocity = scrollSpeedSum / scrollSampleCount;
	}

	function handleNotesKeydown(e: KeyboardEvent) {
		const now = Date.now();
		lastInteractionMs = now;
		if (!consent.state.typing) return;

		// Hanya hitung jumlah & jeda waktu; karakter yang diketik TIDAK pernah disimpan.
		const isBackspace = e.key === 'Backspace' || e.key === 'Delete';
		const isCharKey =
			!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === 'Enter');
		if (!isBackspace && !isCharKey) return;

		keyCount += 1;
		if (isBackspace) {
			backspaceCount += 1;
		} else {
			charCount += 1;
		}

		if (lastKeyMs !== null) {
			const gap = now - lastKeyMs;
			if (gap >= 50 && gap <= 10_000) {
				if (pauseGaps.length >= 2000) pauseGaps.shift();
				pauseGaps.push(gap);
				pauseMsMedian = computeMedian(pauseGaps);
			}
		}
		lastKeyMs = now;
	}

	function handleNotesScroll(e: Event) {
		const now = Date.now();
		lastInteractionMs = now;
		const el = e.currentTarget as HTMLTextAreaElement | null;
		if (!el) return;
		const currentTop = el.scrollTop;
		if (lastNotesScrollMs !== null) {
			recordScrollDelta(Math.abs(currentTop - lastNotesScrollTop), now - lastNotesScrollMs);
		}
		lastNotesScrollTop = currentTop;
		lastNotesScrollMs = now;
	}

	function handleTimerStatusChange(next: TimerStatus) {
		const prev = timerStatus;
		timerStatus = next;
		// Jika baru mulai sesi dan window sebelumnya sudah terlalu lama menganggur (> 25 mnt), mulai window segar.
		if (next === 'running' && prev !== 'running' && Date.now() - windowStartMs > 25 * 60_000) {
			resetWindowCollector(Date.now());
		}
	}

	function formatHHMM(date = new Date()): string {
		return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
	}

	async function flushWindow(trigger: 'auto' | 'complete' | 'manual') {
		if (syncingWindow) return;

		const nowMs = Date.now();
		const elapsedMs = nowMs - windowStartMs;

		if (elapsedMs < WINDOW_MIN_MS) {
			if (trigger === 'manual') {
				const remain = Math.max(1, Math.ceil((WINDOW_MIN_MS - elapsedMs) / 1000));
				toast.push(`Tunggu ${remain} detik lagi (minimal durasi window 1 menit).`, 'neutral');
			}
			return;
		}

		if (!auth.isAuthenticated) {
			if (trigger === 'manual') {
				toast.push(
					'Masuk atau aktifkan Mode Demo terlebih dahulu untuk menyinkronkan agregat.',
					'amber'
				);
			}
			return;
		}

		if (!sensingActive || !hasRequiredIngestConsent) {
			if (trigger === 'manual') {
				const missing: string[] = [];
				if (!consent.state.typing) missing.push(SIGNAL_LABELS.typing_dynamics);
				if (!consent.state.tabSwitch) missing.push(SIGNAL_LABELS.tab_activity);
				if (!consent.state.idle) missing.push(SIGNAL_LABELS.idle_activity);
				toast.push(
					`Aktifkan izin ${missing.join(', ')} di Pusat Privasi (/app/privasi) untuk mengirim agregat.`,
					'amber',
					5500
				);
			}
			return;
		}

		const endMs = nowMs;
		const startMs = elapsedMs > WINDOW_MAX_MS ? endMs - WINDOW_MAX_MS : windowStartMs;

		syncingWindow = true;
		syncNotice = null;
		try {
			await ingestWindow({
				window_start: new Date(startMs).toISOString(),
				window_end: new Date(endMs).toISOString(),
				typing_wpm: liveTypingWpm,
				error_rate: liveErrorRate,
				pause_ms_median: pauseMsMedian,
				tab_leave_count: tabLeaveCount,
				idle_ratio: liveIdleRatio,
				...(consent.state.scroll ? { scroll_velocity: scrollVelocity } : {}),
				task_type: activeTask?.category === 'ringan' ? 'general' : 'deep_work'
			});

			sentWindowCount += 1;
			totalFocusWindowSec += Math.max(0, Math.round((endMs - startMs) / 1000));
			lastSyncLabel = formatHHMM(new Date(endMs));
			writeFocusSignals(auth.user?.id ?? null, {
				sentWindowCount,
				tabLeaveCount,
				idleRatio: liveIdleRatio,
				errorRate: liveErrorRate,
				typingWpm: liveTypingWpm,
				activeSecondsInFocus: totalFocusWindowSec,
				updatedAt: new Date(endMs).toISOString()
			});
			resetWindowCollector(Date.now());

			if (trigger === 'manual') {
				toast.push('Statistik agregat window berhasil disinkronkan ke server.', 'teal');
			}
		} catch (err) {
			if (isApiError(err) && err.status === 403 && err.code === 'CONSENT_REQUIRED') {
				const rawSignal = typeof err.details?.signal === 'string' ? err.details.signal : '';
				const friendlySignal = SIGNAL_LABELS[rawSignal] ?? (rawSignal || 'sinyal perilaku');
				syncNotice = `Izin "${friendlySignal}" belum aktif di Pusat Privasi.`;
				toast.push(
					`Sinkronisasi ditunda: aktifkan izin ${friendlySignal} di /app/privasi terlebih dahulu.`,
					'amber',
					5500
				);
			} else if (trigger === 'manual') {
				const msg = isApiError(err) ? err.message : 'Gagal mengirim agregat ke server.';
				syncNotice = msg;
				toast.push(msg, 'amber');
			}
		} finally {
			syncingWindow = false;
		}
	}

	onMount(() => {
		windowStartMs = Date.now();
		lastInteractionMs = Date.now();
		lastWindowScrollY = window.scrollY;

		void (async () => {
			const profile = await auth.hydrate();
			if (!profile) return;
			if (!consent.syncedFromServer) {
				await consent.syncFromApi();
			}
			const expectedUserId = profile.id;
			const today = localDateKey();

			const [tasksRes, noteRes] = await Promise.allSettled([
				fetchFocusTasks(today),
				consent.state.focusNotes ? fetchFocusNote(today) : Promise.resolve(null)
			]);

			if ((auth.user?.id ?? null) !== expectedUserId) return;

			if (tasksRes.status === 'fulfilled') {
				const remoteTasks: FocusTask[] = tasksRes.value.tasks.map((t) => ({
					id: t.id,
					title: t.title,
					category: t.category === 'berat' ? 'berat' : 'ringan',
					done: t.done
				}));
				if (remoteTasks.length > 0) {
					tasks = remoteTasks;
					lastSavedTasksJson = JSON.stringify(
						remoteTasks.map((t, position) => ({ ...t, position }))
					);
				}
			}
			remoteTasksReady = true;

			if (noteRes.status === 'fulfilled' && noteRes.value) {
				if (noteRes.value.note || !notes) {
					notes = noteRes.value.note;
					lastSavedNotes = noteRes.value.note;
				}
				notesSyncedToServer = true;
			}
			remoteNotesReady = true;
		})();

		const handleInteraction = () => {
			lastInteractionMs = Date.now();
		};

		const handleVisibility = () => {
			if (document.visibilityState === 'hidden') {
				if (consent.state.tabSwitch) {
					tabLeaveCount += 1;
				}
			} else {
				lastInteractionMs = Date.now();
			}
		};

		const handleWindowScroll = () => {
			const now = Date.now();
			lastInteractionMs = now;
			const currentY = window.scrollY;
			if (lastWindowScrollMs !== null) {
				recordScrollDelta(Math.abs(currentY - lastWindowScrollY), now - lastWindowScrollMs);
			}
			lastWindowScrollY = currentY;
			lastWindowScrollMs = now;
		};

		const tickInterval = setInterval(() => {
			const now = Date.now();
			windowElapsedSec = Math.max(0, Math.floor((now - windowStartMs) / 1000));
			windowTotalTicks += 1;
			const isVisible = document.visibilityState === 'visible';
			const isActive = isVisible && now - lastInteractionMs <= IDLE_WINDOW_THRESHOLD_MS;
			if (isActive) {
				windowActiveTicks += 1;
			} else {
				windowIdleTicks += 1;
			}

			// Kirim otomatis setiap 5 menit saat sesi fokus berjalan.
			if (timerStatus === 'running' && now - windowStartMs >= WINDOW_AUTO_FLUSH_MS) {
				void flushWindow('auto');
			}
		}, 1000);

		document.addEventListener('visibilitychange', handleVisibility);
		window.addEventListener('scroll', handleWindowScroll, { passive: true });
		window.addEventListener('pointerdown', handleInteraction, { passive: true });
		window.addEventListener('keydown', handleInteraction, { passive: true });
		window.addEventListener('wheel', handleInteraction, { passive: true });
		window.addEventListener('touchstart', handleInteraction, { passive: true });

		return () => {
			clearInterval(tickInterval);
			document.removeEventListener('visibilitychange', handleVisibility);
			window.removeEventListener('scroll', handleWindowScroll);
			window.removeEventListener('pointerdown', handleInteraction);
			window.removeEventListener('keydown', handleInteraction);
			window.removeEventListener('wheel', handleInteraction);
			window.removeEventListener('touchstart', handleInteraction);
		};
	});

	const themeCycle: ThemeChoice[] = ['light', 'dark', 'system'];
	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}

	function toggleQuietMode() {
		quietMode = !quietMode;
		if (quietMode) {
			mobileTab = 'catatan';
		}
		toast.push(
			quietMode
				? 'Mode Hening aktif — panel samping disembunyikan agar fokus lebih tenang.'
				: 'Mode Hening dimatikan — panel tugas & sinyal ditampilkan kembali.',
			'neutral'
		);
	}

	function handleNotesInput() {
		// Deteksi safety deterministik (rule-based) tanpa LLM.
		const res = checkSafetyText(notes);
		if (res.triggered && !safetyPrompt) {
			safetyPrompt = true;
			void safetyStore.triggerManualHelp();
		}
	}

	function handleSessionComplete() {
		productiveTime.recordFocusSessionComplete();
		totalFocusWindowSec += Math.max(60, windowActiveTicks);
		writeFocusSignals(auth.user?.id ?? null, {
			sentWindowCount: sentWindowCount + 1,
			tabLeaveCount,
			idleRatio: liveIdleRatio,
			errorRate: liveErrorRate,
			typingWpm: liveTypingWpm,
			activeSecondsInFocus: totalFocusWindowSec,
			updatedAt: new Date().toISOString()
		});
		showMicroBreak = true;
		if (Date.now() - windowStartMs >= WINDOW_MIN_MS) {
			void flushWindow('complete');
		}
	}
</script>

<svelte:head>
	<title>Focus Room · Mindscape</title>
</svelte:head>

<div class="flex flex-col">
	<!-- Header imersif 3-bagian bergaya Stitch (tanpa sidebar & bottom nav) -->
	<header
		class="-mx-4 -mt-6 border-b border-border bg-surface px-4 sm:-mx-8 sm:-mt-8 sm:px-8 lg:-mx-10 lg:-mt-10 lg:px-10"
	>
		<div class="mx-auto flex min-h-16 max-w-[1200px] items-center justify-between gap-2 py-2">
			<!-- Kiri: Kembali ke Ringkasan -->
			<div class="flex items-center justify-start">
				<a
					href={resolve('/app')}
					aria-label="Kembali ke Ringkasan"
					class="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading sm:px-3.5"
				>
					<ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
					<span class="hidden sm:inline">Kembali ke Ringkasan</span>
				</a>
			</div>

			<!-- Tengah: Judul Fraunces -->
			<div class="flex shrink-0 items-center justify-center">
				<h1 class="font-display text-headline-md font-medium whitespace-nowrap text-heading">
					Focus Room
				</h1>
			</div>

			<!-- Kanan: Ambient + Mode Hening + Tema + Bantuan -->
			<div class="flex items-center justify-end gap-1 sm:gap-2">
				<!-- Suara ambient sintetis (hujan / ombak / ruang hening) -->
				<span class="hidden sm:inline-flex">
					<AmbientSoundControl />
				</span>

				<!-- Tombol Mode Hening -->
				<button
					type="button"
					aria-pressed={quietMode}
					onclick={toggleQuietMode}
					class="press inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-[var(--dur-state)] {quietMode
						? 'border-transparent bg-btn-deep text-on-btn-deep'
						: 'border-border-strong bg-surface text-heading hover:bg-canvas'}"
				>
					{#if quietMode}
						<Eye class="size-3.5 shrink-0" aria-hidden="true" />
					{:else}
						<EyeOff class="size-3.5 shrink-0" aria-hidden="true" />
					{/if}
					<span class="hidden sm:inline">Mode Hening</span>
				</button>

				<!-- Toggle tema -->
				<button
					type="button"
					onclick={nextTheme}
					aria-label="Ganti tema tampilan"
					title="Ganti tema ({theme.choice})"
					class="inline-flex size-9 items-center justify-center rounded-full border border-border bg-surface text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading"
				>
					{#if theme.choice === 'light'}
						<Sun class="size-4" aria-hidden="true" />
					{:else if theme.choice === 'dark'}
						<Moon class="size-4" aria-hidden="true" />
					{:else}
						<Monitor class="size-4" aria-hidden="true" />
					{/if}
				</button>

				<!-- Tombol bantuan tenang (compact) -->
				<span class="hidden sm:inline-flex">
					<HelpButton compact class="!size-9 !min-h-9" />
				</span>
			</div>
		</div>
	</header>

	<!-- Area kerja utama: 66/34 di desktop, terpusat saat Mode Hening -->
	<div
		class="mx-auto mt-5 w-full transition-all duration-[var(--dur-drawer)] sm:mt-7 {quietMode
			? 'max-w-[740px]'
			: 'grid max-w-[1200px] grid-cols-1 items-start gap-5 lg:grid-cols-[66fr_34fr] lg:gap-8'}"
	>
		<!-- Kolom kiri utama (Timer + Tab mobile + Catatan) -->
		<div class="flex flex-col gap-5 sm:gap-6">
			<div use:reveal={{ y: 10 }}>
				<FocusTimer
					defaultMinutes={45}
					sessionLabel={timerEyebrow}
					onComplete={handleSessionComplete}
					onStatusChange={handleTimerStatusChange}
				/>
			</div>

			<!-- Switcher 3-tab mobile (hanya < lg dan saat Mode Hening mati) -->
			{#if !quietMode}
				<div
					role="tablist"
					aria-label="Panel pendukung fokus"
					class="grid w-full grid-cols-3 gap-1 rounded-full border border-border bg-surface p-1 shadow-soft lg:hidden"
				>
					<button
						type="button"
						role="tab"
						aria-selected={mobileTab === 'catatan'}
						onclick={() => (mobileTab = 'catatan')}
						class="h-10 rounded-full text-xs font-semibold transition-colors duration-[var(--dur-state)] {mobileTab ===
						'catatan'
							? 'bg-btn-deep text-on-btn-deep'
							: 'text-ink-2 hover:text-heading'}"
					>
						Catatan
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mobileTab === 'tugas'}
						onclick={() => (mobileTab = 'tugas')}
						class="h-10 rounded-full text-xs font-semibold transition-colors duration-[var(--dur-state)] {mobileTab ===
						'tugas'
							? 'bg-btn-deep text-on-btn-deep'
							: 'text-ink-2 hover:text-heading'}"
					>
						Tugas ({tasks.length})
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mobileTab === 'sinyal'}
						onclick={() => {
							mobileTab = 'sinyal';
							signalOpen = true;
						}}
						class="h-10 rounded-full text-xs font-semibold transition-colors duration-[var(--dur-state)] {mobileTab ===
						'sinyal'
							? 'bg-btn-deep text-on-btn-deep'
							: 'text-ink-2 hover:text-heading'}"
					>
						Sinyal
					</button>
				</div>
			{/if}

			<!-- Kartu Catatan Sesi -->
			<section
				aria-label="Catatan sesi"
				class="flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 {quietMode ||
				mobileTab === 'catatan'
					? 'flex'
					: 'hidden lg:flex'}"
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<label for="focus-notes" class="font-display text-headline-md font-medium text-heading">
						Catatan sesi ini — <AccentText>{activeTaskTitle}</AccentText>
					</label>
					<span
						class="font-metric rounded-full border border-teal/40 bg-teal-subtle px-2.5 py-1 text-xs leading-none text-teal"
					>
						{auth.isAuthenticated && consent.state.focusNotes
							? notesSyncedToServer
								? 'Terenkripsi · Sinkron'
								: 'Terenkripsi'
							: 'Lokal'}
					</span>
				</div>

				<textarea
					id="focus-notes"
					bind:value={notes}
					oninput={handleNotesInput}
					onkeydown={handleNotesKeydown}
					onscroll={handleNotesScroll}
					placeholder="Tulis poin pikiran atau ringkasan kerja selama sesi berlangsung..."
					class="min-h-[210px] w-full resize-y rounded-xl border border-border bg-canvas p-4 text-[15px] leading-relaxed text-ink placeholder:text-ink-3 transition-colors duration-[var(--dur-state)] focus:border-ocean focus:outline-none sm:min-h-[240px]"
				></textarea>

				{#if safetyPrompt}
					<div
						role="alert"
						class="flex flex-col gap-3 rounded-xl border border-teal/40 bg-teal-subtle px-4 py-3.5 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
					>
						<div class="space-y-1">
							<p class="font-semibold text-heading">Kamu tidak sendirian.</p>
							<p class="text-xs leading-relaxed text-ink-2">
								Catatanmu tetap aman di sini. Kalau kamu siap, buka ruang bantuan untuk kontak yang
								bisa menemani sekarang.
							</p>
						</div>
						<div class="flex shrink-0 flex-wrap gap-2">
							<Button href={resolve('/bantuan?from=catatan')} variant="support" shape="pill">
								Buka Ruang Bantuan
							</Button>
							<button
								type="button"
								onclick={() => (safetyPrompt = false)}
								class="rounded-full px-3 text-xs font-medium text-ink-2 hover:text-heading"
							>
								Tutup pesan
							</button>
						</div>
					</div>
				{/if}

				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="inline-flex items-center gap-2 text-xs text-ink-2">
						<span
							class="size-1.5 shrink-0 rounded-full {sensingActive ? 'bg-[#14B8A6]' : 'bg-ink-3'}"
							aria-hidden="true"
						></span>
						<span>
							{#if sensingActive}
								Sensing agregat aktif · Isi ketikan tidak direkam
							{:else}
								Sensing nonaktif · Isi ketikan tidak direkam
							{/if}
						</span>
					</span>
					<button
						type="button"
						onclick={() => (showMicroBreak = !showMicroBreak)}
						class="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 text-xs font-medium text-ink-2 transition-colors duration-[var(--dur-state)] hover:border-border-strong hover:text-heading"
					>
						<Wind class="size-3.5 text-teal" aria-hidden="true" />
						<span>{showMicroBreak ? 'Tutup jeda napas' : 'Jeda singkat'}</span>
					</button>
				</div>
			</section>

			<!-- Kartu Micro-break muncul tenang saat sesi selesai atau diminta -->
			{#if showMicroBreak}
				<div transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}>
					<MicroBreakCard pausedBySafety={safetyStore.pausedQuests} />
				</div>
			{/if}
		</div>

		<!-- Kolom kanan (Tugas + Sinyal agregat terlipat); disembunyikan halus saat Mode Hening -->
		{#if !quietMode}
			<aside
				transition:fade={{ duration: motionSafe(DURATION.drawer) }}
				class="flex flex-col gap-5 sm:gap-6"
			>
				<div class={mobileTab === 'tugas' ? 'block' : 'hidden lg:block'}>
					<div
						class="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal/30 bg-teal-subtle/50 px-4 py-2.5 text-xs"
					>
						<div class="min-w-0">
							<p class="font-semibold text-heading">
								Poin Focus Room:
								<span class="font-metric text-teal">
									{focusRoomPoints.earnedPoints}/{focusRoomPoints.maxPoints} pt
								</span>
								<span class="font-metric ml-1 text-[11px] font-medium text-ink-2">
									({tierLabel(focusRoomPoints.tier)})
								</span>
							</p>
							<p class="truncate text-[11px] text-ink-2">{focusRoomPoints.statement}</p>
						</div>
					</div>
					<TaskList bind:tasks />
				</div>

				<!-- Kartu Sinyal Agregat (window 5 menit) terlipat bergaya Stitch -->
				<section
					aria-label="Sinyal agregat (window 5 menit)"
					class="flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 {mobileTab ===
					'sinyal'
						? 'flex'
						: 'hidden lg:flex'}"
				>
					<div class="flex items-start justify-between gap-3">
						<div class="space-y-1.5">
							<h2 class="font-display text-[18px] leading-[24px] font-medium text-heading">
								Sinyal agregat (window 5 menit)
							</h2>
							<p
								class="inline-flex items-center gap-1.5 text-xs font-medium {sensingActive
									? 'text-teal'
									: 'text-ink-3'}"
							>
								<span
									class="size-1.5 shrink-0 rounded-full {sensingActive
										? 'bg-[#14B8A6]'
										: 'bg-ink-3'}"
									aria-hidden="true"
								></span>
								{#if sensingActive}
									<span>Sensing agregat aktif · Isi ketikan tidak direkam</span>
								{:else}
									<span>Izin sinyal dimatikan di Pusat Privasi</span>
								{/if}
							</p>
							{#if sentWindowCount > 0}
								<p class="font-metric inline-flex items-center gap-1.5 text-[11px] text-teal">
									<CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
									<span>
										Tersinkron ke server ({sentWindowCount} window terkirim){lastSyncLabel
											? ` · ${lastSyncLabel}`
											: ''}
									</span>
								</p>
							{/if}
						</div>

						<button
							type="button"
							aria-expanded={signalOpen}
							onclick={() => (signalOpen = !signalOpen)}
							class="press inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-canvas px-3 py-1.5 text-xs font-medium whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
						>
							<span>{signalOpen ? 'Tutup' : 'Lihat metrik'}</span>
							<ChevronDown
								class="size-3.5 transition-transform duration-[var(--dur-drawer)] {signalOpen
									? 'rotate-180'
									: ''}"
								aria-hidden="true"
							/>
						</button>
					</div>

					{#if signalOpen}
						<div
							transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
							class="flex flex-col gap-3 border-t border-border pt-3"
						>
							<p class="flex items-start gap-2 text-xs leading-relaxed text-ink-2">
								<ShieldCheck class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
								<span>
									Hanya statistik waktu dan jumlah yang dihitung. Isi ketikan tidak pernah direkam.
								</span>
							</p>

							<div class="grid grid-cols-2 gap-2.5">
								{#each signalRows as row (row.id)}
									<div
										class="rounded-xl border border-border p-3 {row.id === 'scroll'
											? 'col-span-2'
											: ''} {row.enabled ? 'bg-canvas' : 'bg-subtle/60 opacity-80'}"
									>
										<div class="flex items-center justify-between gap-1">
											<span class="text-[11px] font-medium text-ink-2">{row.label}</span>
											{#if !row.enabled}
												<Pill tone="neutral" icon={Lock} class="!px-1.5 !py-0.5 !text-[10px]">
													Mati
												</Pill>
											{/if}
										</div>
										{#if row.enabled}
											<p class="font-metric mt-1 text-sm font-semibold text-heading">{row.value}</p>
											<p class="font-metric mt-0.5 text-[11px] text-ink-3">{row.baseline}</p>
										{:else}
											<p class="mt-1 text-[11px] leading-snug text-ink-3">
												Aktifkan di <a href={resolve('/app/privasi')} class="text-ocean underline">
													Privasi
												</a>.
											</p>
										{/if}
									</div>
								{/each}
							</div>

							<!-- Status sinkronisasi & tombol kirim manual -->
							<div
								class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2.5"
							>
								<div class="space-y-0.5">
									<p class="font-metric text-[11px] font-medium text-heading">
										Window berjalan · {windowElapsedLabel}
									</p>
									{#if syncNotice}
										<p class="text-[11px] text-amber-ink">{syncNotice}</p>
									{:else if sentWindowCount > 0}
										<p class="text-[11px] text-teal">
											Tersinkron ke server ({sentWindowCount} window terkirim)
										</p>
									{:else if !auth.isAuthenticated}
										<p class="text-[11px] text-ink-3">Mode tamu · statistik dihitung lokal</p>
									{:else if !hasRequiredIngestConsent}
										<p class="text-[11px] text-ink-3">
											Aktifkan ketik, tab, &amp; idle di <a
												href={resolve('/app/privasi')}
												class="text-ocean underline"
											>
												Privasi
											</a>
										</p>
									{:else}
										<p class="text-[11px] text-ink-3">
											Otomatis terkirim tiap 5 mnt saat timer berjalan
										</p>
									{/if}
								</div>

								<button
									type="button"
									disabled={syncingWindow || !canFlushByDuration}
									onclick={() => flushWindow('manual')}
									class="press inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 py-1.5 text-[11px] font-semibold text-heading transition-colors duration-[var(--dur-state)] hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
								>
									<CloudUpload class="size-3.5 text-ocean" aria-hidden="true" />
									<span>
										{#if syncingWindow}
											Mengirim...
										{:else if !canFlushByDuration}
											Tunggu {Math.max(1, 60 - windowElapsedSec)} dtk
										{:else}
											Kirim agregat sekarang
										{/if}
									</span>
								</button>
							</div>
						</div>
					{/if}
				</section>
			</aside>
		{/if}
	</div>
</div>
