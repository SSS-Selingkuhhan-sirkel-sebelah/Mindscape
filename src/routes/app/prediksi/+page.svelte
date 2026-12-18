<script lang="ts">
	import { onMount } from 'svelte';
	import { Lock, RefreshCw } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import DataProgressChip from '#lib/components/ui/DataProgressChip.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import TideGauge from '#lib/components/domain/TideGauge.svelte';
	import ForecastChart from '#lib/components/domain/ForecastChart.svelte';
	import ForecastDayStrip from '#lib/components/domain/ForecastDayStrip.svelte';
	import DriverCurrentList from '#lib/components/domain/DriverCurrentList.svelte';
	import PreventionTimeline from '#lib/components/domain/PreventionTimeline.svelte';
	import QuestTodayPanel from '#lib/components/domain/QuestTodayPanel.svelte';
	import { respondQuest, type QuestItem, type QuestStatus } from '#lib/api/coach.js';
	import {
		applyQuestRespondResult,
		classifyRespondError,
		type RespondOutcome
	} from '#lib/utils/forecast/quests.js';
	import { formatShortDate, getCurrentCalendarDate } from '#lib/mock/demo.js';
	import { resolveDataSource } from '#lib/utils/forecast/dataSource.js';
	import { buildIllustrationView } from '#lib/utils/forecast/illustration.js';
	import { buildChartSeries } from '#lib/utils/forecast/chartSeries.js';
	import { buildHeroSummary } from '#lib/utils/forecast/hero.js';
	import { mapDrivers } from '#lib/utils/forecast/drivers.js';
	import {
		loadStepState,
		preventionStorageKey,
		saveStepState,
		toggleStep,
		type KeyValueStorage
	} from '#lib/utils/forecast/preventionStorage.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal } from '#lib/utils/reveal.js';

	const DEFAULT_DISCLAIMER =
		'Prediksi berbasis pola historis pribadimu, bukan validasi atau diagnosis klinis.';

	const qaState = $derived(page.url.searchParams.get('state'));

	// Data dibaca dari Workspace_Store (diisi `loadCore` di layout dan `refreshPrediksi`);
	// halaman tidak menyimpan salinan lokal sehingga tidak ada request ganda (Req 3.7).
	const userId = $derived(auth.user?.id ?? null);
	/** Sinyal consent bila /forecast membalas 403 CONSENT_REQUIRED (Req 4.1). */
	const consentSignal = $derived(workspace.prediksiStatus.forecast.consentSignal);
	/** Pesan error /forecast selain consent pada refresh terakhir. */
	const forecastError = $derived(consentSignal ? null : workspace.prediksiStatus.forecast.error);
	// Nilai forecast lama disembunyikan selama Banner_Consent tampil (Req 4.3).
	const forecast = $derived(consentSignal ? null : workspace.forecast);

	const source = $derived(
		resolveDataSource({
			sessionMode: auth.sessionMode,
			forecastStatus: forecast?.status ?? null,
			hasError: Boolean(forecastError),
			consentBlocked: Boolean(consentSignal),
			qaLearning: qaState === 'learning'
		})
	);
	const illustration = $derived(
		source === 'illustration' ? buildIllustrationView(getCurrentCalendarDate()) : null
	);
	// Sumber `error` tanpa cache tidak menampilkan angka apa pun (Req 2.8).
	const series = $derived(
		illustration?.series ??
			buildChartSeries(forecast?.forecast, workspace.dashboard?.trend, forecast?.generated_on)
	);
	const hero = $derived(
		buildHeroSummary({
			source,
			forecast,
			illustration: illustration ?? undefined,
			qaLearningDays: qaState === 'learning' ? baselineStatus.activeDays : undefined
		})
	);
	const drivers = $derived(illustration?.drivers ?? mapDrivers(forecast?.drivers));

	/**
	 * Skeleton hanya saat belum ada data (Req 3.1, 3.2, 4.4): sesi masih resolving, atau
	 * sesi terautentikasi tanpa cache forecast dan /forecast belum pernah dijawab atau
	 * sedang dimuat. Cache dari `loadCore` langsung dirender tanpa skeleton.
	 */
	const isInitialLoading = $derived(
		auth.sessionMode === 'resolving' ||
			(auth.isAuthenticated &&
				!workspace.forecast &&
				!consentSignal &&
				(workspace.prediksiLoading || workspace.prediksiStatus.forecast.at === null))
	);

	/** Banner_Consent "Muat ulang" dan kartu error "Coba lagi" (Req 2.9, 4.2). */
	function retryPrediksi() {
		if (!auth.isAuthenticated || !userId) return;
		void workspace.refreshPrediksi(userId, { force: true });
	}

	/** Chip `data_days` di header hanya untuk data server (Req 5.8). */
	const showDataDaysChip = $derived(hero.source === 'server' || hero.source === 'server-early');

	// Penahan gelombang: langkah dari server, atau contoh berlabel saat Ilustrasi (Req 9.1).
	const preventionSteps = $derived(illustration?.steps ?? forecast?.prevention_steps ?? []);
	const peakShortLabel = $derived(hero.peakDate ? formatShortDate(hero.peakDate) : null);
	/**
	 * Kunci Penyimpanan_Langkah per identitas sesi dan `generated_on` (Req 9.2, 9.4).
	 * Langkah contoh mode Ilustrasi tidak disimpan agar tidak tercampur dengan data server.
	 */
	const stepStorageKey = $derived(
		illustration
			? null
			: preventionStorageKey(userId, auth.sessionMode === 'demo', forecast?.generated_on ?? null)
	);
	let doneStepIds = $state<string[]>([]);

	/** localStorage bila tersedia; akses yang diblokir dianggap tidak ada (Req 9.5). */
	function stepStorage(): KeyValueStorage | null {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	}

	// Pulihkan centang setiap kali kunci berubah (Req 9.3, 9.4). Efek hanya membaca storage.
	$effect(() => {
		const key = stepStorageKey;
		doneStepIds = key ? loadStepState(stepStorage(), key) : [];
	});

	function handleToggleStep(id: string) {
		doneStepIds = toggleStep(doneStepIds, id);
		if (stepStorageKey) saveStepState(stepStorage(), stepStorageKey, doneStepIds);
	}

	const disclaimer = $derived(forecast?.disclaimer || DEFAULT_DISCLAIMER);

	// Panel quest hari ini (Req 10.1-10.7). Jeda berasal dari server (`pausedBySafety`)
	// atau dari balasan `409 SAFETY_ACTIVE` saat respond.
	const quests = $derived(workspace.quests?.quests ?? []);
	let questsPausedLocal = $state(false);
	const questsPaused = $derived((workspace.quests?.pausedBySafety ?? false) || questsPausedLocal);
	let pendingQuestId = $state<string | null>(null);

	/** Menulis hasil respond ke Workspace_Store; quest lain tidak berubah. */
	function writeQuestOutcome(logId: string, previousStatus: QuestStatus, outcome: RespondOutcome) {
		if (!workspace.quests) return false;
		const next = applyQuestRespondResult(workspace.quests.quests, logId, previousStatus, outcome);
		workspace.quests = { ...workspace.quests, quests: next.quests };
		return next.paused;
	}

	async function handleCompleteQuest(quest: QuestItem) {
		if (quest.status === 'done' || pendingQuestId || questsPaused) return;
		const logId = quest.logId;
		const previousStatus = quest.status;
		pendingQuestId = logId;
		// Update optimistis: quest langsung tampil selesai sebelum request (Req 10.2).
		writeQuestOutcome(logId, previousStatus, { kind: 'ok', status: 'done' });
		let outcome: RespondOutcome;
		try {
			const result = await respondQuest(logId, 'selesai');
			outcome = { kind: 'ok', status: result.status };
		} catch (err) {
			outcome = classifyRespondError(err);
		}
		if (writeQuestOutcome(logId, previousStatus, outcome)) questsPausedLocal = true;
		switch (outcome.kind) {
			case 'ok':
				toast.push(`Selesai: ${quest.title}`, 'teal');
				break;
			case 'already-done':
				toast.push(`Sudah selesai: ${quest.title}`, 'teal');
				break;
			case 'safety':
				toast.push('Quest dijeda sementara demi keamananmu.', 'amber');
				break;
			case 'error':
				toast.push(outcome.message, 'amber');
				break;
		}
		pendingQuestId = null;
	}

	onMount(() => {
		void (async () => {
			await auth.hydrate();
			// Tamu tidak memanggil endpoint terautentikasi; langsung memakai Ilustrasi (Req 4.5).
			const id = auth.user?.id;
			if (auth.isAuthenticated && id) {
				await workspace.refreshPrediksi(id);
			}
		})();
	});
</script>

<svelte:head>
	<title>Prediksi 7 Hari · Mindscape</title>
</svelte:head>

<div class="space-y-7">
	<!-- Switcher Analitik di mobile -->
	<div class="grid grid-cols-2 gap-1 rounded-full border border-border bg-subtle p-1 sm:hidden">
		<a
			href={resolve('/app/focus-dna')}
			class="flex min-h-10 items-center justify-center rounded-full text-sm font-semibold text-ink-2 hover:text-ink"
		>
			Focus DNA
		</a>
		<a
			href={resolve('/app/prediksi')}
			aria-current="page"
			class="flex min-h-10 items-center justify-center rounded-full bg-surface text-sm font-semibold text-heading shadow-soft"
		>
			Prediksi 7 Hari
		</a>
	</div>

	<!-- 1. Header -->
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div class="space-y-1">
			<h1
				class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[36px] sm:leading-[42px]"
			>
				Prediksi Risiko <AccentText>Burnout</AccentText>
			</h1>
			<p class="max-w-2xl text-sm text-ink-2">
				Proyeksi 7 hari ke depan dari tren stres, jam tidur, dan beban kerjamu agar kamu bisa
				menyesuaikan ritme lebih awal.
			</p>
		</div>
		{#if !isInitialLoading && showDataDaysChip}
			<div class="flex flex-wrap items-center gap-2">
				<span
					class="font-metric inline-flex items-center rounded-full border border-border bg-canvas px-3 py-1 text-xs text-ink-2"
				>
					{hero.dataDays} hari data
				</span>
				{#if hero.source === 'server-early'}
					<DataProgressChip
						current={hero.dataDays}
						target={hero.targetDays}
						ctaHref={resolve('/app/checkin')}
					/>
				{/if}
			</div>
		{/if}
	</header>

	{#if consentSignal}
		<div
			role="status"
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/45 bg-amber-tint/70 px-4 py-3.5"
		>
			<div class="flex items-start gap-2.5 text-xs leading-relaxed text-amber-ink sm:text-[13px]">
				<Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<span>
					Izin <strong class="font-semibold">{consentSignal}</strong> sedang nonaktif. Tampilan di bawah
					menampilkan pratinjau proyeksi sampai izin diaktifkan di Pusat Privasi.
				</span>
			</div>
			<div class="flex items-center gap-2">
				<Button
					href="/app/privasi?signal={encodeURIComponent(consentSignal)}"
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
					onclick={retryPrediksi}
					class="text-xs"
				>
					Muat ulang
				</Button>
			</div>
		</div>
	{/if}

	{#if forecastError && auth.isAuthenticated}
		<Card
			tone="subtle"
			padding="md"
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-amber/40"
		>
			<p role="alert" class="text-xs text-ink-2">{forecastError}</p>
			<Button
				variant="outline"
				size="md"
				shape="pill"
				icon={RefreshCw}
				disabled={workspace.prediksiLoading}
				onclick={retryPrediksi}
			>
				Coba lagi
			</Button>
		</Card>
	{/if}

	{#if isInitialLoading}
		<div use:reveal>
			<Card padding="lg" class="rounded-2xl">
				<Skeleton lines={8} label="Memuat data" />
			</Card>
		</div>
	{:else}
		<!-- 2. Papan Pasang -->
		<div use:reveal>
			<DeepPanel
				as="section"
				aria-label="Ringkasan proyeksi risiko"
				class="flex flex-col gap-5 p-6 sm:p-8"
			>
				<WaveArt variant="strip" marker={{ x: 760, y: 52 }} class="opacity-90" />
				<TideGauge summary={hero} />
			</DeepPanel>
		</div>

		<!-- 3. Grafik ritme & proyeksi (desktop) + strip harian (mobile) -->
		<div use:reveal={{ delay: 0.05 }}>
			<ForecastChart {series} isIllustration={hero.isIllustration} />
			<ForecastDayStrip {series} isIllustration={hero.isIllustration} />
		</div>

		<!-- 4. Arus pendorong & Penahan gelombang -->
		<div class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[55fr_45fr]">
			<div use:reveal={{ delay: 0.08 }} class="flex">
				<DriverCurrentList {drivers} isIllustration={hero.isIllustration} class="w-full" />
			</div>
			<div use:reveal={{ delay: 0.12 }} class="flex">
				<PreventionTimeline
					steps={preventionSteps}
					doneIds={doneStepIds}
					peakDateLabel={peakShortLabel}
					onToggle={handleToggleStep}
					isIllustration={hero.isIllustration}
					class="w-full"
				/>
			</div>
		</div>

		<!-- 5. Quest hari ini -->
		<div use:reveal={{ delay: 0.14 }}>
			<QuestTodayPanel
				{quests}
				paused={questsPaused}
				pendingId={pendingQuestId}
				onComplete={(quest: QuestItem) => void handleCompleteQuest(quest)}
			/>
		</div>

		<footer class="border-t border-border pt-4">
			<p class="text-xs leading-relaxed text-ink-3">{disclaimer}</p>
		</footer>
	{/if}
</div>
