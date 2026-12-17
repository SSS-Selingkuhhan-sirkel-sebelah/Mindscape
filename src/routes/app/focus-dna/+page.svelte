<script lang="ts">
	import { onMount } from 'svelte';
	import { Check, CalendarCheck2, Laptop, Lock, RefreshCw } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import ConfidenceBadge from '#lib/components/domain/ConfidenceBadge.svelte';
	import RhythmBar24h from '#lib/components/domain/RhythmBar24h.svelte';
	import HourHeatStrip from '#lib/components/domain/HourHeatStrip.svelte';
	import { isApiError } from '#lib/api/client.js';
	import {
		fetchFocusDna,
		fetchFocusDnaSchedule,
		saveFocusDnaSchedule,
		saveFocusTasks,
		type FocusDnaResponse
	} from '#lib/api/mindscape.js';
	import { TODAY_SUMMARY } from '#lib/mock/demo.js';
	import {
		FOCUS_DNA_HOURS,
		FOCUS_DNA_SCHEDULE,
		DEFAULT_SCHEDULE_UNDER_5_DAYS,
		type HourBlock
	} from '#lib/mock/features.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import {
		productiveTime,
		formatDateShortId,
		formatProductiveHuman
	} from '#lib/stores/productiveTime.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { demoDataAllowed } from '#lib/utils/session.js';
	import {
		localDateKey,
		readFocusSchedule,
		writeFocusSchedule,
		readFocusTasks,
		writeFocusTasks
	} from '#lib/utils/focusLocal.js';
	import { reveal, revealGroup } from '#lib/utils/reveal.js';
	import type { ConfidenceLevel, FocusTask } from '#lib/types/domain.js';

	type ScheduleDisplaySlot = {
		time: string;
		title: string;
		difficulty: 'berat' | 'sedang' | 'ringan' | 'jeda';
		note: string;
	};

	const qaState = $derived(page.url.searchParams.get('state'));
	const isPersonal = $derived(auth.isPersonalAccount);
	const canUseDemo = $derived(demoDataAllowed(auth.sessionMode));

	const EMPTY_HOURS: HourBlock[] = Array.from({ length: 24 }, (_, hour) => ({
		hour,
		label: String(hour).padStart(2, '0'),
		score: 0,
		zone: 'istirahat',
		activeSeconds: 0,
		tabSwitches: 0,
		completedSessions: 0
	}));

	let loading = $state(true);
	let localFocusDna = $state<FocusDnaResponse | null>(null);
	let consentBlockedSignal = $state<string | null>(null);
	let loadError = $state<string | null>(null);

	const focusDna = $derived(consentBlockedSignal ? null : (localFocusDna ?? workspace.focusDna));

	let acceptedTimes = $state<string[]>([]);
	let scheduleStorageKey = $state<string | null>(null);
	let rhythmMode = $state<'live' | 'baseline'>('live');
	const currentHour = new Date().getHours();

	function formatHourList(hours: number[] | undefined): string | null {
		if (!hours || hours.length === 0) return null;
		const unique = [...new Set(hours.filter((h) => Number.isInteger(h) && h >= 0 && h <= 23))].sort(
			(a, b) => a - b
		);
		if (unique.length === 0) return null;

		// Pilih rentang terpanjang (atau rentang pertama bila sama) agar tetap rapi 1 baris di DeepPanel.
		let bestStart = unique[0];
		let bestEnd = unique[0];
		let runStart = unique[0];
		let runEnd = unique[0];
		for (let i = 1; i < unique.length; i++) {
			if (unique[i] === runEnd + 1) {
				runEnd = unique[i];
			} else {
				if (runEnd - runStart > bestEnd - bestStart) {
					bestStart = runStart;
					bestEnd = runEnd;
				}
				runStart = unique[i];
				runEnd = unique[i];
			}
		}
		if (runEnd - runStart > bestEnd - bestStart) {
			bestStart = runStart;
			bestEnd = runEnd;
		}
		return `${String(bestStart).padStart(2, '0')}:00–${String((bestEnd + 1) % 24).padStart(2, '0')}:00`;
	}

	async function loadFocusDnaData() {
		if (!auth.isAuthenticated) return;
		loading = true;
		consentBlockedSignal = null;
		loadError = null;
		const today = localDateKey();
		const [dnaResult, , schedResult] = await Promise.allSettled([
			fetchFocusDna(),
			productiveTime.refreshRemoteSummary(7),
			fetchFocusDnaSchedule(today)
		]);

		if (dnaResult.status === 'fulfilled') {
			localFocusDna = dnaResult.value;
			workspace.focusDna = dnaResult.value;
		} else {
			const err: unknown = dnaResult.reason;
			if (isApiError(err) && err.status === 403 && err.code === 'CONSENT_REQUIRED') {
				consentBlockedSignal =
					typeof err.details?.signal === 'string' && err.details.signal
						? err.details.signal
						: 'typing_dynamics';
				localFocusDna = null;
			} else {
				loadError = isApiError(err)
					? err.message
					: 'Gagal memuat Focus DNA dari server. Coba lagi sebentar.';
			}
		}

		if (schedResult.status === 'fulfilled' && schedResult.value.accepted_slots.length > 0) {
			acceptedTimes = schedResult.value.accepted_slots;
		}
		loading = false;
	}

	onMount(() => {
		void (async () => {
			await auth.hydrate();
			if (auth.isAuthenticated) {
				await loadFocusDnaData();
			} else {
				loading = false;
			}
		})();
	});

	const isQaLearning = $derived(qaState === 'learning');
	const isUnder5Days = $derived(
		isQaLearning ||
			(isPersonal && focusDna?.status !== 'siap') ||
			(!auth.isAuthenticated && baselineStatus.activeDays < 3)
	);
	// Akun pribadi hanya memakai datanya sendiri mulai hari ke-1 (tidak mencampur visual demo).
	const canUseDemoVisuals = $derived(canUseDemo);

	const activeDaysCount = $derived.by(() => {
		if (qaState === 'learning') return Math.min(baselineStatus.activeDays, 3);
		if (focusDna && auth.isAuthenticated) {
			return Math.max(focusDna.active_days, productiveTime.historyDays.length);
		}
		if (isPersonal) return productiveTime.historyDays.length;
		return isUnder5Days ? Math.min(baselineStatus.activeDays, 3) : TODAY_SUMMARY.activeDays;
	});

	const confidenceLevel = $derived.by<ConfidenceLevel>(() => {
		if (isUnder5Days) return 'rendah';
		if (auth.isAuthenticated && focusDna) {
			if (focusDna.active_days >= 14) return 'tinggi';
			if (focusDna.active_days >= 7) return 'sedang';
			return 'rendah';
		}
		return isPersonal ? 'rendah' : TODAY_SUMMARY.confidence;
	});

	// Ringkasan live dari GET /activity/today (via productiveTime.remoteToday) + Focus DNA
	const remoteToday = $derived(productiveTime.remoteToday);
	const remoteRhythm = $derived(productiveTime.remoteRhythm);
	const hasRemoteRhythm = $derived(Boolean(remoteRhythm && remoteRhythm.hours.length === 24));

	const liveActiveSeconds = $derived(
		remoteToday
			? Math.max(productiveTime.todayActiveSeconds, remoteToday.active_seconds)
			: productiveTime.todayActiveSeconds
	);
	const liveTargetMinutes = $derived(remoteToday?.target_minutes ?? 120);
	const liveProgressPct = $derived(
		remoteToday
			? Math.min(100, Math.round(remoteToday.progress_percent))
			: Math.min(100, Math.round((liveActiveSeconds / Math.max(1, liveTargetMinutes * 60)) * 100))
	);
	const liveTabSwitchCount = $derived(
		remoteToday
			? Math.max(productiveTime.todayTabSwitches, remoteToday.tab_switch_count)
			: productiveTime.todayTabSwitches
	);
	const liveDistractionRate = $derived(remoteToday?.distraction_rate ?? null);

	const liveGoldenHours = $derived(
		productiveTime.todayHourlyBlocks
			.filter((b) => (b.activeSeconds ?? 0) > 0 || (b.completedSessions ?? 0) > 0)
			.sort((a, b) => b.score - a.score)
			.slice(0, 2)
			.map((b) => b.hour)
	);
	const liveSlumpHours = $derived(
		productiveTime.todayHourlyBlocks.filter((b) => b.zone === 'lesu').map((b) => b.hour)
	);

	const goldenWindowLabel = $derived(
		formatHourList(focusDna?.golden_hours) ??
			remoteRhythm?.productive_window?.label ??
			formatHourList(liveGoldenHours) ??
			(canUseDemoVisuals ? TODAY_SUMMARY.goldenWindow : '—')
	);

	const sluggishWindowLabel = $derived(
		formatHourList(focusDna?.sluggish_hours) ??
			remoteRhythm?.distraction_window?.label ??
			formatHourList(liveSlumpHours) ??
			(canUseDemoVisuals ? TODAY_SUMMARY.slumpWindow : 'Belum terdeteksi')
	);

	const optimalFocusMinutes = $derived.by(() => {
		if (focusDna && (focusDna.optimal_focus_minutes ?? 0) > 0) {
			return Math.round(focusDna.optimal_focus_minutes as number);
		}
		const longestSec =
			remoteToday?.longest_undistracted_session?.duration_seconds ??
			remoteRhythm?.longest_undistracted_session?.duration_seconds ??
			0;
		if (longestSec >= 60) {
			return Math.max(15, Math.min(60, Math.round(longestSec / 60)));
		}
		if (liveActiveSeconds >= 60) {
			return Math.max(15, Math.min(45, Math.round(liveActiveSeconds / 60)));
		}
		return canUseDemoVisuals ? TODAY_SUMMARY.optimalDurationMin : 25;
	});

	const remoteRhythmBlocks = $derived.by<HourBlock[] | null>(() => {
		if (!remoteRhythm || remoteRhythm.hours.length !== 24) return null;
		return remoteRhythm.hours.map((h) => ({
			hour: h.hour,
			label: String(h.hour).padStart(2, '0'),
			score: Math.max(0, Math.min(100, Math.round(h.score))),
			zone: h.zone === 'produktif' ? 'emas' : h.zone,
			activeSeconds: h.active_seconds,
			tabSwitches: h.tab_switch_count,
			completedSessions: h.completed_events
		}));
	});

	const displayedHours = $derived(
		rhythmMode === 'live'
			? productiveTime.todayHourlyBlocks
			: (remoteRhythmBlocks ?? (canUseDemoVisuals ? FOCUS_DNA_HOURS : EMPTY_HOURS))
	);

	const defaultRhythmHour = $derived.by(() => {
		if (rhythmMode === 'live') return currentHour;
		if (remoteRhythm?.peak_hour !== undefined) return remoteRhythm.peak_hour;
		if (focusDna?.golden_hours?.length) return focusDna.golden_hours[0];
		return 10;
	});

	const rhythmSchedule = $derived.by<ScheduleDisplaySlot[]>(() => {
		if (!remoteRhythm || remoteRhythm.status === 'belum_ada_data') return [];
		const slots: ScheduleDisplaySlot[] = [];
		const productive = remoteRhythm.productive_window;
		const distraction = remoteRhythm.distraction_window;
		if (productive) {
			slots.push({
				time: productive.label,
				title: 'Tugas berat di jam produktif',
				difficulty: 'berat',
				note: `Rata-rata skor fokus ${Math.round(productive.avg_score)} dari ${productive.active_minutes} menit aktif.`
			});
		}
		if (distraction) {
			slots.push({
				time: distraction.label,
				title: 'Jeda atau tugas ringan',
				difficulty: 'jeda',
				note: 'Waktu rawan distraksi. Sisipkan jeda pendek atau tugas ringan.'
			});
		}
		return slots;
	});

	const schedule = $derived.by<ScheduleDisplaySlot[]>(() => {
		if (auth.isAuthenticated && focusDna?.schedule?.blocks?.length) {
			return focusDna.schedule.blocks.map((b) => ({
				time: `${b.start}–${b.end}`,
				title: b.title,
				difficulty: b.difficulty,
				note: b.reason
			}));
		}
		if (rhythmSchedule.length > 0) return rhythmSchedule;
		if (isPersonal) {
			const slots: ScheduleDisplaySlot[] = [];
			if (goldenWindowLabel !== '—') {
				slots.push({
					time: goldenWindowLabel,
					title: 'Blok fokus utama di jam aktifmu',
					difficulty: 'berat',
					note: 'Disusun langsung dari jam dengan skor fokus terbaikmu hari ini.'
				});
			} else {
				const startH = String(currentHour).padStart(2, '0');
				const endH = String((currentHour + 1) % 24).padStart(2, '0');
				slots.push({
					time: `${startH}:00–${endH}:00`,
					title: 'Blok fokus pertama hari ini',
					difficulty: 'berat',
					note: `Mulai sesi ${optimalFocusMinutes} menit di Focus Room untuk mencatat ritme pribadimu.`
				});
			}
			if (sluggishWindowLabel.includes('–')) {
				slots.push({
					time: sluggishWindowLabel,
					title: 'Jeda atau tugas ringan',
					difficulty: 'jeda',
					note: 'Terpantau distraksi meningkat pada jam ini — sisipkan jeda singkat.'
				});
			}
			return slots;
		}
		const fallback = isUnder5Days ? DEFAULT_SCHEDULE_UNDER_5_DAYS : FOCUS_DNA_SCHEDULE;
		return fallback.map((s) => ({
			time: s.time,
			title: s.title,
			difficulty: s.type,
			note: s.note
		}));
	});

	const scheduleNote = $derived(
		auth.isAuthenticated && focusDna?.schedule?.note
			? focusDna.schedule.note
			: rhythmSchedule.length > 0
				? 'Disusun dari jam produktif dan jam rawan distraksi Activity Tracking.'
				: isPersonal
					? 'Disusun langsung dari aktivitas & jam aktif yang sudah masuk hari ini.'
					: 'Disusun otomatis menyesuaikan Jam Emas dan Jam Lesumu.'
	);

	$effect(() => {
		const key = `${auth.sessionMode}:${auth.user?.id ?? 'anon'}`;
		if (scheduleStorageKey === key) return;
		scheduleStorageKey = key;
		acceptedTimes = readFocusSchedule(auth.user?.id ?? null);
	});

	$effect(() => {
		if (!scheduleStorageKey) return;
		writeFocusSchedule(auth.user?.id ?? null, acceptedTimes);
	});

	const allAccepted = $derived(
		schedule.length > 0 && schedule.every((slot) => acceptedTimes.includes(slot.time))
	);

	function scheduleTaskId(time: string): string {
		return `schedule-${time}`;
	}

	function syncAcceptedSlotsRemote(nextSlots: string[]) {
		if (!auth.isAuthenticated) return;
		const validSlots = nextSlots.filter((s) => /^\d{2}:\d{2}\s*[–—-]\s*\d{2}:\d{2}$/.test(s));
		void saveFocusDnaSchedule(localDateKey(), validSlots).catch(() => undefined);
	}

	function syncFocusTasksRemote(nextTasks: FocusTask[]) {
		if (!auth.isAuthenticated) return;
		void saveFocusTasks(
			localDateKey(),
			nextTasks.map((t, position) => ({
				id: t.id,
				title: t.title.trim().slice(0, 280) || 'Tugas',
				category: t.category,
				done: t.done,
				position
			}))
		).catch(() => undefined);
	}

	function addSlotToFocusRoom(slot: ScheduleDisplaySlot, syncRemote = true): FocusTask[] {
		const userId = auth.user?.id ?? null;
		const existing = readFocusTasks(userId) ?? [];
		const id = scheduleTaskId(slot.time);
		if (existing.some((task) => task.id === id)) return existing;
		const next: FocusTask[] = [
			{
				id,
				title: `${slot.title} (${slot.time})`,
				category: slot.difficulty === 'berat' ? 'berat' : 'ringan',
				done: false
			},
			...existing
		];
		writeFocusTasks(userId, next);
		if (syncRemote) syncFocusTasksRemote(next);
		return next;
	}

	function removeSlotFromFocusRoom(time: string) {
		const userId = auth.user?.id ?? null;
		const existing = readFocusTasks(userId);
		if (!existing) return;
		const next = existing.filter((task) => task.id !== scheduleTaskId(time));
		writeFocusTasks(userId, next);
		syncFocusTasksRemote(next);
	}

	function toggleSlot(time: string) {
		const slot = schedule.find((item) => item.time === time);
		if (acceptedTimes.includes(time)) {
			acceptedTimes = acceptedTimes.filter((t) => t !== time);
			removeSlotFromFocusRoom(time);
			syncAcceptedSlotsRemote(acceptedTimes);
			toast.push(`Slot ${time} dilepas dari daftar tugas.`, 'neutral');
		} else {
			acceptedTimes = [...acceptedTimes, time];
			if (slot) addSlotToFocusRoom(slot);
			syncAcceptedSlotsRemote(acceptedTimes);
			toast.push(`Slot ${time} ditambahkan ke jadwal Focus Room.`, 'teal');
		}
	}

	function acceptAll() {
		acceptedTimes = schedule.map((s) => s.time);
		let latestTasks: FocusTask[] = readFocusTasks(auth.user?.id ?? null) ?? [];
		for (const slot of schedule) {
			latestTasks = addSlotToFocusRoom(slot, false);
		}
		syncFocusTasksRemote(latestTasks);
		syncAcceptedSlotsRemote(acceptedTimes);
		toast.push('Semua usulan jadwal masuk ke daftar tugas Focus Room.', 'teal');
	}

	function rowAccent(difficulty: ScheduleDisplaySlot['difficulty']): string {
		if (difficulty === 'berat') return 'border-l-teal';
		if (difficulty === 'sedang') return 'border-l-ocean';
		if (difficulty === 'jeda') return 'border-l-amber';
		return 'border-l-border-strong';
	}

	function pillTone(
		difficulty: ScheduleDisplaySlot['difficulty']
	): 'teal' | 'ocean' | 'neutral' | 'amber' {
		if (difficulty === 'berat') return 'teal';
		if (difficulty === 'sedang') return 'ocean';
		if (difficulty === 'jeda') return 'amber';
		return 'neutral';
	}

	function badgeLabel(difficulty: ScheduleDisplaySlot['difficulty']): string {
		if (difficulty === 'berat') return 'Jam Emas · Tugas Berat';
		if (difficulty === 'sedang') return 'Stabil · Tugas Sedang';
		if (difficulty === 'jeda') return 'Jeda & Pemulihan';
		return 'Ringan · Tugas Ringan';
	}
</script>

<svelte:head>
	<title>Focus DNA · Mindscape</title>
</svelte:head>

<div class="space-y-7">
	<!-- Switcher Analitik di mobile (bottom nav menggabungkan Focus DNA & Prediksi) -->
	<div class="grid grid-cols-2 gap-1 rounded-full border border-border bg-subtle p-1 sm:hidden">
		<a
			href={resolve('/app/focus-dna')}
			aria-current="page"
			class="flex min-h-10 items-center justify-center rounded-full bg-surface text-sm font-semibold text-heading shadow-soft"
		>
			Focus DNA
		</a>
		<a
			href={resolve('/app/prediksi')}
			class="flex min-h-10 items-center justify-center rounded-full text-sm font-semibold text-ink-2 hover:text-ink"
		>
			Prediksi 7 Hari
		</a>
	</div>

	<!-- 1. Editorial Header -->
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div class="space-y-1">
			<h1
				class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[36px] sm:leading-[42px]"
			>
				<AccentText>Focus DNA</AccentText> Pribadimu
			</h1>
			<p class="max-w-2xl text-sm text-ink-2">
				Pola jam fokus terbaikmu berdasarkan riwayat sesi di Focus Room — bukan jadwal generik untuk
				semua orang.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if !loading}
				<span
					class="font-metric inline-flex items-center gap-1.5 rounded-full border border-teal/35 bg-teal-subtle px-3 py-1 text-xs font-medium text-teal"
				>
					Hari ke-{Math.max(1, activeDaysCount)} · Aktif mulai hari ini
				</span>
			{/if}
			<ConfidenceBadge level={confidenceLevel} days={activeDaysCount} />
		</div>
	</header>

	{#if consentBlockedSignal}
		<div
			role="status"
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/45 bg-amber-tint/70 px-4 py-3.5"
		>
			<div class="flex items-start gap-2.5 text-xs leading-relaxed text-amber-ink sm:text-[13px]">
				<Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<span>
					Izin <strong class="font-semibold">{consentBlockedSignal}</strong> sedang nonaktif. Kartu di
					bawah menampilkan pratinjau ritme sampai izin diaktifkan di Pusat Privasi.
				</span>
			</div>
			<div class="flex items-center gap-2">
				<Button
					href="/app/privasi?signal={encodeURIComponent(consentBlockedSignal)}"
					variant="deep"
					shape="pill"
					size="md"
					class="px-4 text-xs"
				>
					Atur di Privasi
				</Button>
				<Button
					variant="outline"
					shape="pill"
					size="md"
					icon={RefreshCw}
					onclick={loadFocusDnaData}
					class="text-xs"
				>
					Muat ulang
				</Button>
			</div>
		</div>
	{/if}

	{#if loadError}
		<Card
			tone="subtle"
			padding="md"
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-amber/40"
		>
			<p class="text-xs text-ink-2">{loadError}</p>
			<Button variant="outline" size="md" shape="pill" icon={RefreshCw} onclick={loadFocusDnaData}>
				Coba lagi
			</Button>
		</Card>
	{/if}

	{#if loading}
		<div use:reveal>
			<Card padding="lg" class="rounded-2xl">
				<Skeleton lines={8} label="Memuat data" />
			</Card>
		</div>
	{:else}
		<!-- 2. Top Deep Ocean Anchor Strip (3-column split + WaveArt) -->
		<div use:reveal>
			<DeepPanel
				as="section"
				aria-label="Ringkasan Focus DNA"
				class="grid grid-cols-1 divide-y divide-white/15 md:grid-cols-3 md:divide-x md:divide-y-0"
			>
				<WaveArt variant="strip" marker={{ x: 960, y: 48 }} class="opacity-85" />

				<div class="relative z-10 flex flex-col gap-2 p-6 sm:p-7">
					<span
						class="font-metric inline-flex items-center gap-2 text-[12px] leading-none tracking-wider text-on-deep-2 uppercase"
					>
						<span class="relative flex size-2" aria-hidden="true">
							<span
								class="absolute inline-flex size-full animate-ping rounded-full bg-[#5EEAD4] opacity-75 motion-reduce:animate-none"
							></span>
							<span class="relative inline-flex size-2 rounded-full bg-[#5EEAD4]"></span>
						</span>
						WAKTU AKTIF HARI INI
					</span>
					<span
						class="font-metric text-[26px] leading-[32px] font-medium text-on-deep sm:text-[28px] sm:leading-[34px]"
					>
						{productiveTime.todayTimerDisplay}
					</span>
					<span class="text-xs font-medium text-[#5EEAD4]">
						Aktif {formatProductiveHuman(liveActiveSeconds)} · Target {liveTargetMinutes} mnt ({liveProgressPct}%)
					</span>
				</div>

				<div class="relative z-10 flex flex-col gap-2 p-6 sm:p-7">
					<span
						class="font-metric text-[12px] leading-none tracking-wider text-on-deep-2 uppercase"
					>
						JAM EMAS &amp; DURASI OPTIMAL
					</span>
					<span
						class="font-metric text-[26px] leading-[32px] font-medium text-on-deep sm:text-[28px] sm:leading-[34px]"
					>
						{goldenWindowLabel}
					</span>
					<span class="text-xs font-medium text-on-deep-2">
						Durasi optimal <strong class="font-metric text-on-deep">
							{optimalFocusMinutes} menit
						</strong>
						/ blok · {productiveTime.todayCompletedSessions} sesi hari ini
					</span>
				</div>

				<div class="relative z-10 flex flex-col gap-2 p-6 sm:p-7">
					<span
						class="font-metric text-[12px] leading-none tracking-wider text-on-deep-2 uppercase"
					>
						JAM LESU &amp; DISTRAKSI
					</span>
					<span
						class="font-metric text-[26px] leading-[32px] font-medium text-on-deep sm:text-[28px] sm:leading-[34px]"
					>
						{sluggishWindowLabel}
					</span>
					<span class="text-xs font-medium text-[#FDE68A]">
						Pindah tab {liveTabSwitchCount}x hari ini{liveDistractionRate !== null
							? ` · Distraksi ${formatNumber(liveDistractionRate, 1)}/jam`
							: ''}
					</span>
				</div>
			</DeepPanel>
		</div>

		<!-- Rekap Jam Produktif Harian -->
		<div use:reveal={{ delay: 0.03 }}>
			<Card padding="md" class="flex flex-col gap-3 rounded-2xl">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						<Laptop class="size-4 text-teal" aria-hidden="true" />
						<h2 class="text-sm font-semibold text-heading">Catatan Jam Produktif Harian</h2>
					</div>
					<span class="text-xs text-ink-3">
						{productiveTime.remoteSynced
							? 'Tersinkron dengan Activity Tracking server · Otomatis terpisah per tanggal'
							: 'Aktif sejak masuk hingga tab ditutup · Otomatis terpisah per tanggal'}
					</span>
				</div>

				<div class="flex flex-wrap gap-2">
					{#each productiveTime.historyDays.slice(0, 7) as day (day.date)}
						{@const isToday = day.date === productiveTime.activeDate}
						<div
							class="flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs {isToday
								? 'border-teal/40 bg-teal-subtle'
								: 'border-border bg-canvas'}"
						>
							<span class="font-metric font-semibold {isToday ? 'text-teal' : 'text-heading'}">
								{isToday ? 'Hari ini' : formatDateShortId(day.date)}
							</span>
							<span class="text-border-strong" aria-hidden="true">·</span>
							<span class="font-metric font-semibold text-heading">
								{isToday
									? productiveTime.todayTimerDisplay
									: formatProductiveHuman(day.totalSeconds)}
							</span>
							<span class="font-metric text-[11px] text-ink-3">({day.sessions} sesi)</span>
						</div>
					{/each}
				</div>
			</Card>
		</div>

		<!-- 3. Peta Ritme Interaktif -->
		<div use:reveal={{ delay: 0.05 }} class="space-y-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<span class="text-xs font-medium text-ink-2">
					{rhythmMode === 'live'
						? 'Menampilkan skor fokus real-time hari ini berdasarkan durasi aktif, pindah tab, dan sesi Focus Room.'
						: hasRemoteRhythm
							? `Menampilkan ritme 7 hari dari server (${remoteRhythm?.days_with_data ?? 0} hari berdata${remoteRhythm?.provisional ? ' · sementara' : ''}).`
							: 'Menampilkan pola baseline 7 hari sebagai pembanding ritme harianmu.'}
				</span>
				<div
					role="tablist"
					aria-label="Sumber data peta ritme fokus"
					class="inline-flex rounded-full border border-border bg-surface p-0.5 text-xs shadow-soft"
				>
					<button
						type="button"
						role="tab"
						aria-selected={rhythmMode === 'live'}
						onclick={() => (rhythmMode = 'live')}
						class="rounded-full px-3 py-1 font-semibold transition-colors duration-[var(--dur-state)] {rhythmMode ===
						'live'
							? 'bg-ocean text-on-ocean-action'
							: 'text-ink-2 hover:text-heading'}"
					>
						Live hari ini
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={rhythmMode === 'baseline'}
						onclick={() => (rhythmMode = 'baseline')}
						class="rounded-full px-3 py-1 font-semibold transition-colors duration-[var(--dur-state)] {rhythmMode ===
						'baseline'
							? 'bg-ocean text-on-ocean-action'
							: 'text-ink-2 hover:text-heading'}"
					>
						{hasRemoteRhythm ? 'Ritme 7 hari (API)' : 'Pola Baseline'}
					</button>
				</div>
			</div>

			<RhythmBar24h
				hours={displayedHours}
				defaultHour={defaultRhythmHour}
				sourceBadge={rhythmMode === 'live'
					? 'Live · 45% aktif · 35% stabil · 20% sesi'
					: hasRemoteRhythm
						? `API Ritme ${remoteRhythm?.range_days ?? 7} hari${focusDna?.silhouette != null ? ` · Silhouette ${formatNumber(focusDna.silhouette, 2)}` : ''}`
						: 'Baseline 7 hari · K-Means k=3'}
			/>
		</div>

		<!-- 4. Pita Intensitas Jam Aktif -->
		<div use:reveal={{ delay: 0.08 }}>
			<Card padding="lg" class="rounded-2xl">
				<HourHeatStrip hours={displayedHours} />
			</Card>
		</div>
	{/if}

	<!-- 5. Bottom Tactile Card: Usulan jadwal tugas hari ini -->
	<div use:reveal={{ delay: 0.1 }}>
		<Card padding="lg" class="flex flex-col gap-5 rounded-2xl">
			<div
				class="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between"
			>
				<div class="space-y-0.5">
					<h2 class="font-display text-headline-md font-medium text-heading">
						Usulan jadwal hari ini
					</h2>
					<p class="text-xs text-ink-2">{scheduleNote}</p>
				</div>

				<div class="flex flex-col items-start gap-1 sm:items-end">
					<Button
						variant={allAccepted ? 'support' : 'deep'}
						shape="pill"
						icon={allAccepted ? Check : CalendarCheck2}
						onclick={acceptAll}
					>
						{allAccepted ? 'Semua masuk Focus Room' : 'Terima semua ke Focus Room'}
					</Button>
					<span class="text-xs text-ink-3">Otomatis masuk ke daftar tugas Focus Room</span>
				</div>
			</div>

			<ul use:revealGroup={{ gap: 0.07 }} class="flex flex-col gap-3">
				{#each schedule as slot (slot.time + slot.title)}
					{@const accepted = acceptedTimes.includes(slot.time)}
					<li
						data-item
						class="grid grid-cols-1 items-center gap-3 rounded-xl border border-border border-l-4 bg-canvas p-4 transition-colors duration-[var(--dur-state)] hover:border-border-strong md:grid-cols-12 {rowAccent(
							slot.difficulty
						)}"
					>
						<div
							class="font-metric text-sm font-semibold {slot.difficulty === 'jeda'
								? 'text-amber-ink'
								: 'text-heading'} md:col-span-2"
						>
							{slot.time}
						</div>

						<div class="md:col-span-3">
							<Pill tone={pillTone(slot.difficulty)}>{badgeLabel(slot.difficulty)}</Pill>
						</div>

						<div class="space-y-0.5 md:col-span-5">
							<p class="text-sm font-semibold text-heading">{slot.title}</p>
							<p class="text-xs leading-relaxed text-ink-2">{slot.note}</p>
						</div>

						<div class="flex items-center md:col-span-2 md:justify-end">
							<button
								type="button"
								onclick={() => toggleSlot(slot.time)}
								class="press inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-[var(--dur-state)] {accepted
									? 'border-teal/40 bg-teal-subtle text-teal'
									: 'border-border bg-surface text-ink-2 hover:border-border-strong hover:text-heading'}"
							>
								{#if accepted}
									<Check class="size-3.5" aria-hidden="true" />
									<span>Terjadwal</span>
								{:else}
									<span>Pakai slot</span>
								{/if}
							</button>
						</div>
					</li>
				{/each}
			</ul>
		</Card>
	</div>
</div>
