<script lang="ts">
	import { Sprout, Check, ArrowRight, CalendarCheck2, Laptop } from '@lucide/svelte';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import ConfidenceBadge from '#lib/components/domain/ConfidenceBadge.svelte';
	import RhythmBar24h from '#lib/components/domain/RhythmBar24h.svelte';
	import HourHeatStrip from '#lib/components/domain/HourHeatStrip.svelte';
	import { TODAY_SUMMARY } from '#lib/mock/demo.js';
	import {
		FOCUS_DNA_HOURS,
		FOCUS_DNA_SCHEDULE,
		DEFAULT_SCHEDULE_UNDER_5_DAYS,
		type ScheduleSlot
	} from '#lib/mock/features.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import {
		productiveTime,
		formatDateShortId,
		formatProductiveHuman
	} from '#lib/stores/productiveTime.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal, revealGroup } from '#lib/utils/reveal.js';

	const qaState = $derived(page.url.searchParams.get('state'));
	const isUnder5Days = $derived(qaState === 'learning' || baselineStatus.activeDays < 5);
	const schedule = $derived(isUnder5Days ? DEFAULT_SCHEDULE_UNDER_5_DAYS : FOCUS_DNA_SCHEDULE);

	let acceptedTimes = $state<string[]>([]);
	let rhythmMode = $state<'live' | 'baseline'>('live');
	const currentHour = new Date().getHours();

	const displayedHours = $derived(
		rhythmMode === 'live' ? productiveTime.todayHourlyBlocks : FOCUS_DNA_HOURS
	);

	const allAccepted = $derived(
		schedule.length > 0 && schedule.every((slot) => acceptedTimes.includes(slot.time))
	);

	function toggleSlot(time: string) {
		if (acceptedTimes.includes(time)) {
			acceptedTimes = acceptedTimes.filter((t) => t !== time);
		} else {
			acceptedTimes = [...acceptedTimes, time];
			toast.push(`Slot ${time} ditambahkan ke jadwal Focus Room.`, 'teal');
		}
	}

	function acceptAll() {
		acceptedTimes = schedule.map((s) => s.time);
		toast.push('Semua usulan jadwal masuk ke daftar tugas Focus Room.', 'teal');
	}

	function rowAccent(type: ScheduleSlot['type']): string {
		if (type === 'berat') return 'border-l-teal';
		if (type === 'jeda') return 'border-l-amber';
		return 'border-l-border-strong';
	}

	function pillTone(type: ScheduleSlot['type']): 'teal' | 'neutral' | 'amber' {
		if (type === 'berat') return 'teal';
		if (type === 'jeda') return 'amber';
		return 'neutral';
	}

	function badgeLabel(type: ScheduleSlot['type']): string {
		if (type === 'berat') return 'Jam Produktif · Tugas Berat';
		if (type === 'jeda') return 'Jeda & Pemulihan';
		return 'Normal · Tugas Ringan';
	}
</script>

<svelte:head>
	<title>Focus DNA · Mindscape</title>
</svelte:head>

<div class="space-y-7">
	<!-- Switcher Analitik di mobile (bottom nav menggabungkan Focus DNA & Prediksi) -->
	<div class="grid grid-cols-2 gap-1 rounded-full border border-border bg-subtle p-1 sm:hidden">
		<a
			href="/app/focus-dna"
			aria-current="page"
			class="flex min-h-10 items-center justify-center rounded-full bg-surface text-sm font-semibold text-heading shadow-soft"
		>
			Focus DNA
		</a>
		<a
			href="/app/prediksi"
			class="flex min-h-10 items-center justify-center rounded-full text-sm font-semibold text-ink-2 hover:text-ink"
		>
			Prediksi 7 Hari
		</a>
	</div>

	<!-- 1. Editorial Header -->
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div class="space-y-1">
			<h1 class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[36px] sm:leading-[42px]">
				<AccentText>Focus DNA</AccentText> Pribadimu
			</h1>
			<p class="max-w-2xl text-sm text-ink-2">
				Pola jam fokus terbaikmu berdasarkan riwayat sesi di Focus Room — bukan jadwal generik untuk semua orang.
			</p>
		</div>

		<ConfidenceBadge
			level={isUnder5Days ? 'rendah' : TODAY_SUMMARY.confidence}
			days={isUnder5Days ? Math.min(baselineStatus.activeDays, 3) : TODAY_SUMMARY.activeDays}
		/>
	</header>

	{#if isUnder5Days}
		<div use:reveal>
			<Card tone="subtle" padding="lg" class="space-y-4 rounded-[20px]">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<Pill tone="ocean" icon={Sprout}>Data aktif kurang dari 5 hari</Pill>
				<span class="font-metric text-xs text-ink-2">
					{Math.min(baselineStatus.activeDays, 3)} / 5 hari aktif
				</span>
			</div>
			<h2 class="font-display text-headline-md font-medium text-heading">
				Focus DNA sedang mempelajari ritme harianmu
			</h2>
			<p class="max-w-2xl text-sm leading-relaxed text-ink-2">
				Focus DNA membutuhkan minimal <strong class="font-metric text-heading">5 hari aktif</strong> untuk menemukan jam
				produktif dan jam lesu personalmu. Sementara itu, kamu bisa memakai panduan jadwal awal di bawah ini.
			</p>
			<div class="h-2 w-full max-w-md overflow-hidden rounded-full bg-border">
				<div class="h-full rounded-full bg-ocean transition-all duration-500" style="width: 60%"></div>
			</div>
			<div class="pt-1">
				<Button href="/app/focus" variant="deep" shape="pill" icon={ArrowRight}>Mulai sesi Focus Room</Button>
			</div>
			</Card>
		</div>
	{:else}
		<!-- 2. Top Deep Ocean Anchor Strip (Stitch 1:1 3-column split + WaveArt) -->
		<div use:reveal>
			<DeepPanel
				as="section"
				aria-label="Ringkasan Focus DNA"
				class="grid grid-cols-1 divide-y divide-white/15 md:grid-cols-3 md:divide-x md:divide-y-0"
			>
			<WaveArt variant="strip" marker={{ x: 960, y: 48 }} class="opacity-85" />

			<div class="relative z-10 flex flex-col gap-2 p-6 sm:p-7">
				<span class="font-metric inline-flex items-center gap-2 text-[12px] leading-none tracking-wider text-on-deep-2 uppercase">
					<span class="relative flex size-2" aria-hidden="true">
						<span class="absolute inline-flex size-full animate-ping rounded-full bg-[#5EEAD4] opacity-75 motion-reduce:animate-none"></span>
						<span class="relative inline-flex size-2 rounded-full bg-[#5EEAD4]"></span>
					</span>
					WAKTU FOKUS HARI INI
				</span>
				<span class="font-metric text-[26px] leading-[32px] font-medium text-on-deep sm:text-[28px] sm:leading-[34px]">
					{productiveTime.todayTimerDisplay}
				</span>
				<span class="text-xs font-medium text-[#5EEAD4]">
					Aktif nyata {productiveTime.todayActiveHumanDisplay} ({productiveTime.todayFocusRatioPct}%) · Sesi ke-{productiveTime.todaySessions}
				</span>
			</div>

			<div class="relative z-10 flex flex-col gap-2 p-6 sm:p-7">
				<span class="font-metric text-[12px] leading-none tracking-wider text-on-deep-2 uppercase">
					RATA-RATA SKOR FOKUS
				</span>
				<span class="font-metric text-[26px] leading-[32px] font-medium text-on-deep sm:text-[28px] sm:leading-[34px]">
					{productiveTime.todayAverageScore > 0 ? `${productiveTime.todayAverageScore}/100` : '—'}
				</span>
				<span class="text-xs font-medium text-on-deep-2">
					{productiveTime.todayCompletedSessions} sesi Focus Room tuntas · {productiveTime.todayActiveHourCount} jam aktif hari ini
				</span>
			</div>

			<div class="relative z-10 flex flex-col gap-2 p-6 sm:p-7">
				<span class="font-metric text-[12px] leading-none tracking-wider text-on-deep-2 uppercase">
					LAJU PINDAH TAB
				</span>
				<span class="font-metric text-[26px] leading-[32px] font-medium text-on-deep sm:text-[28px] sm:leading-[34px]">
					{productiveTime.todayTabSwitches}x hari ini
				</span>
				<span class="text-xs font-medium text-[#FDE68A]">
					{#if productiveTime.todayTabSwitches <= 3}
						Fokus terjaga · Jam rawan lesu {TODAY_SUMMARY.slumpWindow}
					{:else}
						Distraksi meningkat · Alihkan ke tugas ringan atau jeda 5 mnt
					{/if}
				</span>
			</div>
			</DeepPanel>
		</div>

		<!-- Rekap Jam Produktif Harian (berlanjut jika dibuka lagi di hari yang sama, pisah otomatis saat ganti hari) -->
		<div use:reveal={{ delay: 0.03 }}>
			<Card padding="md" class="flex flex-col gap-3 rounded-2xl">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						<Laptop class="size-4 text-teal" aria-hidden="true" />
						<h2 class="text-sm font-semibold text-heading">Catatan Jam Produktif Harian</h2>
					</div>
					<span class="text-xs text-ink-3">
						Aktif sejak masuk hingga tab ditutup · Otomatis terpisah per tanggal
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
								{isToday ? productiveTime.todayTimerDisplay : formatProductiveHuman(day.totalSeconds)}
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
						class="rounded-full px-3 py-1 font-semibold transition-colors duration-[var(--dur-state)] {rhythmMode === 'live'
							? 'bg-ocean text-on-ocean-action'
							: 'text-ink-2 hover:text-heading'}"
					>
						Hari ini (Live)
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={rhythmMode === 'baseline'}
						onclick={() => (rhythmMode = 'baseline')}
						class="rounded-full px-3 py-1 font-semibold transition-colors duration-[var(--dur-state)] {rhythmMode === 'baseline'
							? 'bg-ocean text-on-ocean-action'
							: 'text-ink-2 hover:text-heading'}"
					>
						Pola Baseline
					</button>
				</div>
			</div>

			<RhythmBar24h
				hours={displayedHours}
				defaultHour={rhythmMode === 'live' ? currentHour : 10}
				sourceBadge={rhythmMode === 'live' ? 'Live · 45% aktif · 35% stabil · 20% sesi' : 'Baseline 7 hari · K-Means k=3'}
			/>
		</div>

		<!-- 4. Pita Intensitas Jam Aktif -->
		<div use:reveal={{ delay: 0.08 }}>
			<Card padding="lg" class="rounded-2xl">
				<HourHeatStrip hours={displayedHours} />
			</Card>
		</div>
	{/if}

	<!-- 5. Bottom Tactile Card: Usulan jadwal tugas hari ini (Stitch editorial timeline) -->
	<div use:reveal={{ delay: 0.1 }}>
		<Card padding="lg" class="flex flex-col gap-5 rounded-2xl">
		<div class="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="space-y-0.5">
				<h2 class="font-display text-headline-md font-medium text-heading">
					{isUnder5Days ? 'Jadwal awal sementara hari ini' : 'Usulan jadwal tugas hari ini'}
				</h2>
				<p class="text-xs text-ink-2">
					{isUnder5Days
						? 'Panduan ritme umum sambil menunggu 5 hari data Focus DNA pribadimu.'
						: 'Disusun otomatis menyesuaikan Jam Produktif dan Jam Rawan Lesumu.'}
				</p>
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
			{#each schedule as slot (slot.time)}
				{@const accepted = acceptedTimes.includes(slot.time)}
				<li
					data-item
					class="grid grid-cols-1 items-center gap-3 rounded-xl border border-border border-l-4 bg-canvas p-4 transition-colors duration-[var(--dur-state)] hover:border-border-strong md:grid-cols-12 {rowAccent(
						slot.type
					)}"
				>
					<div class="font-metric text-sm font-semibold {slot.type === 'jeda' ? 'text-amber-ink' : 'text-heading'} md:col-span-2">
						{slot.time}
					</div>

					<div class="md:col-span-3">
						<Pill tone={pillTone(slot.type)}>{badgeLabel(slot.type)}</Pill>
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
