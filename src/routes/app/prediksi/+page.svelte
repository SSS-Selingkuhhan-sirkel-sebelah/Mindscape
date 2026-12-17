<script lang="ts">
	import { onMount } from 'svelte';
	import { Check, Lock, RefreshCw } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import DataProgressChip from '#lib/components/ui/DataProgressChip.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import ForecastChart from '#lib/components/domain/ForecastChart.svelte';
	import ConfidenceBadge from '#lib/components/domain/ConfidenceBadge.svelte';
	import { isApiError } from '#lib/api/client.js';
	import {
		fetchBurnoutForecast,
		fetchDashboardToday,
		type ApiForecastResponse,
		type DashboardTodayResponse
	} from '#lib/api/mindscape.js';
	import { fetchQuestsToday, respondQuest, type QuestItem } from '#lib/api/coach.js';
	import {
		TODAY_SUMMARY,
		formatIndonesianDate,
		formatShortDate,
		getCurrentCalendarDate
	} from '#lib/mock/demo.js';
	import { buildForecastPreview, type ForecastPoint } from '#lib/mock/should.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { demoDataAllowed } from '#lib/utils/session.js';
	import { reveal, revealGroup } from '#lib/utils/reveal.js';
	import type { ConfidenceLevel } from '#lib/types/domain.js';

	type DisplayDriver = {
		id: string;
		label: string;
		badge: string;
		detail: string;
		barPct: number;
		tone: 'amber' | 'ocean' | 'teal';
		border: string;
		bar: string;
	};

	const qaState = $derived(page.url.searchParams.get('state'));
	const isPersonal = $derived(auth.isPersonalAccount);
	const canUseDemo = $derived(demoDataAllowed(auth.sessionMode));

	let loading = $state(true);
	let localForecast = $state<ApiForecastResponse | null>(null);
	let localDashboard = $state<DashboardTodayResponse | null>(null);
	let consentBlockedSignal = $state<string | null>(null);
	let loadError = $state<string | null>(null);

	const forecast = $derived(consentBlockedSignal ? null : (localForecast ?? workspace.forecast));
	const dashboard = $derived(localDashboard ?? workspace.dashboard);

	let questsOverride = $state<QuestItem[] | null>(null);
	let localForecastStepDone = $state<string[]>([]);
	const preventionSteps = $derived.by<
		Array<{ id: string; logId: string | null; title: string; note: string; done: boolean }>
	>(() => {
		const list = questsOverride ?? workspace.quests?.quests ?? [];
		if (list.length > 0) {
			return list.slice(0, 3).map((quest) => ({
				id: quest.logId,
				logId: quest.logId,
				title: quest.title,
				note: quest.reason,
				done: quest.status === 'done'
			}));
		}
		const fromForecast = forecast?.prevention_steps ?? [];
		return fromForecast.slice(0, 3).map((step) => ({
			id: step.id,
			logId: null,
			title: step.title,
			note: step.reason,
			done: localForecastStepDone.includes(step.id)
		}));
	});
	const preventionDoneCount = $derived(preventionSteps.filter((step) => step.done).length);

	async function loadForecastData() {
		if (!auth.isAuthenticated) return;
		loading = true;
		consentBlockedSignal = null;
		loadError = null;
		const [forecastRes, dashRes, questsRes] = await Promise.allSettled([
			fetchBurnoutForecast(),
			fetchDashboardToday(),
			fetchQuestsToday()
		]);

		if (questsRes.status === 'fulfilled') {
			questsOverride = questsRes.value.quests;
			workspace.quests = questsRes.value;
		}

		if (dashRes.status === 'fulfilled') {
			localDashboard = dashRes.value;
			workspace.dashboard = dashRes.value;
		}

		if (forecastRes.status === 'fulfilled') {
			localForecast = forecastRes.value;
			workspace.forecast = forecastRes.value;
		} else {
			const err: unknown = forecastRes.reason;
			if (isApiError(err) && err.status === 403 && err.code === 'CONSENT_REQUIRED') {
				consentBlockedSignal =
					typeof err.details?.signal === 'string' && err.details.signal
						? err.details.signal
						: 'typing_dynamics';
				localForecast = null;
			} else {
				loadError = isApiError(err)
					? err.message
					: 'Gagal memuat prediksi 7 hari dari server. Coba lagi sebentar.';
			}
		}
		loading = false;
	}

	onMount(() => {
		void (async () => {
			await auth.hydrate();
			if (auth.isAuthenticated) {
				await loadForecastData();
			} else {
				loading = false;
			}
		})();
	});

	const anchorDateIso = $derived(forecast?.generated_on || getCurrentCalendarDate());
	const previewForecast = $derived(buildForecastPreview(anchorDateIso));

	const isLiveMode = $derived(
		auth.isAuthenticated && forecast !== null && forecast.status === 'siap'
	);
	const isLiveCollectingForecast = $derived(
		Boolean(
			auth.isAuthenticated &&
			forecast !== null &&
			(forecast.status === 'belum_ada_data' || forecast.status === 'belum_cukup_data')
		)
	);

	const isUnder14Days = $derived(
		qaState === 'learning' ||
			(isPersonal && forecast?.status !== 'siap') ||
			(!auth.isAuthenticated && baselineStatus.activeDays < 7)
	);
	const isPredictionPreview = $derived(
		isPersonal && isUnder14Days && !loadError && !consentBlockedSignal
	);
	const canUseDemoVisuals = $derived(canUseDemo || isPredictionPreview);

	const forecastMethodLabel = $derived.by(() => {
		if (!isLiveMode || !forecast?.method) return null;
		if (forecast.method === 'holt_winters') return 'Holt-Winters 7 hari';
		if (forecast.method === 'linear_regression') return 'Regresi linear';
		return forecast.method;
	});

	const dataDaysCount = $derived.by(() => {
		if (qaState === 'learning') return Math.min(baselineStatus.activeDays, 6);
		if (isLiveMode && forecast) return forecast.data_days;
		if (isPersonal) return forecast?.data_days ?? 0;
		return isUnder14Days ? Math.min(baselineStatus.activeDays, 6) : TODAY_SUMMARY.activeDays;
	});

	const daysNeededCount = $derived.by(() => {
		if (qaState === 'learning') return Math.max(1, 7 - dataDaysCount);
		if (forecast) return Math.max(0, forecast.days_needed ?? 7 - dataDaysCount);
		if (isPersonal) return Math.max(0, 7 - dataDaysCount);
		return Math.max(0, 7 - dataDaysCount);
	});

	const targetDaysCount = $derived(Math.max(7, dataDaysCount + daysNeededCount));

	const confidenceLevel = $derived.by<ConfidenceLevel>(() => {
		if (isUnder14Days) return 'rendah';
		if (isLiveMode && forecast) {
			if (forecast.data_days >= 21) return 'tinggi';
			if (forecast.data_days >= 14) return 'sedang';
			return 'rendah';
		}
		return isPersonal ? 'rendah' : TODAY_SUMMARY.confidence;
	});

	function normalizeRiskPercent(value: number): number {
		return Math.max(0, Math.min(100, Math.round(value <= 1 ? value * 100 : value)));
	}

	const peakRiskPct = $derived.by(() => {
		if (isLiveMode && forecast?.summary) {
			return normalizeRiskPercent(forecast.summary.peak_risk ?? forecast.summary.average_risk ?? 0);
		}
		return canUseDemo ? previewForecast.riskPct : 0;
	});

	const avgRiskPct = $derived.by(() => {
		if (isLiveMode && forecast?.summary) {
			return normalizeRiskPercent(forecast.summary.average_risk ?? 0);
		}
		return canUseDemo ? previewForecast.riskPct : 0;
	});

	const peakDateLabel = $derived.by(() => {
		if (isLiveMode && forecast?.summary?.peak_date) {
			return formatShortDate(forecast.summary.peak_date);
		}
		return canUseDemo ? previewForecast.peakDayLabel : '—';
	});

	const peakDateLongLabel = $derived.by(() => {
		if (isLiveMode && forecast?.summary?.peak_date) {
			return formatIndonesianDate(forecast.summary.peak_date);
		}
		return canUseDemo ? previewForecast.peakDayLabel : '—';
	});

	const directionLabel = $derived.by(() => {
		if (!isLiveMode || !forecast?.summary?.direction) {
			return isPersonal
				? `Progres ${dataDaysCount}/${targetDaysCount} hari`
				: 'Tren naik 5 hari (Drift)';
		}
		const dir = forecast.summary.direction.toLowerCase();
		if (dir.includes('naik') || dir.includes('up') || dir.includes('meningkat'))
			return 'Tren meningkat';
		if (dir.includes('turun') || dir.includes('down') || dir.includes('menurun'))
			return 'Tren menurun';
		return 'Tren stabil';
	});

	const riskTone = $derived<'amber' | 'teal'>(
		isPersonal && !isLiveMode ? 'teal' : peakRiskPct >= 60 ? 'amber' : 'teal'
	);

	const riskStatusLabel = $derived.by(() => {
		if (isLiveMode && forecast?.summary?.risk_level) {
			const lvl = forecast.summary.risk_level;
			return `Risiko ${lvl} · ${peakRiskPct}%`;
		}
		return isPersonal ? 'Mengumpulkan data' : `Risiko meningkat · ${peakRiskPct}%`;
	});

	const chartPoints = $derived.by<ForecastPoint[]>(() => {
		if (!isLiveMode || !forecast || forecast.status !== 'siap') {
			return canUseDemoVisuals ? previewForecast.points : [];
		}

		const forecastPoints: ForecastPoint[] = (forecast.forecast ?? []).map((f) => ({
			date: f.target_date,
			label: formatShortDate(f.target_date),
			kind: 'forecast',
			value: Math.max(0, Math.min(100, Math.round(f.burnout_risk * 100))),
			lower: Math.max(0, Math.min(100, Math.round(f.risk_lower * 100))),
			upper: Math.max(0, Math.min(100, Math.round(f.risk_upper * 100)))
		}));

		const firstForecastDate = forecastPoints[0]?.date;
		const rawTrend = (dashboard?.trend ?? [])
			.filter(
				(p): p is typeof p & { stress_score: number } =>
					typeof p.stress_score === 'number' &&
					Number.isFinite(p.stress_score) &&
					(!firstForecastDate || p.date < firstForecastDate)
			)
			.slice(-7);

		const actualPoints: ForecastPoint[] = rawTrend.map((p) => ({
			date: p.date,
			label: formatShortDate(p.date),
			kind: 'actual',
			value: Math.max(0, Math.min(100, Math.round(p.stress_score)))
		}));

		// Pastikan selalu ada minimal 1 titik aktual sebelum titik prediksi agar ForecastChart menggambar garis & pita kepercayaan.
		if (actualPoints.length === 0 && forecastPoints.length > 0) {
			const anchorDate =
				dashboard?.summary?.summary_date ??
				forecast.generated_on ??
				new Date().toISOString().slice(0, 10);
			const safeAnchorDate =
				firstForecastDate && anchorDate >= firstForecastDate
					? `${anchorDate}-hari-ini`
					: anchorDate;
			const anchorValue =
				dashboard?.summary?.stress_score != null
					? Math.round(dashboard.summary.stress_score)
					: avgRiskPct;
			actualPoints.push({
				date: safeAnchorDate,
				label: 'Hari ini',
				kind: 'actual',
				value: Math.max(0, Math.min(100, anchorValue))
			});
		}

		return [...actualPoints, ...forecastPoints];
	});

	function parseWeight(weight: string): number {
		const n = Number.parseInt(weight, 10);
		return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
	}

	function driverAccent(idx: number): {
		border: string;
		bar: string;
		tone: 'amber' | 'ocean' | 'teal';
	} {
		if (idx === 0) return { border: 'border-l-amber', bar: 'bg-amber', tone: 'amber' };
		if (idx === 1) return { border: 'border-l-ocean', bar: 'bg-ocean', tone: 'ocean' };
		return { border: 'border-l-teal', bar: 'bg-teal', tone: 'teal' };
	}

	function formatSignedDelta(delta: number): string {
		const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
		return `${sign}${formatNumber(Math.abs(delta), 2)}`;
	}

	const displayDrivers = $derived.by<DisplayDriver[]>(() => {
		if (forecast && forecast.drivers?.length > 0) {
			const drivers = forecast.drivers;
			const maxDelta = Math.max(
				0.01,
				...drivers.map((d) =>
					typeof d.delta === 'number' && Number.isFinite(d.delta) ? Math.abs(d.delta) : 0
				)
			);
			return drivers.map((d, idx) => {
				const style =
					d.direction === 'naik'
						? { border: 'border-l-amber', bar: 'bg-amber', tone: 'amber' as const }
						: d.direction === 'turun'
							? { border: 'border-l-teal', bar: 'bg-teal', tone: 'teal' as const }
							: driverAccent(idx);
				const dirWord =
					d.direction === 'naik' ? 'Naik' : d.direction === 'turun' ? 'Turun' : 'Stabil';
				const hasDelta = typeof d.delta === 'number' && Number.isFinite(d.delta);
				const deltaVal = hasDelta ? (d.delta as number) : 0;
				const rawPct =
					hasDelta && Math.abs(deltaVal) > 0
						? Math.round((Math.abs(deltaVal) / maxDelta) * 100)
						: Math.min(100, Math.max(20, Math.round(Math.abs(d.value))));
				return {
					id: d.factor || `drv-${idx}`,
					label: d.label,
					badge: hasDelta ? `${dirWord} · ${formatSignedDelta(deltaVal)}` : dirWord,
					detail: hasDelta
						? `Nilai terkini ${formatNumber(d.value, 2)} · Perubahan ${formatSignedDelta(deltaVal)} (${dirWord.toLowerCase()})`
						: `Nilai terkini ${formatNumber(d.value, 2)} (${dirWord.toLowerCase()})`,
					barPct: Math.max(12, Math.min(100, rawPct)),
					...style
				};
			});
		}

		if (!canUseDemo) return [];

		return previewForecast.drivers.map((item, idx) => ({
			id: item.id,
			label: item.label,
			badge: `Kontribusi ${item.weight}`,
			detail: item.detail,
			barPct: parseWeight(item.weight),
			...driverAccent(idx)
		}));
	});

	async function completePreventive(step: {
		id: string;
		logId: string | null;
		title: string;
		done: boolean;
	}) {
		if (step.done) return;
		if (!step.logId) {
			localForecastStepDone = [...localForecastStepDone, step.id];
			toast.push(`Dicatat: ${step.title}`, 'teal');
			return;
		}
		try {
			await respondQuest(step.logId, 'selesai');
			const nextQuests = (questsOverride ?? workspace.quests?.quests ?? []).map((quest) =>
				quest.logId === step.logId ? { ...quest, status: 'done' as const } : quest
			);
			questsOverride = nextQuests;
			if (workspace.quests) {
				workspace.quests = { ...workspace.quests, quests: nextQuests };
			}
			toast.push(`Selesai: ${step.title}`, 'teal');
		} catch (err) {
			toast.push(
				isApiError(err) ? err.message : 'Gagal menandai langkah sebagai selesai.',
				'amber'
			);
		}
	}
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

	<!-- 1. Editorial Header (Stitch parity) -->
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
		<div class="flex flex-wrap items-center gap-2">
			{#if !loading && (isPredictionPreview || isLiveCollectingForecast)}
				<DataProgressChip
					current={dataDaysCount}
					target={targetDaysCount}
					ctaHref={resolve('/app/checkin')}
				/>
			{/if}
			<ConfidenceBadge level={confidenceLevel} days={dataDaysCount} />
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
					Izin <strong class="font-semibold">{consentBlockedSignal}</strong> sedang nonaktif. Tampilan
					di bawah menampilkan pratinjau proyeksi sampai izin diaktifkan di Pusat Privasi.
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
					onclick={loadForecastData}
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
			<Button variant="outline" size="md" shape="pill" icon={RefreshCw} onclick={loadForecastData}>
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
		<!-- 2. Top Atmospheric DeepPanel Summary Banner (CountUp + WaveArt) -->
		<div use:reveal>
			<DeepPanel
				as="section"
				aria-label="Ringkasan proyeksi risiko"
				class="flex flex-col gap-5 p-6 sm:p-8"
			>
				<WaveArt variant="strip" marker={{ x: 760, y: 52 }} class="opacity-90" />

				<div class="relative z-10 flex flex-wrap items-center gap-2.5">
					<Eyebrow onDeep tone={riskTone}>{riskStatusLabel}</Eyebrow>
					<span
						class="font-metric inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs text-on-deep-2"
					>
						{directionLabel}
					</span>
					{#if forecastMethodLabel}
						<span
							class="font-metric inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-on-deep-2"
						>
							{forecastMethodLabel}
						</span>
					{/if}
				</div>

				<div class="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.65fr_1fr]">
					{#if isLiveMode}
						<h2
							class="font-display text-[22px] leading-[1.34] font-medium text-on-deep sm:text-[26px]"
						>
							Puncak risiko burnout diproyeksikan terjadi pada
							<AccentText tone={riskTone === 'amber' ? 'amber' : 'ocean'}>
								{peakDateLongLabel}
							</AccentText>
							dengan proyeksi puncak {peakRiskPct}% (rata-rata 7 hari {avgRiskPct}%).
						</h2>
					{:else if isPersonal}
						<div class="space-y-2">
							<h2
								class="font-display text-[22px] leading-[1.34] font-medium text-on-deep sm:text-[26px]"
							>
								{forecast?.feedback?.title ?? 'Proyeksi 7 hari sedang mempelajari pola pribadimu.'}
							</h2>
							<p class="text-sm leading-relaxed text-on-deep-2">
								{forecast?.feedback?.message ??
									`Isi check-in harian atau aktifkan Focus Room minimal ${targetDaysCount} hari agar proyeksi 7 hari ke depan terbentuk dari datamu sendiri.`}
							</p>
						</div>
					{:else}
						<h2
							class="font-display text-[22px] leading-[1.34] font-medium text-on-deep sm:text-[26px]"
						>
							Jika pola tidur &lt; 6 jam berlanjut, beban stres diprediksi melewati
							<AccentText tone="amber">ambang waspada</AccentText>
							pada {previewForecast.peakDayLabel} (skor {previewForecast.peakScore}).
						</h2>
					{/if}

					<div
						class="flex flex-col items-start gap-3 lg:items-end lg:border-l lg:border-white/15 lg:pl-6"
					>
						{#if isPersonal && !isLiveMode}
							<div class="flex items-baseline gap-2.5">
								<span
									class="font-display text-[44px] leading-none font-medium text-on-deep sm:text-[52px]"
								>
									{dataDaysCount}<span class="text-[24px] text-on-deep-2">/{targetDaysCount}</span>
								</span>
								<span class="font-metric text-xs text-on-deep-2"> hari menuju proyeksi </span>
							</div>

							<div
								class="font-metric flex flex-wrap items-center gap-2 text-xs leading-none text-on-deep-2 lg:justify-end"
							>
								{#if forecast?.feedback?.highlights?.length}
									{#each forecast.feedback.highlights.slice(0, 2) as hl (hl)}
										<span
											class="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1"
										>
											{hl}
										</span>
									{/each}
								{:else}
									<span
										class="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1"
									>
										Butuh +{daysNeededCount} hari lagi
									</span>
								{/if}
								<span
									class="whitespace-nowrap rounded-full border border-teal/40 bg-teal/20 px-2.5 py-1 text-[#99F6E4]"
								>
									Horizon 7 hari ke depan
								</span>
							</div>
						{:else}
							<div class="flex items-baseline gap-2.5">
								<span
									class="font-display text-[48px] leading-none font-medium text-on-deep sm:text-[56px]"
								>
									<CountUp value={peakRiskPct} />%
								</span>
								<span class="font-metric text-xs text-on-deep-2">
									{isLiveMode ? 'Puncak risiko 7 hari' : 'Risiko burnout 7 hari'}
								</span>
							</div>

							<div
								class="font-metric flex flex-wrap items-center gap-2 text-xs leading-none text-on-deep-2 lg:flex-nowrap lg:justify-end"
							>
								{#if isLiveMode}
									<span
										class="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1"
									>
										Puncak {peakDateLabel}
									</span>
									<span
										class="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1"
									>
										Rata-rata {avgRiskPct}%
									</span>
									<span
										class="whitespace-nowrap rounded-full border border-[#FBBF24]/40 bg-[#F59E0B]/20 px-2.5 py-1 text-[#FDE68A]"
									>
										Ambang {previewForecast.personalThreshold}
									</span>
								{:else}
									<span
										class="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1"
									>
										Tidur −1,5j
									</span>
									<span
										class="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1"
									>
										Pindah tab +140%
									</span>
									<span
										class="whitespace-nowrap rounded-full border border-[#FBBF24]/40 bg-[#F59E0B]/20 px-2.5 py-1 text-[#FDE68A]"
									>
										Ambang {previewForecast.personalThreshold}
									</span>
								{/if}
							</div>
						{/if}
					</div>
				</div>
			</DeepPanel>
		</div>

		<!-- 3. Grafik Proyeksi 7 Hari -->
		<div use:reveal={{ delay: 0.05 }}>
			<ForecastChart
				points={chartPoints}
				threshold={previewForecast.personalThreshold}
				anchorDate={anchorDateIso}
				previewNotice={isPredictionPreview
					? 'Ilustrasi contoh (hari ini + 7 hari ke depan) · Proyeksi pribadimu aktif setelah 7 hari data terkumpul.'
					: null}
			/>
		</div>

		<!-- 4. Lower 2-Column Tactile Cards (55% Faktor Pendorong & Pola / 45% Langkah Pencegahan Ringan) -->
		<div class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[55fr_45fr]">
			<!-- Left (55%): Faktor pendorong utama dengan progress bar visual -->
			<div use:reveal={{ delay: 0.08 }} class="flex">
				<Card padding="lg" class="flex w-full flex-col gap-5 rounded-2xl">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="space-y-0.5">
							<h2 class="font-display text-headline-md font-medium text-heading">
								Faktor pendorong utama
							</h2>
							<p class="text-xs text-ink-2">
								Kontribusi relatif tiap sinyal terhadap proyeksi 7 hari ke depan.
							</p>
						</div>
						<span
							class="font-metric rounded-full border border-border bg-canvas px-3 py-1 text-[11px] text-ink-2"
						>
							Asosiasi data pribadi · Bukan sebab-akibat medis
						</span>
					</div>

					{#if displayDrivers.length > 0}
						<ul use:revealGroup={{ gap: 0.08 }} class="flex flex-col gap-3">
							{#each displayDrivers as item (item.id)}
								<li
									data-item
									class="flex flex-col gap-2.5 rounded-xl border border-border border-l-2 bg-canvas p-4 {item.border}"
								>
									<div class="flex flex-wrap items-center justify-between gap-2">
										<p class="text-sm font-semibold text-heading">{item.label}</p>
										<Pill tone={item.tone} metric>{item.badge}</Pill>
									</div>
									<p class="text-xs leading-relaxed text-ink-2">{item.detail}</p>
									<div
										class="h-2 w-full overflow-hidden rounded-full bg-border"
										role="progressbar"
										aria-valuenow={item.barPct}
										aria-valuemin={0}
										aria-valuemax={100}
										aria-label="{item.label}: {item.badge}"
									>
										<div
											class="h-full rounded-full transition-all duration-700 ease-[var(--ease-drawer)] {item.bar}"
											style="width: {item.barPct}%"
										></div>
									</div>
								</li>
							{/each}
						</ul>
					{:else}
						<p
							class="rounded-xl border border-border bg-canvas p-4 text-xs leading-relaxed text-ink-2"
						>
							Belum ada faktor pendorong dominan yang tercatat pada horizon 7 hari ini.
						</p>
					{/if}
				</Card>
			</div>

			<!-- Right (45%): Langkah pencegahan ringan (Stitch 1:1) -->
			<div use:reveal={{ delay: 0.12 }} class="flex">
				<Card padding="lg" class="flex w-full flex-col justify-between gap-5 rounded-2xl">
					<div class="flex flex-col gap-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<h2 class="font-display text-headline-md font-medium text-heading">
								Langkah pencegahan ringan
							</h2>
							{#if preventionSteps.length > 0}
								<Pill tone={preventionDoneCount > 0 ? 'teal' : 'neutral'} metric>
									{preventionDoneCount}/{preventionSteps.length}
								</Pill>
							{/if}
						</div>

						<ul class="flex flex-col gap-3">
							{#each preventionSteps as step (step.id)}
								{@const done = step.done}
								<li
									class="rounded-xl border transition-colors duration-[var(--dur-state)] {done
										? 'border-teal/40 bg-teal-subtle/70'
										: 'border-border bg-canvas hover:border-border-strong'}"
								>
									<button
										type="button"
										role="checkbox"
										aria-checked={done}
										onclick={() => void completePreventive(step)}
										class="flex w-full items-start gap-3 p-4 text-left"
									>
										<span
											class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-[var(--dur-state)] {done
												? 'border-teal bg-teal text-white'
												: 'border-border-strong bg-surface'}"
											aria-hidden="true"
										>
											{#if done}<Check class="size-3 stroke-[2.5]" />{/if}
										</span>
										<span class="flex flex-col gap-0.5">
											<span
												class="text-sm font-semibold {done
													? 'text-ink-3 line-through'
													: 'text-heading'}"
											>
												{step.title}
											</span>
											<span class="text-xs leading-relaxed text-ink-2">{step.note}</span>
										</span>
									</button>
								</li>
							{/each}
						</ul>
						{#if preventionSteps.length === 0}
							<p
								class="rounded-xl border border-dashed border-border-strong bg-canvas px-4 py-5 text-center text-xs leading-relaxed text-ink-2"
							>
								Belum ada langkah pencegahan personal. Langkah akan muncul setelah data ritme dan
								check-in cukup.
							</p>
						{/if}
					</div>

					<footer class="border-t border-border pt-4">
						<p class="text-xs leading-relaxed text-ink-3">
							{forecast?.disclaimer ??
								'Prediksi berbasis pola historis pribadimu, bukan validasi atau diagnosis klinis.'}
						</p>
					</footer>
				</Card>
			</div>
		</div>
	{/if}
</div>
