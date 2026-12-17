<script lang="ts">
	/**
	 * Ikon berasal dari `@lucide/svelte` (lisensi terbuka ISC — https://lucide.dev/license).
	 */
	import { ArrowRight, HeartHandshake, Lock, Menu, Monitor, Moon, Sun, X } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import { NON_DIAGNOSIS_DISCLAIMER, SAFETY_HOTLINE } from '#lib/config/safety.js';
	import { TEAM } from '#lib/config/site.js';
	import { isApiError } from '#lib/api/client.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { reveal, revealGroup } from '#lib/utils/reveal.js';

	const explainerBars = [
		{
			id: 'tab',
			label: 'Pindah tab',
			value: '11x',
			baseline: 'normal 6x',
			pct: 82,
			barClass: 'bg-amber'
		},
		{
			id: 'sleep',
			label: 'Tidur',
			value: `${formatNumber(5.8, 1)} jam`,
			baseline: `normal ${formatNumber(7.1, 1)} jam`,
			pct: 68,
			barClass: 'bg-ocean'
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

	let mobileMenuOpen = $state(false);
	let heroDescExpanded = $state(false);
	let coachWhyOpen = $state(false);
	let startingDemo = $state(false);
	const hasSession = $derived(auth.isAuthenticated);

	onMount(() => {
		void auth.hydrate();
	});

	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}

	async function enterDemo() {
		if (startingDemo) return;
		startingDemo = true;
		try {
			await auth.startDemo();
			await goto(resolve('/app'));
		} catch (err) {
			const msg =
				isApiError(err) && err.code === 'RATE_LIMITED'
					? 'Permintaan Mode Demo sedang dibatasi sebentar. Tunggu satu menit lalu coba lagi.'
					: isApiError(err)
						? err.message
						: 'Gagal memulai sesi demo. Periksa koneksi lalu coba lagi.';
			toast.push(msg, 'amber');
		} finally {
			startingDemo = false;
		}
	}
</script>

<svelte:head>
	<title>Mindscape — Pahami ritme kerjamu, sebelum burnout datang</title>
	<meta
		name="description"
		content="Mindscape mendeteksi perubahan ritme kerjamu sejak dini tanpa merekam isi ketikan—mendukung SDG 3: Kehidupan Sehat dan Sejahtera."
	/>
</svelte:head>

<div class="relative flex min-h-dvh flex-col overflow-x-clip bg-canvas text-ink antialiased">
	<!-- Latar ambient halus bertema air/gelombang (menghormati prefers-reduced-motion) -->
	<div
		class="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[760px] overflow-hidden"
		aria-hidden="true"
	>
		<div
			class="absolute -top-24 right-[-10%] h-[440px] w-[620px] rounded-full blur-3xl"
			style="background: radial-gradient(circle, var(--ambient-teal) 0%, transparent 70%);"
		></div>
		<div
			class="absolute top-28 left-[-12%] h-[380px] w-[540px] rounded-full blur-3xl"
			style="background: radial-gradient(circle, var(--ambient-ocean) 0%, transparent 70%);"
		></div>
		<svg
			viewBox="0 0 1440 360"
			preserveAspectRatio="none"
			class="anim-wave-slow absolute inset-x-0 top-24 h-[340px] w-full opacity-70"
		>
			<path
				d="M -40,210 C 260,150 520,270 840,200 C 1090,145 1290,175 1480,140"
				fill="none"
				stroke="var(--ocean)"
				stroke-opacity="0.1"
				stroke-width="1.5"
			/>
			<path
				d="M -40,255 C 290,195 560,305 880,238 C 1130,185 1310,212 1480,184"
				fill="none"
				stroke="var(--teal)"
				stroke-opacity="0.1"
				stroke-width="1.2"
			/>
		</svg>
	</div>

	<!-- 1. Header: container & padding identik dengan hero agar tepi kiri dan kanan sejajar -->
	<div
		class="sticky top-0 z-30 w-full border-b border-border glass md:static md:border-b-0 md:bg-transparent md:pt-6 md:shadow-none md:backdrop-blur-none"
	>
		<div class="mx-auto w-full max-w-[1200px] px-4 md:px-10">
			<header
				class="flex h-14 items-center justify-between gap-2 md:h-16 md:gap-4 md:rounded-full md:border md:border-border md:bg-surface md:px-6 md:shadow-soft"
			>
				<BrandMark
					href="/"
					class="min-h-11 [&>span]:text-[19px] [&>span]:font-semibold [&>span]:text-heading md:[&>span]:text-[22px] md:[&>span]:font-medium"
				/>

				<nav aria-label="Navigasi utama" class="hidden items-center justify-center gap-6 lg:flex">
					<a
						href="#cara-kerja"
						class="text-[14px] font-medium whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-heading"
					>
						Cara Kerja
					</a>
					<a
						href="#sdg-3"
						class="text-[14px] font-medium whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-heading"
					>
						SDG 3
					</a>
				</nav>

				<div class="flex shrink-0 items-center gap-1 sm:gap-2">
					<!-- Tautan akses bantuan tenang (non-alarmis) terlihat langsung di desktop -->
					<a
						href={resolve('/bantuan')}
						class="hidden min-h-11 items-center rounded-full px-3 text-[14px] font-medium whitespace-nowrap text-teal underline-offset-4 transition-colors duration-[var(--dur-state)] hover:bg-teal-subtle hover:underline md:inline-flex"
					>
						Butuh bantuan sekarang?
					</a>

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
						href={resolve(hasSession ? '/app' : '/masuk')}
						class="min-h-11 items-center justify-center rounded-full px-3.5 text-[14px] font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading {hasSession
							? 'hidden sm:inline-flex'
							: 'inline-flex'}"
					>
						{hasSession ? 'Dashboard' : 'Masuk'}
					</a>

					{#if hasSession}
						<Button
							href={resolve('/app')}
							variant="deep"
							shape="pill"
							size="md"
							class="px-4 md:px-6"
						>
							Buka Dashboard
						</Button>
					{:else}
						<span class="hidden md:inline-flex">
							<Button
								variant="deep"
								shape="pill"
								size="md"
								loading={startingDemo}
								onclick={enterDemo}
								class="px-4 md:px-6"
							>
								{startingDemo ? 'Menyiapkan…' : 'Coba Demo'}
							</Button>
						</span>
					{/if}

					<!-- Tombol menu ringkas untuk mobile (< md) -->
					<button
						type="button"
						onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
						aria-expanded={mobileMenuOpen}
						aria-controls="mobile-nav-menu"
						aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
						class="press inline-flex size-10 items-center justify-center rounded-full text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading md:hidden"
					>
						{#if mobileMenuOpen}
							<X class="size-5" aria-hidden="true" />
						{:else}
							<Menu class="size-5" aria-hidden="true" />
						{/if}
					</button>
				</div>
			</header>

			<!-- Menu ringkas mobile -->
			{#if mobileMenuOpen}
				<nav
					id="mobile-nav-menu"
					aria-label="Menu navigasi seluler"
					class="flex flex-col gap-1 border-t border-border py-3 md:hidden"
				>
					<a
						href="#cara-kerja"
						onclick={() => (mobileMenuOpen = false)}
						class="inline-flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-ink-2 hover:bg-canvas hover:text-heading"
					>
						Cara Kerja
					</a>
					<a
						href="#sdg-3"
						onclick={() => (mobileMenuOpen = false)}
						class="inline-flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-ink-2 hover:bg-canvas hover:text-heading"
					>
						SDG 3
					</a>
					<a
						href={resolve(hasSession ? '/app' : '/masuk')}
						onclick={() => (mobileMenuOpen = false)}
						class="inline-flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-ink-2 hover:bg-canvas hover:text-heading"
					>
						{hasSession ? 'Dashboard' : 'Masuk'}
					</a>
					<a
						href={resolve('/bantuan')}
						onclick={() => (mobileMenuOpen = false)}
						class="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-[15px] font-medium text-teal hover:bg-teal-subtle"
					>
						<HeartHandshake class="size-4 shrink-0" aria-hidden="true" />
						<span>Butuh bantuan sekarang?</span>
					</a>
				</nav>
			{/if}
		</div>
	</div>

	<main class="relative z-10 flex-1">
		<!-- 2. Editorial Hero (50/50 split di desktop, stacked di mobile, container sejajar navbar) -->
		<section
			aria-label="Pengenalan Mindscape"
			class="mx-auto grid w-full max-w-[1200px] grid-cols-1 items-start gap-8 px-4 pt-6 pb-8 md:px-10 md:pt-10 md:pb-10 lg:grid-cols-2 lg:items-center lg:gap-10"
		>
			<!-- Kiri (50%) -->
			<div class="flex flex-col gap-5 lg:pr-4" use:reveal={{ y: 10 }}>
				<div>
					<Eyebrow tone="teal">Wellbeing digital · Privasi lebih dulu</Eyebrow>
				</div>

				<h1
					class="font-display text-[34px] leading-[1.14] font-semibold tracking-[-0.02em] text-balance text-heading sm:text-[46px] lg:text-[56px] lg:leading-[1.08]"
				>
					Pahami ritme kerjamu, sebelum <AccentText tone="ocean">burnout</AccentText> datang.
				</h1>

				<p
					class="max-w-[48ch] text-[15px] leading-[24px] text-pretty text-ink-2 md:text-[17px] md:leading-[27px]"
				>
					<span class="hidden md:inline">
						Stres dan burnout sering baru disadari saat sudah parah. Mindscape mendeteksi perubahan
						ritme kerjamu sejak dini tanpa merekam isi ketikan—mendukung SDG 3: Kehidupan Sehat dan
						Sejahtera.
					</span>
					<button
						type="button"
						onclick={() => (heroDescExpanded = !heroDescExpanded)}
						aria-expanded={heroDescExpanded}
						class="block w-full cursor-pointer rounded-sm text-left text-pretty transition-opacity active:opacity-85 md:hidden"
					>
						Stres dan burnout sering baru disadari saat sudah parah.
						{#if heroDescExpanded}
							Mindscape mendeteksi perubahan ritme kerjamu sejak dini tanpa merekam isi
							ketikan—mendukung SDG 3: Kehidupan Sehat dan Sejahtera.
							<span
								class="font-medium whitespace-nowrap text-ocean-action underline decoration-ocean/40 underline-offset-4"
							>
								Ringkas
							</span>
						{:else}
							<span
								class="font-medium whitespace-nowrap text-ocean-action underline decoration-ocean/40 underline-offset-4"
							>
								Selengkapnya
							</span>
						{/if}
					</button>
				</p>

				<!-- CTA Utama & Sekunder + microcopy privasi ala Stitch -->
				<div class="flex flex-col gap-2.5 pt-1 md:gap-4">
					<div
						class="flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center md:gap-4"
					>
						{#if hasSession}
							<Button
								href={resolve('/app')}
								variant="deep"
								shape="pill"
								size="xl"
								class="group w-full py-3.5 sm:w-auto"
							>
								<span>Buka Dashboard</span>
								<ArrowRight
									class="size-4 transition-transform duration-[var(--dur-state)] group-hover:translate-x-0.5"
									aria-hidden="true"
								/>
							</Button>
						{:else}
							<Button
								variant="deep"
								shape="pill"
								size="xl"
								loading={startingDemo}
								onclick={enterDemo}
								class="group w-full py-3.5 sm:w-auto"
							>
								<span>{startingDemo ? 'Menyiapkan Demo…' : 'Coba Demo · Data 30 Hari'}</span>
								{#if !startingDemo}
									<ArrowRight
										class="size-4 transition-transform duration-[var(--dur-state)] group-hover:translate-x-0.5"
										aria-hidden="true"
									/>
								{/if}
							</Button>

							<Button
								href={resolve('/masuk') + '?tab=daftar'}
								variant="outline"
								shape="pill"
								size="xl"
								class="w-full py-3.5 sm:w-auto"
							>
								Daftar Akun
							</Button>
						{/if}
					</div>

					<p
						class="font-metric pt-0.5 text-center text-[12px] leading-[18px] text-ink-2 sm:pt-0 sm:text-left"
					>
						Tanpa instalasi · Isi ketikan tidak pernah direkam · SDG 3
					</p>
				</div>
			</div>

			<!-- Kanan (50%): Kartu Preview Gelap + Grafik 14 Hari + Kartu "Kenapa saya bilang ini?" -->
			<div class="relative flex flex-col" use:reveal={{ delay: 0.1, y: 12 }}>
				<DeepPanel
					as="article"
					radius={20}
					aria-label="Contoh tampilan skor stres dan tren 14 hari terakhir"
					class="p-4 sm:p-5 sm:pb-8"
				>
					<div class="relative z-10 flex flex-col gap-3">
						<!-- Baris atas ringkas -->
						<div class="flex items-center justify-between gap-2">
							<Eyebrow tone="teal" onDeep class="px-2.5 py-0.5 text-[12px]">
								Skor stres · Hari ini
							</Eyebrow>
							<span class="text-[12px] font-medium text-on-deep-2/80 select-none">Contoh data</span>
						</div>

						<!-- Baris skor stres + status ringkas -->
						<div class="flex flex-wrap items-end justify-between gap-2">
							<div class="flex items-baseline gap-1.5">
								<CountUp
									value={72}
									duration={1.1}
									class="font-metric text-[42px] leading-none font-semibold text-on-deep sm:text-[48px]"
								/>
								<span class="font-metric text-[14px] text-on-deep-2">/ 100</span>
							</div>

							<span
								class="inline-flex items-center rounded-full border border-[var(--deep-badge-amber-border)] bg-[var(--deep-badge-amber-bg)] px-3 py-1 text-[13px] leading-5 font-medium text-[var(--deep-badge-amber-ink)]"
							>
								Waspada ringan
							</span>
						</div>

						<!-- Grafik gelombang inline SVG 14 hari terakhir -->
						<WaveArt variant="hero" />
					</div>
				</DeepPanel>

				<!-- Kartu Penjelasan Menumpuk (langsung terbaca tanpa perlu diklik) -->
				<aside
					aria-label="Kenapa saya bilang ini?"
					class="relative z-20 mt-2.5 flex flex-col gap-2.5 rounded-[16px] border border-border bg-surface p-3.5 shadow-lift sm:mx-4 sm:-mt-5 sm:p-4"
				>
					<span class="text-[13px] font-semibold text-heading">Kenapa saya bilang ini?</span>

					<div class="grid grid-cols-2 gap-3 sm:gap-4">
						{#each explainerBars as item (item.id)}
							<div class="flex flex-col gap-1">
								<div class="flex items-baseline justify-between gap-2">
									<span class="text-[12px] leading-tight font-medium text-ink-2">{item.label}</span>
									<span
										class="font-metric text-[13px] leading-tight font-semibold whitespace-nowrap text-heading"
									>
										{item.value}
									</span>
								</div>

								<div class="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
									<div
										class="h-full rounded-full transition-all duration-500 ease-out {item.barClass}"
										style="width: {item.pct}%"
									></div>
								</div>

								<span class="font-metric text-[11px] leading-tight text-ink-3">
									{item.baseline}
								</span>
							</div>
						{/each}
					</div>
				</aside>
			</div>
		</section>

		<!-- 3. Editorial Story Strip ("Bagaimana Mindscape bekerja") -->
		<section
			id="cara-kerja"
			aria-label="Bagaimana Mindscape bekerja"
			class="mx-auto flex max-w-[1200px] scroll-mt-20 flex-col gap-4 px-4 pt-0 pb-8 md:gap-5 md:px-10 md:pb-10"
		>
			<div class="flex flex-col gap-1" use:reveal={{ y: 8 }}>
				<span class="text-[14px] font-semibold text-ocean-action">Cara kerja</span>
				<h2 class="font-display text-headline-lg font-medium text-heading">
					Bagaimana Mindscape bekerja
				</h2>
			</div>

			<div
				class="grid grid-cols-1 items-stretch gap-3.5 md:grid-cols-3 md:gap-6"
				use:revealGroup={{ gap: 0.09 }}
			>
				<!-- Card 1: 01 · Baca ritme tanpa mengintip -->
				<div data-item class="flex">
					<Card
						as="article"
						id="privasi"
						interactive
						padding="none"
						class="flex flex-1 scroll-mt-20 flex-col justify-between gap-4 rounded-[16px] p-4 md:gap-6 md:p-6"
					>
						<div
							class="flex flex-col gap-2.5 rounded-[12px] border border-border bg-canvas p-3 sm:gap-3 sm:p-4"
						>
							<div class="flex items-center justify-between gap-2">
								<span
									class="font-metric inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[12px] leading-none text-teal"
								>
									<Lock class="size-3.5 shrink-0" aria-hidden="true" />
									Isi teks terkunci lokal
								</span>
								<span class="font-metric text-[12px] leading-none text-ink-2">6,0 jam</span>
							</div>

							<div
								class="flex h-10 items-end justify-between gap-1.5 px-1 pt-1 sm:h-12 sm:pt-2"
								aria-hidden="true"
							>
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
								Hanya menghitung waktu di Mindscape, durasi jeda, dan perpindahan tab sebagai
								agregat—isi ketikan dan URL tidak pernah direkam.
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
						<div
							class="flex flex-col gap-2 rounded-[12px] border border-border bg-canvas p-3 sm:p-4"
						>
							<div class="flex items-center justify-between gap-2">
								<span class="font-metric text-[12px] leading-none text-ink-2">Proyeksi 7 hari</span>
								<span
									class="font-metric inline-flex items-center rounded-full border border-amber bg-amber-tint px-2.5 py-0.5 text-[12px] leading-none text-amber-ink"
								>
									Drift +4 hari
								</span>
							</div>

							<svg
								viewBox="0 0 260 64"
								class="h-12 w-full sm:h-14"
								role="img"
								aria-label="Kurva proyeksi beban 7 hari meningkat dari baseline menuju puncak waspada"
							>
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
								<circle
									cx="250"
									cy="14"
									r="8"
									fill="#F59E0B"
									fill-opacity="0.2"
									class="anim-tide-dot"
								/>
								<circle
									cx="250"
									cy="14"
									r="4"
									fill="var(--amber-tint)"
									stroke="var(--amber)"
									stroke-width="2"
								/>
							</svg>
						</div>

						<div class="flex flex-col gap-1">
							<h3 class="font-display text-headline-md font-medium text-heading">
								02 · Deteksi &amp; prediksi 7 hari
							</h3>
							<p class="text-[15px] leading-[23px] text-pretty text-ink-2">
								Membandingkan hari ini dengan baseline pribadimu untuk menangkap pergeseran
								kelelahan lebih awal sebelum burnout terjadi.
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
						<div
							class="flex flex-col gap-2.5 rounded-[12px] border border-border bg-canvas p-3 sm:gap-3 sm:p-4"
						>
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
								“Waktu di Mindscape naik setelah pukul 20:00 — jeda 10 menit bisa membantu.”
							</p>

							{#if coachWhyOpen}
								<p
									id="landing-coach-why"
									class="anim-fade-up rounded-[8px] border border-border bg-surface px-2.5 py-2 font-metric text-[11px] leading-[17px] text-ink-2"
								>
									Tidur dan waktu layar berubah dibanding biasanya. Jeda singkat membantu ritme
									kembali stabil.
								</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1">
							<h3 class="font-display text-headline-md font-medium text-heading">
								03 · Saran yang bisa dijelaskan
							</h3>
							<p class="text-[15px] leading-[23px] text-pretty text-ink-2">
								Setiap rekomendasi disertai angka pemicu yang transparan dan tingkat keyakinan data,
								mendukung SDG 3: Kehidupan Sehat dan Sejahtera.
							</p>
						</div>
					</Card>
				</div>
			</div>
		</section>
	</main>

	<!-- 4. Quiet Editorial Footer (ringkas ala Stitch) -->
	<footer class="w-full border-t border-border bg-surface text-ink">
		<div class="mx-auto flex max-w-[1200px] flex-col gap-5 px-5 py-7 md:px-10 md:py-8">
			<div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
				<BrandMark
					href="/"
					class="w-fit [&>span]:text-[17px] [&>span]:font-semibold [&>span]:text-heading"
				/>
				<nav
					aria-label="Tautan footer"
					class="flex flex-col gap-2.5 text-[13px] font-medium text-ink-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2"
				>
					<div class="flex flex-wrap items-center gap-x-5 gap-y-1.5">
						<a
							href="#cara-kerja"
							class="inline-flex py-1 transition-colors duration-[var(--dur-state)] hover:text-heading"
						>
							Cara Kerja
						</a>
						<a
							href={resolve('/tentang')}
							class="inline-flex py-1 transition-colors duration-[var(--dur-state)] hover:text-heading"
						>
							Tentang
						</a>
						<a
							href={resolve('/masuk?next=%2Fapp%2Fprivasi')}
							class="inline-flex py-1 transition-colors duration-[var(--dur-state)] hover:text-heading"
						>
							Pusat Privasi
						</a>
					</div>
					<a
						href={resolve('/bantuan')}
						class="inline-flex w-fit items-center gap-1.5 py-1 text-teal underline-offset-4 transition-colors hover:underline sm:border-l sm:border-border sm:pl-6"
					>
						<span>{SAFETY_HOTLINE.shortName}</span>
						<span class="font-metric">{SAFETY_HOTLINE.numberDisplay}</span>
					</a>
				</nav>
			</div>

			<div
				class="flex flex-col gap-2 border-t border-border pt-4 text-xs leading-relaxed text-ink-3 md:flex-row md:items-center md:justify-between md:gap-x-6"
			>
				<p class="text-ink-2">{NON_DIAGNOSIS_DISCLAIMER}</p>
				<p class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
					<span>© <span class="font-metric">{new Date().getFullYear()}</span> Mindscape</span>
					<span aria-hidden="true">·</span>
					<span>{TEAM.displayName}</span>
					<span aria-hidden="true">·</span>
					<span class="whitespace-nowrap">UU PDP</span>
					<span aria-hidden="true">·</span>
					<span class="whitespace-nowrap">SDG 3</span>
				</p>
			</div>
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
