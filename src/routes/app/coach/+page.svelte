<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Info,
		ArrowRight,
		ShieldCheck,
		ShieldAlert,
		RefreshCw,
		Lock,
		Sparkles,
		CalendarRange,
		CircleAlert
	} from '@lucide/svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Card from '#lib/components/ui/Card.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import SuggestionSteps from '#lib/components/domain/SuggestionSteps.svelte';
	import ChatThread from '#lib/components/domain/ChatThread.svelte';
	import { isApiError } from '#lib/api/client.js';
	import {
		acknowledgeSafetyEvent,
		fetchCoachInsight,
		fetchConsents,
		fetchForecast,
		fetchInsightsToday,
		fetchMe,
		fetchQuestsToday,
		fetchSafetyStatus,
		fetchWeeklyReflection,
		respondQuest,
		sendCoachChat,
		startDemoSession,
		updateConsents,
		type CoachChatData,
		type CoachInsightData,
		type ConsentsData,
		type ForecastData,
		type InsightsTodayData,
		type QuestAction,
		type QuestsTodayData,
		type SafetyStatusData,
		type UserProfile,
		type WeeklyReflectionData
	} from '#lib/api/coach.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal } from '#lib/utils/reveal.js';
	import { formatNumber, formatSigma } from '#lib/utils/format.js';

	const qaState = $derived(page.url.searchParams.get('state'));
	const qaLoading = $derived(qaState === 'loading');
	const qaFallback = $derived(qaState === 'fallback');
	const qaRateLimit = $derived(qaState === 'ratelimit');

	let loading = $state(true);
	let refreshing = $state(false);
	let startingDemo = $state(false);
	let updatingConsent = $state(false);
	let acknowledgingSafety = $state(false);
	let busyQuestLogId = $state<string | null>(null);

	let authRequired = $state(false);
	let networkError = $state<string | null>(null);
	let missingConsentSignal = $state<string | null>(null);

	let user = $state<UserProfile | null>(null);
	let consents = $state<ConsentsData | null>(null);
	let safetyStatus = $state<SafetyStatusData | null>(null);
	let coachInsight = $state<CoachInsightData | null>(null);
	let insightsToday = $state<InsightsTodayData | null>(null);
	let forecast = $state<ForecastData | null>(null);
	let questsData = $state<QuestsTodayData | null>(null);
	let weeklyReflection = $state<WeeklyReflectionData | null>(null);

	let dataFormat = $state<'ringkas' | 'json'>('ringkas');
	let chatPrefill = $state('');

	function readSummaryNumber(
		summary: Record<string, unknown> | undefined,
		keys: string[]
	): number | null {
		if (!summary) return null;
		for (const key of keys) {
			const val = summary[key];
			if (typeof val === 'number' && Number.isFinite(val)) return val;
			if (typeof val === 'string' && val.trim() !== '') {
				const parsed = Number(val);
				if (Number.isFinite(parsed)) return parsed;
			}
		}
		return null;
	}

	const isLoading = $derived(qaLoading || loading);
	const isFallback = $derived(qaFallback || Boolean(coachInsight?.fallbackUsed));
	const safetyActive = $derived(Boolean(safetyStatus?.active));
	const questsPausedBySafety = $derived(
		Boolean(safetyStatus?.pausedQuests || safetyStatus?.active || questsData?.pausedBySafety)
	);

	const coachConsentBlocked = $derived.by(() => {
		if (missingConsentSignal === 'coach_llm' || missingConsentSignal === 'typing_dynamics') {
			return true;
		}
		if (!consents) return false;
		return consents.map.coach_llm === false || consents.map.typing_dynamics === false;
	});

	const jsonPreview = $derived.by(() => {
		const summary = coachInsight?.inputSummary;
		if (summary && Object.keys(summary).length > 0) {
			return JSON.stringify(summary, null, 2);
		}
		return JSON.stringify(
			{
				info: coachConsentBlocked
					? 'Aktifkan izin coach_llm & typing_dynamics untuk melihat input_summary.'
					: 'Ringkasan input_summary belum tersedia dari server.'
			},
			null,
			2
		);
	});

	const contextTiles = $derived.by(() => {
		const summary = coachInsight?.inputSummary;

		const stressScore =
			insightsToday?.stressScore ?? readSummaryNumber(summary, ['stress_score', 'stress']);
		const stressSigma =
			insightsToday?.stressSigma ??
			readSummaryNumber(summary, ['stress_sigma', 'sigma', 'stress_z']);
		const stressBaseline =
			insightsToday?.stressBaseline ??
			readSummaryNumber(summary, ['baseline_stress', 'stress_baseline']);

		const focusScore =
			insightsToday?.focusScore ?? readSummaryNumber(summary, ['focus_score', 'focus']);

		const sleepHours =
			insightsToday?.sleepHours ?? readSummaryNumber(summary, ['sleep_hours', 'sleep']);
		const sleepBaseline =
			insightsToday?.sleepBaseline ??
			readSummaryNumber(summary, ['baseline_sleep', 'sleep_baseline']);

		const rawSummaryRisk = readSummaryNumber(summary, ['forecast_risk', 'burnout_risk']);
		const summaryRiskPct =
			rawSummaryRisk !== null
				? rawSummaryRisk <= 1
					? Math.round(rawSummaryRisk * 100)
					: Math.round(rawSummaryRisk)
				: null;
		const riskPct = forecast?.riskPct ?? summaryRiskPct;
		const riskSub =
			forecast?.status === 'belum_cukup_data'
				? forecast.daysNeeded
					? `butuh +${forecast.daysNeeded} hari`
					: 'butuh ≥7 hari'
				: forecast?.status === 'belum_ada_data'
					? 'belum ada data'
					: (forecast?.riskLabel ?? (riskPct !== null ? 'proyeksi 7 hari' : '—'));

		return [
			{
				label: 'Stres',
				value: stressScore !== null ? formatNumber(stressScore, 0) : '—',
				sub:
					stressSigma !== null
						? formatSigma(stressSigma)
						: stressBaseline !== null
							? `normal ${formatNumber(stressBaseline, 0)}`
							: '/ 100',
				tone: stressScore !== null && stressScore >= 65 ? 'text-amber-ink' : 'text-heading'
			},
			{
				label: 'Fokus',
				value: focusScore !== null ? formatNumber(focusScore, 0) : '—',
				sub: '/ 100',
				tone: 'text-ocean'
			},
			{
				label: 'Tidur',
				value: sleepHours !== null ? `${formatNumber(sleepHours, 1)} jam` : '—',
				sub: sleepBaseline !== null ? `normal ${formatNumber(sleepBaseline, 1)}` : 'check-in',
				tone: 'text-heading'
			},
			{
				label: 'Risiko 7 hari',
				value: riskPct !== null ? `${riskPct}%` : '—',
				sub: riskSub,
				tone: riskPct !== null && riskPct >= 60 ? 'text-amber-ink' : 'text-heading'
			}
		];
	});

	const explainerItems = $derived.by(() => {
		const items: string[] = [];
		if (coachInsight?.alasan.length) {
			items.push(...coachInsight.alasan);
		}
		if (insightsToday?.explainerPoints.length) {
			for (const point of insightsToday.explainerPoints) {
				if (!items.includes(point)) items.push(point);
			}
		}
		if (items.length === 0 && insightsToday) {
			const parts: string[] = [];
			if (insightsToday.stressBaseline !== null) {
				parts.push(`Baseline stres: ${formatNumber(insightsToday.stressBaseline, 0)}`);
			}
			if (insightsToday.stressScore !== null) {
				const sigmaText =
					insightsToday.stressSigma !== null ? ` (${formatSigma(insightsToday.stressSigma)})` : '';
				parts.push(`Saat ini: ${formatNumber(insightsToday.stressScore, 0)}${sigmaText}`);
			}
			if (insightsToday.topFactors.length > 0) {
				parts.push(`Faktor utama: ${insightsToday.topFactors.join(', ')}`);
			}
			if (parts.length > 0) items.push(parts.join(' · '));
		}
		return items;
	});

	const effectiveDataDays = $derived(coachInsight?.dataDays ?? insightsToday?.activeDays ?? null);
	const effectiveBaselineReady = $derived.by(() => {
		if (coachInsight?.baselineReady !== null && coachInsight?.baselineReady !== undefined) {
			return coachInsight.baselineReady;
		}
		if (
			insightsToday?.status === 'belajar_baseline' ||
			insightsToday?.status === 'belum_ada_data'
		) {
			return false;
		}
		if (effectiveDataDays !== null && effectiveDataDays < 7) {
			return false;
		}
		return insightsToday ? true : null;
	});
	const isLearningBaseline = $derived(
		effectiveBaselineReady === false || (effectiveDataDays !== null && effectiveDataDays < 7)
	);

	const contextFooterNote = $derived.by(() => {
		if (insightsToday?.status === 'belum_ada_data') {
			return 'Belum ada data harian — mulai check-in atau Focus Room agar konteks Coach terbentuk.';
		}
		if (isLearningBaseline) {
			const days = effectiveDataDays !== null ? ` (${effectiveDataDays}/7 hari terkumpul)` : '';
			return `Hanya angka di atas yang dibaca AI (tanpa memori habit permanen) · Masih belajar baseline personal${days}.`;
		}
		if (!insightsToday) {
			return 'Hanya ringkasan angka terstruktur yang dibaca AI — tanpa nama, email, catatan pribadi, maupun memori habit permanen.';
		}
		const conf = insightsToday.confidence
			? `Keyakinan ${insightsToday.confidence}`
			: 'Baseline aktif';
		const days = effectiveDataDays !== null ? ` (${effectiveDataDays} hari)` : '';
		return `Hanya angka di atas yang dibaca AI (tanpa memori permanen) · ${conf}${days}.`;
	});

	const reflectionPrompts = $derived(weeklyReflection?.reflections ?? []);

	function formatDelta(val: number | null, suffix = ''): string {
		if (val === null) return '';
		const sign = val > 0 ? '+' : val < 0 ? '−' : '';
		return `${sign}${formatNumber(Math.abs(val), 1)}${suffix}`;
	}

	async function loadWorkspace(signal?: AbortSignal, silent = false) {
		if (!silent) loading = true;
		else refreshing = true;

		networkError = null;
		authRequired = false;
		missingConsentSignal = null;

		try {
			const profile = await fetchMe(signal);
			user = profile;
		} catch (err) {
			if (isApiError(err)) {
				if (err.code === 'ABORTED') return;
				if (err.status === 401) {
					authRequired = true;
					loading = false;
					refreshing = false;
					return;
				}
				networkError = err.message;
			} else {
				networkError = 'Gagal memuat sesi pengguna dari server Mindscape.';
			}
			loading = false;
			refreshing = false;
			return;
		}

		const [safetyRes, consentsRes, coachRes, insightsRes, forecastRes, questsRes, weeklyRes] =
			await Promise.allSettled([
				fetchSafetyStatus(signal),
				fetchConsents(signal),
				fetchCoachInsight(signal),
				fetchInsightsToday(signal),
				fetchForecast(signal),
				fetchQuestsToday(signal),
				fetchWeeklyReflection(signal)
			]);

		if (signal?.aborted) return;

		if (safetyRes.status === 'fulfilled') {
			safetyStatus = safetyRes.value;
		}
		if (consentsRes.status === 'fulfilled') {
			consents = consentsRes.value;
		}
		if (coachRes.status === 'fulfilled') {
			coachInsight = coachRes.value;
			if (
				coachRes.value.safety &&
				(coachRes.value.safety.active || coachRes.value.safety.eventId)
			) {
				safetyStatus = coachRes.value.safety;
			}
		} else if (isApiError(coachRes.reason)) {
			if (coachRes.reason.status === 403 && coachRes.reason.code === 'CONSENT_REQUIRED') {
				missingConsentSignal = coachRes.reason.details?.signal ?? 'coach_llm';
				coachInsight = null;
			} else if (coachRes.reason.status === 0) {
				networkError = coachRes.reason.message;
			}
		}

		if (insightsRes.status === 'fulfilled') {
			insightsToday = insightsRes.value;
		}
		if (forecastRes.status === 'fulfilled') {
			forecast = forecastRes.value;
		}
		if (questsRes.status === 'fulfilled') {
			questsData = questsRes.value;
		}
		if (weeklyRes.status === 'fulfilled') {
			weeklyReflection = weeklyRes.value;
		}

		loading = false;
		refreshing = false;
	}

	async function handleStartDemo() {
		startingDemo = true;
		try {
			await startDemoSession();
			toast.push('Sesi demo 30 hari aktif. Memuat data Coach…', 'teal');
			await loadWorkspace();
		} catch (err) {
			toast.push(
				isApiError(err) ? err.message : 'Gagal memulai sesi demo. Pastikan backend berjalan.',
				'amber'
			);
		} finally {
			startingDemo = false;
		}
	}

	async function handleEnableCoachConsents() {
		updatingConsent = true;
		try {
			consents = await updateConsents({
				typing_dynamics: true,
				coach_llm: true
			});
			missingConsentSignal = null;
			toast.push('Izin Coach AI diaktifkan.', 'teal');
			await loadWorkspace(undefined, true);
		} catch (err) {
			toast.push(isApiError(err) ? err.message : 'Gagal memperbarui izin privasi.', 'amber');
		} finally {
			updatingConsent = false;
		}
	}

	async function handleSendMessage(
		message: string,
		threadId: string | null
	): Promise<CoachChatData> {
		return sendCoachChat(message, threadId);
	}

	function handleSafetyTriggered(nextSafety: SafetyStatusData) {
		safetyStatus = nextSafety;
		if (questsData) {
			questsData = { ...questsData, pausedBySafety: true };
		}
		toast.push('Mode bantuan aktif. Recharge Quest dijeda sementara.', 'teal');
	}

	async function handleAcknowledgeSafety() {
		const eventId = safetyStatus?.eventId;
		if (!eventId) return;
		acknowledgingSafety = true;
		try {
			const updated = await acknowledgeSafetyEvent(eventId);
			safetyStatus = updated;
			toast.push('Jeda bantuan ditutup. Langkah harian diaktifkan kembali.', 'teal');
			// Muat ulang quest setelah safety event ditutup sesuai collection.
			const refreshedQuests = await fetchQuestsToday();
			questsData = refreshedQuests;
		} catch (err) {
			toast.push(isApiError(err) ? err.message : 'Gagal menutup status bantuan.', 'amber');
		} finally {
			acknowledgingSafety = false;
		}
	}

	async function handleRespondQuest(logId: string, action: QuestAction) {
		busyQuestLogId = logId;
		try {
			const result = await respondQuest(logId, action);
			if (questsData) {
				questsData = {
					...questsData,
					quests: questsData.quests.map((q) =>
						q.logId === logId ? { ...q, status: result.status } : q
					)
				};
			}
			const toastCopy: Record<QuestAction, string> = {
				mulai: 'Langkah dimulai.',
				selesai: 'Langkah ditandai selesai.',
				nanti: 'Langkah ditunda untuk nanti.',
				lewati: 'Langkah dilewati.'
			};
			toast.push(toastCopy[action], action === 'selesai' ? 'teal' : 'neutral');
		} catch (err) {
			if (isApiError(err)) {
				if (err.code === 'SAFETY_ACTIVE') {
					toast.push('Quest sedang dijeda karena mode bantuan aktif.', 'amber');
					const [s, q] = await Promise.allSettled([fetchSafetyStatus(), fetchQuestsToday()]);
					if (s.status === 'fulfilled') safetyStatus = s.value;
					if (q.status === 'fulfilled') questsData = q.value;
					return;
				}
				if (err.code === 'QUEST_COMPLETED') {
					if (questsData) {
						questsData = {
							...questsData,
							quests: questsData.quests.map((q) =>
								q.logId === logId ? { ...q, status: 'done' } : q
							)
						};
					}
					toast.push('Langkah ini sudah selesai.', 'neutral');
					return;
				}
				toast.push(err.message, 'amber');
			} else {
				toast.push('Gagal memperbarui status langkah.', 'amber');
			}
		} finally {
			busyQuestLogId = null;
		}
	}

	onMount(() => {
		const controller = new AbortController();
		void loadWorkspace(controller.signal);
		return () => controller.abort();
	});
</script>

<svelte:head>
	<title>Coach AI · Mindscape</title>
</svelte:head>

<div class="space-y-5">
	<!-- 1. Header ringkas -->
	<header class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap items-center gap-2.5">
			<h1
				class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[32px] sm:leading-[38px]"
			>
				Coach AI &amp; <AccentText>Refleksi</AccentText>
			</h1>
			{#if user?.isDemo}
				<Pill tone="neutral">Mode Demo</Pill>
			{/if}
		</div>

		{#if !authRequired}
			<div class="flex items-center gap-2 print:hidden">
				<Button
					variant="outline"
					shape="pill"
					icon={RefreshCw}
					loading={refreshing}
					onclick={() => void loadWorkspace(undefined, true)}
				>
					Muat ulang
				</Button>
			</div>
		{/if}
	</header>

	{#if isLoading}
		<div class="grid gap-6 lg:grid-cols-12">
			<Card class="rounded-2xl lg:col-span-7">
				<Skeleton lines={8} label="Memuat percakapan Coach" />
			</Card>
			<div class="space-y-5 lg:col-span-5">
				<Card class="rounded-2xl"><Skeleton lines={4} label="Memuat konteks Coach" /></Card>
				<Card class="rounded-2xl"><Skeleton lines={5} label="Memuat langkah hari ini" /></Card>
			</div>
		</div>
	{:else if authRequired}
		<Card padding="lg" class="mx-auto max-w-xl space-y-4 rounded-2xl text-center">
			<div
				class="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-subtle text-ocean"
			>
				<Sparkles class="size-6" aria-hidden="true" />
			</div>
			<div class="space-y-1.5">
				<h2 class="font-display text-headline-md font-medium text-heading">
					Sesi Mindscape belum aktif
				</h2>
				<p class="text-sm leading-relaxed text-ink-2">
					Untuk memuat insight Coach AI, konteks harian, Recharge Quest, dan refleksi mingguan dari
					server, mulai sesi demo 30 hari atau masuk dengan akunmu.
				</p>
			</div>
			<div class="flex flex-wrap items-center justify-center gap-3 pt-1">
				<Button variant="deep" shape="pill" loading={startingDemo} onclick={handleStartDemo}>
					Mulai Sesi Demo (30 Hari)
				</Button>
				<Button href="/masuk" variant="outline" shape="pill">Masuk / Daftar</Button>
			</div>
		</Card>
	{:else if networkError && !user}
		<Card padding="lg" class="space-y-4 rounded-2xl">
			<div class="flex items-start gap-3">
				<CircleAlert class="mt-0.5 size-5 shrink-0 text-amber-ink" aria-hidden="true" />
				<div class="space-y-1">
					<h2 class="text-sm font-semibold text-heading">Gagal terhubung ke Mindscape API</h2>
					<p class="text-sm text-ink-2">{networkError}</p>
				</div>
			</div>
			<div>
				<Button
					variant="outline"
					shape="pill"
					icon={RefreshCw}
					onclick={() => void loadWorkspace()}
				>
					Coba muat ulang
				</Button>
			</div>
		</Card>
	{:else}
		<!-- Safety Net Banner (GET /safety/status atau hasil crisis detection dari POST /coach/chat) -->
		{#if safetyActive && safetyStatus}
			<section
				aria-label="Layar Bantuan Aktif"
				class="flex flex-col gap-3 rounded-2xl border border-teal/45 bg-teal-subtle p-4 sm:p-5"
			>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-start gap-2.5">
						<ShieldAlert class="mt-0.5 size-5 shrink-0 text-teal" aria-hidden="true" />
						<div class="space-y-1">
							<h2 class="text-sm font-semibold text-heading">
								{safetyStatus.title ??
									'Mode Bantuan Aktif · Kamu tidak harus menghadapi ini sendirian'}
							</h2>
							<p class="text-xs leading-relaxed text-ink-2">
								{safetyStatus.message ??
									'Recharge Quest dijeda sementara. Hubungi layanan bantuan atau orang terpercaya bila kamu membutuhkan dukungan sekarang.'}
							</p>
						</div>
					</div>

					<div class="flex flex-wrap items-center gap-2 print:hidden">
						<Button href="/bantuan?from=coach" variant="deep" shape="pill" size="md">
							Buka Layanan Bantuan
						</Button>
						{#if safetyStatus.eventId}
							<Button
								variant="outline"
								shape="pill"
								size="md"
								loading={acknowledgingSafety}
								onclick={handleAcknowledgeSafety}
							>
								Tutup jeda
							</Button>
						{/if}
					</div>
				</div>

				{#if safetyStatus.channels.length > 0}
					<div class="flex flex-wrap gap-2">
						{#each safetyStatus.channels as ch (`${ch.name}-${ch.contact}`)}
							<span
								class="rounded-full border border-teal/35 bg-surface/85 px-3 py-1 text-xs text-heading"
							>
								<strong>{ch.name}</strong>{ch.contact ? ` · ${ch.contact}` : ''}
							</span>
						{/each}
					</div>
				{/if}
			</section>
		{/if}

		<!-- Consent Required Notice (403 CONSENT_REQUIRED untuk coach_llm / typing_dynamics) -->
		{#if coachConsentBlocked}
			<div
				class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/40 bg-amber-tint/70 px-4 py-3.5 text-xs text-amber-ink"
			>
				<div class="flex items-start gap-2.5">
					<Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<p class="leading-relaxed">
						Coach AI memerlukan izin
						<strong class="font-semibold">coach_llm</strong> dan
						<strong class="font-semibold">typing_dynamics</strong>
						{#if missingConsentSignal}
							(ditolak server: <code class="font-metric">{missingConsentSignal}</code>)
						{/if}. Hanya ringkasan angka yang dikirim, tanpa nama, email, atau isi catatan.
					</p>
				</div>
				<div class="flex items-center gap-2 print:hidden">
					<Button
						variant="deep"
						shape="pill"
						size="md"
						loading={updatingConsent}
						onclick={handleEnableCoachConsents}
					>
						Aktifkan Izin Coach AI
					</Button>
					<a href={resolve('/app/privasi')} class="font-semibold underline underline-offset-2">
						Pusat Privasi
					</a>
				</div>
			</div>
		{/if}

		{#if isFallback}
			<p
				class="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-ink-3"
			>
				<Info class="size-3.5 shrink-0 text-amber-ink" aria-hidden="true" />
				<span>Mode ringkasan lokal · data tetap sesuai harimu</span>
			</p>
		{/if}

		<!-- 2. Workspace Utama: Chat + Refleksi (Kiri) & Konteks + Quest + Ringkasan Mingguan (Kanan) -->
		<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
			<div class="flex flex-col gap-4 lg:col-span-7" use:reveal={{ delay: 0.04 }}>
				<ChatThread
					openingInsight={coachInsight?.insight ?? null}
					openingSuggestions={coachInsight?.saran ?? []}
					{explainerItems}
					disclaimer={coachInsight?.disclaimer ?? null}
					baselineReady={effectiveBaselineReady}
					dataDays={effectiveDataDays}
					rateLimited={qaRateLimit}
					disabled={coachConsentBlocked}
					disabledNotice="Aktifkan izin coach_llm dan typing_dynamics di atas untuk mulai berbincang dengan Coach AI."
					prefillText={chatPrefill}
					onPrefillConsumed={() => (chatPrefill = '')}
					onSendMessage={handleSendMessage}
					onSafetyTriggered={handleSafetyTriggered}
					onInputSummaryUpdated={(nextSummary: Record<string, unknown>) => {
						if (coachInsight) {
							coachInsight = { ...coachInsight, inputSummary: nextSummary };
						}
					}}
					onConsentRequired={(sig?: string) => {
						missingConsentSignal = sig ?? 'coach_llm';
					}}
				/>

				<!-- 2 Pertanyaan Refleksi Mingguan dari GET /api/v1/reflection/weekly -->
				{#if reflectionPrompts.length > 0}
					<div class="space-y-2">
						<p class="px-1 text-[11px] font-medium text-ink-3">Refleksi minggu ini</p>
						<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
							{#each reflectionPrompts as question, idx (`ref-${idx}`)}
								<button
									type="button"
									disabled={coachConsentBlocked}
									onclick={() => (chatPrefill = `Refleksiku untuk "${question}": `)}
									class="press group flex items-center justify-between gap-2.5 rounded-2xl border border-border/80 bg-surface px-4 py-2.5 text-left transition-colors hover:border-ocean/40 hover:bg-subtle/40 disabled:opacity-60"
								>
									<span class="line-clamp-2 text-xs leading-relaxed text-ink-2">“{question}”</span>
									<ArrowRight
										class="size-3.5 shrink-0 text-ocean transition-transform group-hover:translate-x-0.5 print:hidden"
										aria-hidden="true"
									/>
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			<aside class="flex flex-col gap-5 lg:col-span-5" use:reveal={{ delay: 0.08 }}>
				<!-- Panel Konteks Coach (GET /insights/today + /forecast + /coach/insight input_summary) -->
				<Card padding="md" class="space-y-3.5 rounded-2xl">
					<div class="flex items-center justify-between gap-2">
						<div class="flex flex-wrap items-center gap-2">
							<ShieldCheck class="size-4 text-teal" aria-hidden="true" />
							<h2 class="text-sm font-semibold text-heading">Konteks hari ini</h2>
							{#if isLearningBaseline}
								<Pill tone="amber" metric>
									Belajar{effectiveDataDays !== null ? ` ${effectiveDataDays}/7h` : ''}
								</Pill>
							{/if}
						</div>

						<div
							role="tablist"
							aria-label="Format data yang dibaca Coach"
							class="inline-flex items-center gap-0.5 rounded-full border border-border bg-canvas p-0.5 print:hidden"
						>
							<button
								type="button"
								role="tab"
								aria-selected={dataFormat === 'ringkas'}
								onclick={() => (dataFormat = 'ringkas')}
								class="rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors {dataFormat ===
								'ringkas'
									? 'bg-surface text-heading shadow-soft'
									: 'text-ink-3 hover:text-heading'}"
							>
								Ringkas
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={dataFormat === 'json'}
								onclick={() => (dataFormat = 'json')}
								class="font-metric rounded-full px-2.5 py-1 text-[11px] transition-colors {dataFormat ===
								'json'
									? 'bg-surface text-heading shadow-soft'
									: 'text-ink-3 hover:text-heading'}"
							>
								JSON
							</button>
						</div>
					</div>

					{#if dataFormat === 'ringkas'}
						<div class="grid grid-cols-2 gap-2">
							{#each contextTiles as tile (tile.label)}
								<div class="rounded-xl border border-border bg-canvas px-3 py-2.5">
									<p class="text-[11px] text-ink-3">{tile.label}</p>
									<p class="mt-0.5 flex items-baseline gap-1.5">
										<span class="font-metric text-[15px] font-semibold {tile.tone}">
											{tile.value}
										</span>
										<span class="font-metric text-[11px] text-ink-3">{tile.sub}</span>
									</p>
								</div>
							{/each}
						</div>
					{:else}
						<pre
							class="font-metric max-h-64 overflow-auto rounded-xl border border-border bg-canvas p-3 text-[11px] leading-relaxed text-ink">{jsonPreview}</pre>
					{/if}

					<p class="text-[11px] text-ink-3">{contextFooterNote}</p>
				</Card>

				<!-- Recharge Quest Hari Ini (GET /quests/today + POST /quests/:log_id/respond) -->
				<SuggestionSteps
					quests={questsData?.quests ?? []}
					coachAdvice={coachInsight?.saran ?? []}
					pausedBySafety={questsPausedBySafety}
					busyLogId={busyQuestLogId}
					onRespond={handleRespondQuest}
				/>

				<!-- Laporan Mingguan Ringkas (GET /reflection/weekly) untuk refleksi & Cetak PDF -->
				{#if weeklyReflection}
					<Card padding="md" class="space-y-3 rounded-2xl">
						<div class="flex items-center justify-between gap-2">
							<div class="flex items-center gap-2">
								<CalendarRange class="size-4 text-ocean" aria-hidden="true" />
								<h2 class="text-sm font-semibold text-heading">Laporan mingguan</h2>
							</div>
							<Pill tone={weeklyReflection.status === 'siap' ? 'teal' : 'neutral'}>
								{weeklyReflection.status === 'siap'
									? '7 hari'
									: weeklyReflection.status === 'belum_cukup_data'
										? 'Butuh ≥4 hari'
										: 'Belum ada data'}
							</Pill>
						</div>

						{#if weeklyReflection.summary}
							<p class="text-xs leading-relaxed text-ink-2">{weeklyReflection.summary}</p>
						{/if}

						{#if weeklyReflection.status === 'siap'}
							<div class="grid grid-cols-3 gap-2">
								<div class="rounded-xl border border-border bg-canvas px-2.5 py-2">
									<p class="text-[10px] text-ink-3">Stres</p>
									<p class="font-metric text-sm font-semibold text-heading">
										{weeklyReflection.stressAvg !== null
											? formatNumber(weeklyReflection.stressAvg, 0)
											: '—'}
									</p>
									{#if weeklyReflection.stressDelta !== null}
										<p class="font-metric text-[10px] text-ink-3">
											{formatDelta(weeklyReflection.stressDelta)}
										</p>
									{/if}
								</div>
								<div class="rounded-xl border border-border bg-canvas px-2.5 py-2">
									<p class="text-[10px] text-ink-3">Fokus</p>
									<p class="font-metric text-sm font-semibold text-ocean">
										{weeklyReflection.focusAvg !== null
											? formatNumber(weeklyReflection.focusAvg, 0)
											: '—'}
									</p>
									{#if weeklyReflection.focusDelta !== null}
										<p class="font-metric text-[10px] text-ink-3">
											{formatDelta(weeklyReflection.focusDelta)}
										</p>
									{/if}
								</div>
								<div class="rounded-xl border border-border bg-canvas px-2.5 py-2">
									<p class="text-[10px] text-ink-3">Tidur</p>
									<p class="font-metric text-sm font-semibold text-heading">
										{weeklyReflection.sleepAvg !== null
											? `${formatNumber(weeklyReflection.sleepAvg, 1)}j`
											: '—'}
									</p>
									{#if weeklyReflection.sleepDelta !== null}
										<p class="font-metric text-[10px] text-ink-3">
											{formatDelta(weeklyReflection.sleepDelta, 'j')}
										</p>
									{/if}
								</div>
							</div>

							{#if weeklyReflection.bestDay || weeklyReflection.hardestDay || weeklyReflection.questCompleted !== null}
								<div class="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-3">
									{#if weeklyReflection.bestDay}
										<span>
											Terbaik: <strong class="font-medium text-heading">
												{weeklyReflection.bestDay}
											</strong>
										</span>
									{/if}
									{#if weeklyReflection.hardestDay}
										<span>
											Terberat: <strong class="font-medium text-heading">
												{weeklyReflection.hardestDay}
											</strong>
										</span>
									{/if}
									{#if weeklyReflection.questCompleted !== null}
										<span>
											Quest:
											<strong class="font-metric font-medium text-heading">
												{weeklyReflection.questCompleted}{weeklyReflection.questTotal !== null
													? `/${weeklyReflection.questTotal}`
													: ''}
											</strong>
										</span>
									{/if}
								</div>
							{/if}
						{:else if !weeklyReflection.summary}
							<p class="text-xs text-ink-3">
								Laporan mingguan membandingkan 7 hari terakhir dengan 7 hari sebelumnya setelah
								minimal 4 hari data terkumpul.
							</p>
						{/if}
					</Card>
				{/if}
			</aside>
		</div>
	{/if}
</div>
