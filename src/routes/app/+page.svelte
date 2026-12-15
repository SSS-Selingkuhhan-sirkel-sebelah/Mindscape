<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, CalendarCheck2, ChevronDown, Inbox, Printer, RefreshCw } from '@lucide/svelte';
	import { page } from '$app/state';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import BaselineLearningCard from '#lib/components/domain/BaselineLearningCard.svelte';
	import TrendChart from '#lib/components/domain/TrendChart.svelte';
	import MicroBreakCard from '#lib/components/domain/MicroBreakCard.svelte';
	import ProductiveNoticePopup from '#lib/components/domain/ProductiveNoticePopup.svelte';
	import { DEMO_TODAY, TODAY_SUMMARY, formatIndonesianDate } from '#lib/mock/demo.js';
	import { MICRO_BREAKS } from '#lib/mock/should.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import { formatNumber, formatSigma } from '#lib/utils/format.js';
	import { revealGroup } from '#lib/utils/reveal.js';

	function getGreeting(hour: number): string {
		if (hour >= 4 && hour <= 10) return 'Selamat pagi';
		if (hour >= 11 && hour <= 14) return 'Selamat siang';
		if (hour >= 15 && hour <= 17) return 'Selamat sore';
		return 'Selamat malam';
	}

	function parseHour(hhmm: string): number {
		const [h, m] = hhmm.split(':').map(Number);
		return (h || 0) + (m || 0) / 60;
	}

	function windowRangePct(range: string): { left: number; width: number; startLabel: string } {
		const [startStr = '09:00', endStr = '11:30'] = range.split('–');
		const start = parseHour(startStr);
		const end = parseHour(endStr);
		const left = Math.max(0, Math.min(86, (start / 24) * 100));
		const width = Math.max(12, Math.min(100 - left, ((end - start) / 24) * 100 + 4));
		return { left, width, startLabel: startStr };
	}

	let greeting = $state(getGreeting(new Date().getHours()));
	let showAllSignals = $state(false);

	onMount(() => {
		greeting = getGreeting(new Date().getHours());
	});

	const qaState = $derived(page.url.searchParams.get('state'));
	const isLoading = $derived(qaState === 'loading');
	const isError = $derived(qaState === 'error');
	const isEmpty = $derived(qaState === 'empty' || baselineStatus.dataCleared);
	const isLearning = $derived(qaState === 'learning' || baselineStatus.isLearning);
	const isFallback = $derived(qaState === 'fallback');

	const formattedDate = $derived(formatIndonesianDate(DEMO_TODAY));
	const todaySleep = $derived(checkin.today.sleepHours);
	const learningDays = $derived(qaState === 'learning' ? 3 : baselineStatus.activeDays);
	const weeklyBreaks = $derived(MICRO_BREAKS.length);

	const confidenceLabel = $derived(
		TODAY_SUMMARY.confidence.charAt(0).toUpperCase() + TODAY_SUMMARY.confidence.slice(1)
	);

	// Persentase bar komparatif terhadap baseline
	const screenTimeMaxScale = $derived(
		Math.max(TODAY_SUMMARY.screenTime.hours, TODAY_SUMMARY.screenTime.baselineHours) * 1.15
	);
	const screenTimeBarPct = $derived(
		Math.min(100, Math.round((TODAY_SUMMARY.screenTime.hours / screenTimeMaxScale) * 100))
	);
	const screenTimeBaselinePct = $derived(
		Math.min(95, Math.round((TODAY_SUMMARY.screenTime.baselineHours / screenTimeMaxScale) * 100))
	);

	const sleepBarPct = $derived(
		Math.min(100, Math.round((todaySleep / (TODAY_SUMMARY.sleep.baseline * 1.19)) * 100))
	);
	const sleepBaselinePct = $derived(Math.round((1 / 1.19) * 100));

	const tabFactor = $derived(TODAY_SUMMARY.explainerFactors.find((f) => f.id === 'tab_leave'));
	const tabMaxScale = $derived(
		Math.max(TODAY_SUMMARY.windowSignals.tabLeavePerWindow, TODAY_SUMMARY.windowSignals.baselineTabLeave) * 1.12
	);
	const tabBarPct = $derived(
		Math.min(100, Math.round((TODAY_SUMMARY.windowSignals.tabLeavePerWindow / tabMaxScale) * 100))
	);
	const tabBaselinePct = $derived(
		Math.min(95, Math.round((TODAY_SUMMARY.windowSignals.baselineTabLeave / tabMaxScale) * 100))
	);

	const goldenBar = $derived(windowRangePct(TODAY_SUMMARY.goldenWindow));
	const slumpBar = $derived(windowRangePct(TODAY_SUMMARY.slumpWindow));
</script>

<svelte:head>
	<title>Ringkasan · Mindscape</title>
</svelte:head>

<!-- Mini popup pemberitahuan penghitung Jam Produktif aktif sejak awal di Dashboard -->
<ProductiveNoticePopup />

<div class="mx-auto max-w-[1100px] space-y-6">
	<!-- 1. Editorial Header -->
	<header class="anim-fade-up flex flex-wrap items-center justify-between gap-4 pb-1">
		<div class="flex flex-col gap-1">
			<h1
				class="font-display text-[26px] leading-[32px] font-semibold tracking-[-0.02em] text-heading sm:text-[32px] sm:leading-[38px]"
			>
				{greeting}, <AccentText>{TODAY_SUMMARY.personaName}.</AccentText>
			</h1>
			<p class="text-sm text-ink-2 sm:text-[15px]">{formattedDate}</p>
			<p class="mt-0.5 inline-flex items-center gap-2 text-[13px] leading-[18px] text-teal">
				<span class="size-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true"></span>
				<span>Minggu ini kamu sudah mengambil {weeklyBreaks} jeda tepat waktu.</span>
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2 print:hidden">
			<button
				type="button"
				onclick={() => window.print()}
				aria-label="Cetak laporan ringkasan"
				title="Cetak laporan"
				class="press inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface text-ink-2 shadow-soft transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
			>
				<Printer class="size-4" aria-hidden="true" />
			</button>
			<Button href="/app/checkin" variant="outline" shape="pill" class="px-5">Check-in 30 dtk</Button>
			<Button href="/app/focus" variant="deep" shape="pill" class="px-5">Mulai Focus Room</Button>
		</div>
	</header>

	{#if isLoading}
		<div class="space-y-6">
			<Card padding="lg" class="rounded-[20px]">
				<Skeleton lines={5} label="Memuat insight harian" />
			</Card>
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
				<Card class="rounded-2xl lg:col-span-7"><Skeleton lines={6} label="Memuat grafik tren 14 hari" /></Card>
				<div class="flex flex-col gap-6 lg:col-span-5">
					<Card class="rounded-2xl"><Skeleton lines={4} label="Memuat Focus DNA" /></Card>
					<Card class="rounded-2xl"><Skeleton lines={4} label="Memuat langkah ringan" /></Card>
				</div>
			</div>
		</div>
	{:else if isError}
		<Card class="rounded-2xl">
			<EmptyState
				icon={RefreshCw}
				title="Ringkasan belum bisa dimuat"
				body="Terjadi kendala sementara saat membaca data lokal. Coba muat ulang halaman ini."
			>
				{#snippet action()}
					<Button href="/app" variant="outline" shape="pill" icon={RefreshCw}>Coba lagi</Button>
				{/snippet}
			</EmptyState>
		</Card>
	{:else if isEmpty}
		<Card class="rounded-2xl">
			<EmptyState
				icon={Inbox}
				title="Belum ada data perilaku"
				body="Semua data telah dihapus atau belum ada catatan. Mulai dengan check-in singkat atau pulihkan data demo."
			>
				{#snippet action()}
					<div class="flex flex-wrap justify-center gap-3">
						<Button href="/app/checkin" variant="deep" shape="pill" icon={CalendarCheck2}>Isi check-in pertama</Button>
						<Button variant="outline" shape="pill" onclick={() => baselineStatus.restoreDemo()}>
							Pulihkan data demo
						</Button>
					</div>
				{/snippet}
			</EmptyState>
		</Card>
	{:else}
		{#if isLearning}
			<BaselineLearningCard currentDays={learningDays} />
		{:else}
			<!-- 2. Hero DeepPanel Insight Card -->
			<DeepPanel as="section" aria-label="Insight utama" class="anim-fade-up flex flex-col gap-5 p-5 sm:gap-6 sm:p-8">
				<WaveArt variant="strip" marker={{ x: 760, y: 74 }} class="opacity-85" />

				<!-- Baris Metadata Atas -->
				<div class="relative z-10 flex flex-wrap items-center justify-between gap-2">
					<Eyebrow
						onDeep
						tone={TODAY_SUMMARY.stress.status === 'waspada' ? 'amber' : 'teal'}
						class="tracking-normal [text-transform:none]"
					>
						{TODAY_SUMMARY.stress.status === 'waspada' ? 'Perlu Jeda Ringan' : 'Ritme Terjaga'}
					</Eyebrow>
					<Eyebrow onDeep tone="teal" class="tracking-normal [text-transform:none]">
						Keyakinan: {confidenceLabel} · {TODAY_SUMMARY.activeDays} Hari
					</Eyebrow>
				</div>

				<!-- Split 2 Kolom (65% Kiri / 35% Kanan) -->
				<div class="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-[65fr_35fr] lg:gap-8">
					<!-- Kolom Kiri: Headline + Kenapa saya bilang ini? -->
					<div class="order-2 flex flex-col gap-5 lg:order-1">
						{#if isFallback}
							<div class="space-y-2">
								<span
									class="font-metric inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] text-on-deep-2"
								>
									Ringkasan angka lokal
								</span>
								<h2
									class="font-display text-[20px] leading-[1.35] font-medium text-[#F8FAFC] text-balance sm:text-[24px]"
								>
									{TODAY_SUMMARY.insight.fallbackBody}
								</h2>
							</div>
						{:else}
							<h2
								class="font-display text-[20px] leading-[1.32] font-medium text-[#F8FAFC] text-balance sm:text-[26px] sm:leading-[1.3]"
							>
								Screen time meningkat dan pindah tab lebih sering sejak 20:00 —
								<AccentText tone="amber">ambil jeda 10 menit</AccentText> sebelum lanjut.
							</h2>
						{/if}

						<!-- Blok Interaktif "Kenapa saya bilang ini?" -->
						<div class="flex flex-col gap-3 rounded-[12px] border border-white/15 bg-white/[0.04] p-4">
							<button
								type="button"
								onclick={() => (showAllSignals = !showAllSignals)}
								aria-expanded={showAllSignals}
								aria-controls="sinyal-detail-panel"
								class="flex w-full items-center justify-between gap-2 text-left transition-opacity hover:opacity-90"
							>
								<span class="text-xs font-semibold text-white">Kenapa saya bilang ini?</span>
								<span class="font-metric inline-flex items-center gap-1 text-xs leading-none text-[#99F6E4]">
									<span>
										{showAllSignals
											? `${TODAY_SUMMARY.explainerFactors.length} sinyal utama`
											: '2 sinyal utama'}
									</span>
									<ChevronDown
										class="size-3.5 transition-transform duration-200 {showAllSignals ? 'rotate-180' : ''}"
										aria-hidden="true"
									/>
								</span>
							</button>

							<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<!-- Sinyal 1: Screen time -->
								<div class="flex flex-col gap-1.5">
									<div class="font-metric flex items-center justify-between text-xs">
										<span class="text-on-deep-2">Screen time</span>
										<span class="font-medium text-white">
											{formatNumber(TODAY_SUMMARY.screenTime.hours, 1)}j vs {formatNumber(TODAY_SUMMARY.screenTime.baselineHours, 1)}j
										</span>
									</div>
									<div class="relative h-2 w-full rounded-full bg-white/15">
										<div
											class="h-full rounded-full bg-[#38BDF8] transition-[width] duration-500 ease-out"
											style="width: {screenTimeBarPct}%;"
										></div>
										<span
											class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
											style="left: {screenTimeBaselinePct}%;"
											aria-hidden="true"
										></span>
									</div>
									<div class="relative h-3.5">
										<span
											class="font-metric absolute -translate-x-1/2 text-[11px] leading-none text-on-deep-2"
											style="left: {screenTimeBaselinePct}%;"
										>
											Baseline
										</span>
									</div>
								</div>

								<!-- Sinyal 2: Tidur semalam (sinkron dengan checkin.today.sleepHours) -->
								<div class="flex flex-col gap-1.5">
									<div class="font-metric flex items-center justify-between text-xs">
										<span class="text-on-deep-2">Tidur semalam</span>
										<span class="font-medium text-white">
											{formatNumber(todaySleep, 1)}j vs {formatNumber(TODAY_SUMMARY.sleep.baseline, 1)}j
										</span>
									</div>
									<div class="relative h-2 w-full rounded-full bg-white/15">
										<div
											class="h-full rounded-full bg-[#FBBF24] transition-[width] duration-500 ease-out"
											style="width: {sleepBarPct}%;"
										></div>
										<span
											class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
											style="left: {sleepBaselinePct}%;"
											aria-hidden="true"
										></span>
									</div>
									<div class="flex justify-end pr-[8%]">
										<span class="font-metric text-[11px] text-on-deep-2">Baseline</span>
									</div>
								</div>
							</div>

							<!-- Detail Faktor ke-3 (tab_leave) saat diklik -->
							{#if showAllSignals && tabFactor}
								<div
									id="sinyal-detail-panel"
									class="anim-fade-up flex flex-col gap-2.5 border-t border-white/15 pt-3"
								>
									<div class="flex flex-col gap-1.5">
										<div class="font-metric flex flex-wrap items-center justify-between gap-2 text-xs">
											<span class="text-on-deep-2">{tabFactor.label}</span>
											<span class="font-medium text-white">
												{TODAY_SUMMARY.windowSignals.tabLeavePerWindow} vs
												{TODAY_SUMMARY.windowSignals.baselineTabLeave} kali /
												{TODAY_SUMMARY.windowSignals.windowMinutes} mnt
												<span class="ml-1 text-[#FDE68A]">({tabFactor.delta})</span>
											</span>
										</div>
										<div class="relative h-2 w-full rounded-full bg-white/15">
											<div
												class="h-full rounded-full bg-[#F59E0B] transition-[width] duration-500 ease-out"
												style="width: {tabBarPct}%;"
											></div>
											<span
												class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
												style="left: {tabBaselinePct}%;"
												aria-hidden="true"
											></span>
										</div>
									</div>
									<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-on-deep-2">
										<p class="leading-relaxed">{tabFactor.note}</p>
										<a
											href={TODAY_SUMMARY.insight.actionHref}
											class="inline-flex items-center gap-1 font-semibold text-[#99F6E4] hover:underline"
										>
											{TODAY_SUMMARY.insight.actionLabel}
											<ArrowRight class="size-3.5" aria-hidden="true" />
										</a>
									</div>
								</div>
							{/if}
						</div>
					</div>

					<!-- Kolom Kanan: Indeks Stres + Sub-stats -->
					<div
						class="order-1 flex flex-col items-start justify-center gap-3.5 lg:order-2 lg:items-end lg:border-l lg:border-white/15 lg:pl-6"
					>
						<div class="flex w-full items-end justify-between gap-3 lg:w-auto lg:flex-col lg:items-end lg:gap-1">
							<div class="flex flex-col items-start gap-1 lg:items-end">
								<span class="font-metric text-xs leading-none text-on-deep-2">Indeks stres saat ini</span>
								<div class="flex items-baseline gap-1.5">
									<CountUp
										value={TODAY_SUMMARY.stress.score}
										class="font-display text-[56px] leading-none font-medium text-white sm:text-[68px]"
									/>
									<span class="font-metric text-sm text-on-deep-2">/100</span>
								</div>
							</div>

							<span
								class="font-metric inline-flex items-center rounded-full border border-[#FBBF24]/45 bg-[#F59E0B]/20 px-3 py-1 text-xs text-[#FDE68A] lg:mt-1"
							>
								{formatSigma(TODAY_SUMMARY.stress.sigma)} · sedikit di atas biasanya
							</span>
						</div>

						<div class="font-metric flex flex-wrap items-center gap-2.5 pt-1 text-xs text-[#E2E8F0]">
							<span class="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5">
								Fokus {TODAY_SUMMARY.focus.score}
							</span>
							<span class="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5">
								Tidur {formatNumber(todaySleep, 1)} jam
							</span>
						</div>
					</div>
				</div>
			</DeepPanel>
		{/if}

		<!-- 3. Aksi Cepat Utama: Langkah Ringan Hari Ini (full-width, langsung terlihat above the fold) -->
		<MicroBreakCard layout="banner" />

		<!-- 4. Grid Bawah (12 kolom: 7 Kiri + 5 Kanan) -->
		<div use:revealGroup={{ gap: 0.08 }} class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
			<!-- Kiri (7 kolom): Tren 14 Hari -->
			<div data-item class="lg:col-span-7">
				<TrendChart data={checkin.last14Days} baseline={TODAY_SUMMARY.stress.baseline} class="h-full" />
			</div>

			<!-- Kanan (5 kolom): Focus DNA Mini + Ringkasan Cepat ke Prediksi & Coach -->
			<div data-item class="flex flex-col gap-6 lg:col-span-5">
				<!-- Kartu Focus DNA Mini -->
				<section
					aria-label="Focus DNA"
					class="lift flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6"
				>
					<div class="flex items-center justify-between gap-2">
						<h3 class="font-display text-headline-md font-medium text-heading">Focus DNA</h3>
						<span class="font-metric text-xs leading-none text-ink-2">Ritme 24 jam</span>
					</div>

					<a
						href="/app/focus-dna"
						aria-label="Buka halaman Focus DNA — Jam produktif hari ini {productiveTime.todayHumanDisplay}, jam lesu {TODAY_SUMMARY.slumpWindow}"
						class="group flex flex-col gap-1.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ocean"
					>
						<div
							class="relative flex h-7 w-full items-center overflow-hidden rounded-full border border-border bg-canvas transition-colors duration-[var(--dur-state)] group-hover:border-border-strong"
						>
							<div
								class="absolute h-full border-x border-teal bg-teal/25"
								style="left: {goldenBar.left}%; width: {goldenBar.width}%;"
								title="Jam produktif {TODAY_SUMMARY.goldenWindow}"
							></div>
							<div
								class="absolute h-full border-x border-amber bg-amber/25"
								style="left: {slumpBar.left}%; width: {slumpBar.width}%;"
								title="Jam lesu {TODAY_SUMMARY.slumpWindow}"
							></div>
						</div>
						<div class="font-metric flex items-center justify-between px-0.5 text-xs leading-none text-ink-2">
							<span>00:00</span>
							<span class="font-medium text-teal">{goldenBar.startLabel}</span>
							<span class="font-medium text-amber-ink">{slumpBar.startLabel}</span>
							<span>24:00</span>
						</div>
					</a>

					<div class="grid grid-cols-2 gap-2.5">
						<a
							href="/app/focus-dna"
							class="flex flex-col gap-0.5 rounded-xl border border-teal/40 bg-teal-subtle px-3 py-2 transition-colors duration-[var(--dur-state)] hover:border-teal"
						>
							<span class="inline-flex items-center gap-1.5 text-xs font-medium text-teal">
								<span class="size-1.5 rounded-full bg-teal" aria-hidden="true"></span>
								Jam produktif
							</span>
							<span class="font-metric text-[13px] font-semibold text-teal">{productiveTime.todayTimerDisplay}</span>
						</a>
						<a
							href="/app/focus-dna"
							class="flex flex-col gap-0.5 rounded-xl border border-amber/50 bg-amber-tint px-3 py-2 transition-colors duration-[var(--dur-state)] hover:border-amber"
						>
							<span class="text-xs font-medium text-amber-ink">Jam lesu</span>
							<span class="font-metric text-[13px] font-medium text-amber-ink">{TODAY_SUMMARY.slumpWindow}</span>
						</a>
					</div>
				</section>

				<!-- Kartu Navigasi Preventif (Prediksi 7 Hari & Coach AI) -->
				<section
					aria-label="Tindak lanjut preventif"
					class="lift flex flex-1 flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6"
				>
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="font-metric text-xs text-ink-3">Prediksi 7 hari</p>
							<p class="mt-1 font-display text-headline-md font-medium text-heading">
								Risiko burnout <span class="font-metric text-amber-ink">{TODAY_SUMMARY.burnoutRiskPct}%</span>
							</p>
							<p class="mt-1 text-xs leading-relaxed text-ink-2">
								Beban berpotensi menyentuh ambang waspada bila tidur tetap di bawah {formatNumber(TODAY_SUMMARY.sleep.baseline, 1)} jam.
							</p>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-2.5 pt-1">
						<Button href="/app/prediksi" variant="outline" shape="pill" class="flex-1">Lihat Prediksi</Button>
						<Button href="/app/coach" variant="secondary" shape="pill" icon={ArrowRight} class="flex-1">
							Tanya Coach
						</Button>
					</div>
				</section>
			</div>
		</div>
	{/if}
</div>
