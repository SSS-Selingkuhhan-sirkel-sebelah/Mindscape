<script lang="ts">
	import { ArrowRight, Lock, Sun, Moon, Monitor } from '@lucide/svelte';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { formatNumber, formatSigma } from '#lib/utils/format.js';
	import { reveal, revealGroup } from '#lib/utils/reveal.js';

	type FactorId = 'tab' | 'sleep';

	const explainerBars: Array<{
		id: FactorId;
		label: string;
		summary: string;
		pct: number;
		barClass: string;
		note: string;
	}> = [
		{
			id: 'tab',
			label: 'Pindah tab',
			summary: '11x (normal 6x)',
			pct: 82,
			barClass: 'bg-amber',
			note: 'Perpindahan tab naik +83% dari kebiasaan normalmu menjelang sore—tanda awal perhatian mulai terpecah.'
		},
		{
			id: 'sleep',
			label: 'Tidur',
			summary: `${formatNumber(5.8, 1)} jam (normal ${formatNumber(7.1, 1)} jam)`,
			pct: 68,
			barClass: 'bg-ocean',
			note: `Durasi tidur turun ${formatNumber(1.3, 1)} jam dari baseline pribadimu; kurang tidur beruntun mempercepat naiknya beban kognitif.`
		}
	];

	const rhythmBars = [
		{ height: '42%', tone: 'bg-ocean/35', delay: '0s' },
		{ height: '68%', tone: 'bg-ocean/60', delay: '-0.5s' },
		{ height: '94%', tone: 'bg-ocean', delay: '-1.1s' },
		{ height: '58%', tone: 'bg-teal', delay: '-1.7s' },
		{ height: '78%', tone: 'bg-ocean/75', delay: '-2.2s' },
		{ height: '36%', tone: 'bg-ocean/35', delay: '-2.8s' },
		{ height: '86%', tone: 'bg-teal', delay: '-0.8s' },
		{ height: '52%', tone: 'bg-ocean/55', delay: '-1.4s' },
		{ height: '70%', tone: 'bg-ocean', delay: '-2.0s' },
		{ height: '44%', tone: 'bg-teal/65', delay: '-2.6s' }
	];

	const themeCycle: ThemeChoice[] = ['light', 'dark', 'system'];
	const themeLabel: Record<ThemeChoice, string> = {
		light: 'Tema terang (klik untuk ganti)',
		dark: 'Tema gelap (klik untuk ganti)',
		system: 'Ikuti sistem (klik untuk ganti)'
	};

	let pinnedFactor = $state<FactorId | null>(null);
	let hoveredFactor = $state<FactorId | null>(null);
	let coachWhyOpen = $state(false);

	const activeFactor = $derived(hoveredFactor ?? pinnedFactor);
	const activeFactorDetail = $derived(explainerBars.find((item) => item.id === activeFactor) ?? null);

	function toggleFactor(id: FactorId) {
		pinnedFactor = pinnedFactor === id ? null : id;
	}

	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}

	function enterDemo() {
		baselineStatus.restoreDemo();
		consent.enableDemo();
	}
</script>

<svelte:head>
	<title>Mindscape — Pahami ritme kerjamu, sebelum burnout datang</title>
	<meta
		name="description"
		content="Mindscape mendeteksi perubahan ritme kerjamu sejak dini tanpa merekam isi ketikan—mendukung SDG 3 Kesehatan Mental."
	/>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-canvas text-ink antialiased">
	<!-- 1. Header: Sticky bar di mobile, floating pill di desktop -->
	<div class="sticky top-0 z-30 w-full border-b border-border bg-surface md:static md:border-b-0 md:bg-transparent md:px-10 md:pt-6">
		<header class="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-4 md:h-16 md:gap-4 md:rounded-full md:border md:border-border md:bg-surface md:px-6 md:shadow-soft">
			<BrandMark
				href="/"
				class="min-h-11 [&>span]:text-[19px] [&>span]:font-semibold [&>span]:text-heading md:[&>span]:text-[22px] md:[&>span]:font-medium"
			/>

			<nav aria-label="Navigasi utama" class="hidden items-center justify-center gap-8 md:flex">
				<a
					href="#cara-kerja"
					class="text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-heading"
				>
					Cara Kerja
				</a>
				<a
					href="#privasi"
					class="text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-heading"
				>
					Privasi
				</a>
				<a
					href="#sdg-3"
					class="text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-heading"
				>
					SDG 3
				</a>
			</nav>

			<div class="flex shrink-0 items-center gap-1 sm:gap-2">
				<button
					type="button"
					onclick={nextTheme}
					aria-label={themeLabel[theme.choice]}
					title={themeLabel[theme.choice]}
					class="press inline-flex size-10 items-center justify-center rounded-full text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading sm:size-11"
				>
					{#if theme.choice === 'light'}
						<Sun class="size-[18px]" aria-hidden="true" />
					{:else if theme.choice === 'dark'}
						<Moon class="size-[18px]" aria-hidden="true" />
					{:else}
						<Monitor class="size-[18px]" aria-hidden="true" />
					{/if}
				</button>

				<a
					href="/masuk"
					class="inline-flex min-h-11 items-center justify-center rounded-full px-3 text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading md:px-4"
				>
					Masuk
				</a>

				<Button href="/app" variant="deep" shape="pill" size="md" onclick={enterDemo} class="md:px-6">
					<span class="sm:hidden">Demo</span>
					<span class="hidden sm:inline">Coba Demo</span>
				</Button>
			</div>
		</header>
	</div>

	<main class="flex-1">
		<!-- 2. Editorial Hero (50/50 split di desktop, stacked di mobile) -->
		<section
			aria-label="Pengenalan Mindscape"
			class="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 px-4 pt-6 pb-8 md:px-10 md:pt-12 md:pb-12 lg:grid-cols-2"
		>
			<!-- Kiri (50%) -->
			<div class="flex flex-col gap-4 md:gap-6 lg:pr-6" use:reveal={{ y: 10 }}>
				<div>
					<Eyebrow tone="teal">DIGITAL WELLBEING · PRIVACY-FIRST</Eyebrow>
				</div>

				<h1 class="font-display text-[34px] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-heading sm:text-[48px] lg:text-[60px] lg:leading-[1.08]">
					Pahami ritme kerjamu, sebelum <AccentText tone="ocean">burnout</AccentText> datang.
				</h1>

				<p class="max-w-[48ch] text-[15px] leading-[23px] text-pretty text-ink-2 md:text-[17px] md:leading-[27px]">
					Stres dan burnout sering baru disadari saat sudah parah. Mindscape mendeteksi perubahan ritme kerjamu sejak
					dini tanpa merekam isi ketikan—mendukung SDG 3 Kesehatan Mental.
				</p>

				<div class="flex flex-col gap-2.5 pt-1 md:gap-4">
					<div class="flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center md:gap-4">
						<Button
							href="/app"
							variant="deep"
							shape="pill"
							size="xl"
							onclick={enterDemo}
							class="group w-full py-3.5 sm:w-auto"
						>
							<span>Coba Demo · Data 30 Hari</span>
							<ArrowRight
								class="size-4 transition-transform duration-[var(--dur-state)] group-hover:translate-x-0.5"
								aria-hidden="true"
							/>
						</Button>

						<Button href="/masuk" variant="outline" shape="pill" size="xl" class="w-full py-3.5 sm:w-auto">
							Daftar Akun
						</Button>
					</div>

					<p class="font-metric pt-0.5 text-center text-[12px] leading-[18px] text-ink-2 sm:pt-0 sm:text-left">
						Tanpa instalasi · Isi ketikan tidak pernah direkam · SDG 3
					</p>
				</div>
			</div>

			<!-- Kanan (50%): DeepPanel "Mental Tide" + Kartu Mengambang "Kenapa saya bilang ini?" -->
			<div class="relative flex flex-col" use:reveal={{ delay: 0.1, y: 12 }}>
				<DeepPanel
					as="article"
					radius={20}
					aria-label="Visualisasi Mental Tide dan Kondisi Saat Ini"
					class="p-5 pb-20 sm:p-8 sm:pb-28"
				>
					<WaveArt variant="hero" />

					<div class="relative z-10 flex flex-col gap-3.5 sm:gap-6">
						<div class="flex items-center justify-between gap-2">
							<Eyebrow tone="teal" onDeep class="px-3 py-1 sm:px-3.5 sm:py-1.5">
								KONDISI SAAT INI · KEYAKINAN TINGGI
							</Eyebrow>
							<span class="font-metric hidden text-[12px] text-on-deep-2/80 sm:inline">Mental Tide</span>
						</div>

						<div class="flex flex-wrap items-end justify-between gap-3 sm:gap-4 sm:pt-2">
							<div class="flex items-baseline gap-2 sm:gap-3">
								<CountUp
									value={68}
									duration={1.1}
									class="font-display text-[54px] leading-none font-medium text-on-deep sm:text-[68px]"
								/>
								<span class="font-metric text-[12px] text-on-deep-2 sm:text-[13px]">
									<span class="sm:hidden">/ 100</span>
									<span class="hidden sm:inline">/ 100 indeks beban</span>
								</span>
							</div>

							<span class="inline-flex items-center rounded-full border border-[#F59E0B]/45 bg-[#F59E0B]/20 px-3 py-1.5 text-[12px] leading-none font-semibold text-[#FDE68A] sm:px-3.5">
								Waspada ringan · {formatSigma(1.4)} (di atas biasanya)
							</span>
						</div>
					</div>
				</DeepPanel>

				<!-- Kartu Penjelasan Menumpuk -->
				<aside
					aria-label="Kenapa saya bilang ini?"
					class="relative z-20 mx-3 -mt-10 flex flex-col gap-3 rounded-[16px] border border-border bg-surface p-4 shadow-lift sm:-mt-14 sm:mr-8 sm:ml-4 sm:gap-3.5 sm:p-5"
				>
					<div class="flex items-center justify-between gap-2">
						<span class="text-sm font-semibold text-heading">Kenapa saya bilang ini?</span>
						<span class="font-metric rounded-full border border-teal/40 bg-teal-subtle px-2.5 py-0.5 text-[12px] leading-tight text-teal">
							Terjelaskan
						</span>
					</div>

					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
						{#each explainerBars as item (item.id)}
							{@const isActive = activeFactor === item.id}
							<button
								type="button"
								onclick={() => toggleFactor(item.id)}
								onmouseenter={() => (hoveredFactor = item.id)}
								onmouseleave={() => (hoveredFactor = null)}
								onfocus={() => (hoveredFactor = item.id)}
								onblur={() => (hoveredFactor = null)}
								aria-expanded={isActive}
								class="-m-1.5 flex flex-col gap-1.5 rounded-[10px] p-1.5 text-left transition-colors duration-[var(--dur-state)] hover:bg-canvas focus-visible:bg-canvas {isActive
									? 'bg-canvas'
									: ''}"
							>
								<div class="font-metric flex items-center justify-between gap-2 text-[12px] leading-tight lg:text-[11px] xl:text-[12px]">
									<span class="shrink-0 text-ink-2">{item.label}</span>
									<span class="whitespace-nowrap font-medium text-heading">{item.summary}</span>
								</div>
								<div class="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
									<div
										class="h-full rounded-full transition-all duration-500 ease-out {item.barClass}"
										style="width: {item.pct}%"
									></div>
								</div>
							</button>
						{/each}
					</div>

					{#if activeFactorDetail}
						<p
							role="status"
							aria-live="polite"
							class="anim-fade-up rounded-[10px] border border-border bg-subtle/70 px-3 py-2 text-[12px] leading-[18px] text-ink-2"
						>
							<span class="font-semibold text-heading">{activeFactorDetail.label}:</span>
							{activeFactorDetail.note}
						</p>
					{/if}
				</aside>
			</div>
		</section>

		<!-- 3. Editorial Story Strip ("Bagaimana Mindscape bekerja") -->
		<section
			id="cara-kerja"
			aria-label="Bagaimana Mindscape bekerja"
			class="mx-auto flex max-w-[1200px] scroll-mt-20 flex-col gap-4 px-4 pt-2 pb-10 md:gap-6 md:px-10 md:pt-0 md:pb-12"
		>
			<div class="flex flex-col gap-1" use:reveal={{ y: 8 }}>
				<span class="font-metric text-[12px] leading-none tracking-wider text-ocean-action uppercase">CARA KERJA</span>
				<h2 class="font-display text-headline-lg font-medium text-heading">Bagaimana Mindscape bekerja</h2>
			</div>

			<div class="grid grid-cols-1 items-stretch gap-3.5 md:grid-cols-3 md:gap-6" use:revealGroup={{ gap: 0.09 }}>
				<!-- Card 1: 01 · Baca ritme tanpa mengintip -->
				<div data-item class="flex">
					<Card
						as="article"
						id="privasi"
						interactive
						padding="none"
						class="flex flex-1 scroll-mt-20 flex-col justify-between gap-4 rounded-[16px] p-4 md:gap-6 md:p-6"
					>
						<div class="flex flex-col gap-2.5 rounded-[12px] border border-border bg-canvas p-3 sm:gap-3 sm:p-4">
							<div class="flex items-center justify-between gap-2">
								<span class="font-metric inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[12px] leading-none text-teal">
									<Lock class="size-3.5 shrink-0" aria-hidden="true" />
									Isi teks terkunci lokal
								</span>
								<span class="font-metric text-[12px] leading-none text-ink-2">52 WPM</span>
							</div>

							<div class="flex h-10 items-end justify-between gap-1.5 px-1 pt-1 sm:h-12 sm:pt-2" aria-hidden="true">
								{#each rhythmBars as bar, idx (idx)}
									<div
										class="rhythm-bar w-2.5 rounded-full {bar.tone}"
										style="height: {bar.height}; animation-delay: {bar.delay}"
									></div>
								{/each}
							</div>
						</div>

						<div class="flex flex-col gap-1">
							<h3 class="font-display text-headline-md font-medium text-heading">
								01 · Baca ritme tanpa mengintip
							</h3>
							<p class="text-[15px] leading-[23px] text-pretty text-ink-2">
								Hanya menghitung kecepatan ketik, durasi jeda, dan perpindahan tab sebagai agregat—isi ketikan dan URL
								tidak pernah direkam.
							</p>
						</div>
					</Card>
				</div>

				<!-- Card 2: 02 · Deteksi & prediksi 7 hari -->
				<div data-item class="flex">
					<Card
						as="article"
						interactive
						padding="none"
						class="flex flex-1 flex-col justify-between gap-4 rounded-[16px] p-4 md:gap-6 md:p-6"
					>
						<div class="flex flex-col gap-2 rounded-[12px] border border-border bg-canvas p-3 sm:p-4">
							<div class="flex items-center justify-between gap-2">
								<span class="font-metric text-[12px] leading-none text-ink-2">Proyeksi 7 hari</span>
								<span class="font-metric inline-flex items-center rounded-full border border-amber bg-amber-tint px-2.5 py-0.5 text-[12px] leading-none text-amber-ink">
									Drift +4 hari
								</span>
							</div>

							<svg viewBox="0 0 260 64" class="h-12 w-full sm:h-14" role="img" aria-label="Kurva proyeksi beban 7 hari meningkat dari baseline menuju puncak waspada">
								<defs>
									<linearGradient id="landing-mini-tide" x1="0" y1="0" x2="1" y2="0">
										<stop offset="0%" stop-color="#14B8A6" />
										<stop offset="55%" stop-color="#0284C7" />
										<stop offset="100%" stop-color="#F59E0B" />
									</linearGradient>
								</defs>
								<line
									x1="8"
									y1="42"
									x2="252"
									y2="42"
									stroke="var(--border-strong)"
									stroke-width="1"
									stroke-dasharray="3 3"
								/>
								<path
									d="M 8,44 C 55,42 95,46 140,36 C 180,27 210,16 250,14"
									fill="none"
									stroke="url(#landing-mini-tide)"
									stroke-width="2.5"
									stroke-linecap="round"
									class="anim-draw"
									style="--len: 260"
								/>
								<circle cx="250" cy="14" r="8" fill="#F59E0B" fill-opacity="0.2" class="anim-tide-dot" />
								<circle cx="250" cy="14" r="4" fill="var(--amber-tint)" stroke="var(--amber)" stroke-width="2" />
							</svg>
						</div>

						<div class="flex flex-col gap-1">
							<h3 class="font-display text-headline-md font-medium text-heading">
								02 · Deteksi &amp; prediksi 7 hari
							</h3>
							<p class="text-[15px] leading-[23px] text-pretty text-ink-2">
								Membandingkan hari ini dengan baseline pribadimu untuk menangkap pergeseran kelelahan lebih awal sebelum
								burnout terjadi.
							</p>
						</div>
					</Card>
				</div>

				<!-- Card 3: 03 · Saran yang bisa dijelaskan -->
				<div data-item class="flex">
					<Card
						as="article"
						id="sdg-3"
						interactive
						padding="none"
						class="flex flex-1 scroll-mt-20 flex-col justify-between gap-4 rounded-[16px] p-4 md:gap-6 md:p-6"
					>
						<div class="flex flex-col gap-2.5 rounded-[12px] border border-border bg-canvas p-3 sm:gap-3 sm:p-4">
							<div class="flex items-center justify-between gap-2">
								<span class="text-[12px] leading-4 font-semibold text-teal">Coach Mindscape</span>
								<button
									type="button"
									onclick={() => (coachWhyOpen = !coachWhyOpen)}
									aria-expanded={coachWhyOpen}
									aria-controls="landing-coach-why"
									class="font-metric press inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12px] leading-tight text-ocean-action transition-colors duration-[var(--dur-state)] hover:border-border-strong hover:bg-subtle"
								>
									{coachWhyOpen ? 'Tutup' : 'Kenapa?'}
								</button>
							</div>

							<p class="font-display text-[14px] leading-[20px] text-heading italic">
								“Ritme ketik melambat 15% setelah pukul 20:00 — jeda 10 menit bisa membantu.”
							</p>

							{#if coachWhyOpen}
								<p
									id="landing-coach-why"
									class="anim-fade-up rounded-[8px] border border-border bg-surface px-2.5 py-2 font-metric text-[11px] leading-[17px] text-ink-2"
								>
									Pemicu: ketik 44 WPM (baseline 52 WPM), jeda 680 ms setelah 20:00 · Keyakinan tinggi.
								</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1">
							<h3 class="font-display text-headline-md font-medium text-heading">
								03 · Saran yang bisa dijelaskan
							</h3>
							<p class="text-[15px] leading-[23px] text-pretty text-ink-2">
								Setiap rekomendasi disertai angka pemicu yang transparan dan tingkat keyakinan data, mendukung SDG 3
								kesehatan mental.
							</p>
						</div>
					</Card>
				</div>
			</div>
		</section>
	</main>

	<!-- 4. Quiet Editorial Footer -->
	<footer class="w-full border-t border-border bg-surface">
		<div class="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-4 sm:justify-between md:px-10 md:py-6">
			<p class="text-center text-[12px] leading-4 font-medium text-ink-3 sm:text-left">
				Mindscape bukan alat diagnosis medis dan tidak menggantikan konsultasi profesional.
			</p>
			<a href="/bantuan" class="text-[12px] leading-4 font-medium text-teal hover:underline">
				Layanan Kemenkes 119 ext. 8
			</a>
		</div>
	</footer>
</div>

<style>
	@keyframes rhythm-pulse {
		0%,
		100% {
			transform: scaleY(0.88);
			opacity: 0.78;
		}
		50% {
			transform: scaleY(1.06);
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.rhythm-bar {
			transform-origin: bottom center;
			animation: rhythm-pulse 4.2s ease-in-out infinite;
		}
	}
</style>
