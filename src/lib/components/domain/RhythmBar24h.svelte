<script lang="ts">
	import { onMount } from 'svelte';
	import { ChevronDown, Clock3, ArrowLeftRight, CheckCircle2, Gauge } from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Card from '#lib/components/ui/Card.svelte';
	import { DURATION, motionSafe, prefersReducedMotion } from '#lib/utils/motion.js';
	import { formatProductiveHuman } from '#lib/stores/productiveTime.svelte.js';
	import type { HourBlock } from '#lib/mock/features.js';

	type Props = {
		hours: HourBlock[];
		subtitle?: string;
		defaultHour?: number;
		sourceBadge?: string;
		class?: string;
	};

	let {
		hours,
		subtitle = 'Skor fokus per jam dihitung dari durasi aktif nyata, stabilitas pindah tab, dan sesi Focus Room tuntas.',
		defaultHour,
		sourceBadge = 'Skor 45% aktif · 35% stabil · 20% sesi',
		class: className = ''
	}: Props = $props();

	let range = $state<'aktif' | 'penuh'>('aktif');
	let selectedHour = $state<number>(10);
	let userPickedHour = $state<boolean>(false);
	let drawerOpen = $state(true);
	let mounted = $state(false);

	onMount(() => {
		if (defaultHour !== undefined) {
			selectedHour = defaultHour;
			if (defaultHour < 6) {
				range = 'penuh';
			}
		}
		if (prefersReducedMotion()) {
			mounted = true;
			return;
		}
		const id = requestAnimationFrame(() => {
			mounted = true;
		});
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		if (!userPickedHour && defaultHour !== undefined) {
			selectedHour = defaultHour;
		}
	});

	const visibleHours = $derived(range === 'aktif' ? hours.filter((h) => h.hour >= 6 && h.hour <= 23) : hours);

	const active = $derived(
		visibleHours.find((h) => h.hour === selectedHour) ??
			visibleHours.find((h) => h.score > 0) ??
			visibleHours.find((h) => h.hour === 10) ??
			visibleHours[0]
	);

	const activeIndex = $derived(visibleHours.findIndex((h) => h.hour === active?.hour));

	function formatHourRangeLabel(zone: HourBlock['zone']): string {
		const matched = hours.filter((h) => h.zone === zone).map((h) => h.hour);
		if (matched.length === 0) return '';
		const first = String(matched[0]).padStart(2, '0');
		const last = String(matched[matched.length - 1]).padStart(2, '0');
		return first === last ? ` (${first}:00)` : ` (${first}–${last})`;
	}

	const peakLegendSuffix = $derived(formatHourRangeLabel('emas'));
	const slumpLegendSuffix = $derived(formatHourRangeLabel('lesu'));

	const zoneLabel: Record<HourBlock['zone'], string> = {
		emas: 'Jam produktif',
		stabil: 'Normal / stabil',
		lesu: 'Jam lesu',
		istirahat: 'Belum ada aktivitas'
	};

	function pickHour(hour: number) {
		userPickedHour = true;
		selectedHour = hour;
	}

	function barClasses(zone: HourBlock['zone'], isSelected: boolean): string {
		const ring = isSelected ? 'ring-2 ring-ocean/40 scale-x-105' : 'opacity-90 hover:opacity-100';
		if (zone === 'emas') {
			return `bg-ocean shadow-[0_6px_14px_-4px_rgba(2,132,199,0.45)] ${ring}`;
		}
		if (zone === 'lesu') {
			return `bg-amber shadow-[0_4px_10px_-3px_rgba(217,119,6,0.4)] ${ring}`;
		}
		if (zone === 'stabil') {
			return `bg-border-strong ${ring}`;
		}
		return `bg-border ${ring}`;
	}

	function labelColor(zone: HourBlock['zone'], isSelected: boolean): string {
		if (isSelected) return 'font-semibold text-heading';
		if (zone === 'emas') return 'font-semibold text-heading';
		if (zone === 'lesu') return 'font-semibold text-amber-ink';
		return 'text-ink-3';
	}

	function handleKeydown(e: KeyboardEvent, idx: number) {
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			const next = visibleHours[Math.min(visibleHours.length - 1, idx + 1)];
			if (next) pickHour(next.hour);
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			const prev = visibleHours[Math.max(0, idx - 1)];
			if (prev) pickHour(prev.hour);
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			const current = visibleHours[idx];
			if (current) pickHour(current.hour);
		}
	}

	// Hitung posisi horizontal tooltip (%) agar selalu tetap di dalam wadah.
	const tooltipLeftPct = $derived.by(() => {
		if (visibleHours.length <= 1 || activeIndex < 0) return 50;
		const raw = ((activeIndex + 0.5) / visibleHours.length) * 100;
		return Math.max(14, Math.min(86, raw));
	});
</script>

<Card padding="lg" class="flex flex-col gap-6 rounded-2xl {className}">
	<!-- Header + Legend + Toggle 06–23 / 24 jam -->
	<div class="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
		<div class="min-w-0 space-y-0.5">
			<h2 class="font-display text-headline-md font-medium text-heading">
				Peta ritme fokus harian ({range === 'aktif' ? '06:00 – 23:00' : '00:00 – 23:00'})
			</h2>
			<p class="text-xs text-ink-2">
				{subtitle}
			</p>
		</div>

		<div class="flex shrink-0 flex-wrap items-center gap-3">
			<div class="flex flex-wrap items-center gap-3 text-xs font-medium whitespace-nowrap text-ink-2">
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2.5 rounded-full bg-ocean"></span>
					Jam emas{peakLegendSuffix}
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2.5 rounded-full bg-border-strong"></span>
					Normal
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2.5 rounded-full bg-amber"></span>
					Jam lesu{slumpLegendSuffix}
				</span>
			</div>

			<div
				role="tablist"
				aria-label="Rentang jam peta ritme"
				class="inline-flex shrink-0 rounded-full border border-border bg-canvas p-0.5 text-xs"
			>
				<button
					type="button"
					role="tab"
					aria-selected={range === 'aktif'}
					onclick={() => (range = 'aktif')}
					class="rounded-full px-3 py-1 font-medium transition-colors duration-[var(--dur-state)] {range === 'aktif'
						? 'bg-surface text-heading shadow-soft'
						: 'text-ink-2 hover:text-ink'}"
				>
					06–23
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={range === 'penuh'}
					onclick={() => (range = 'penuh')}
					class="rounded-full px-3 py-1 font-medium transition-colors duration-[var(--dur-state)] {range === 'penuh'
						? 'bg-surface text-heading shadow-soft'
						: 'text-ink-2 hover:text-ink'}"
				>
					24 jam
				</button>
			</div>
		</div>
	</div>

	<!-- Interactive Bar Chart Stage with Floating Deep Tooltip -->
	<div class="relative overflow-x-auto pb-1">
		<div class="relative min-w-[540px] pt-12">
			{#if active}
				<div
					class="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-full border border-[var(--deep-border)] bg-deep px-3.5 py-1.5 font-metric text-xs leading-none whitespace-nowrap text-on-deep shadow-deep transition-all duration-[var(--dur-drawer)] ease-[var(--ease-drawer)]"
					style="left: {tooltipLeftPct}%"
				>
					{active.label}:00 · Skor {active.score}/100 · {zoneLabel[active.zone]}
				</div>
			{/if}

			<div
				class="grid items-end gap-1.5 sm:gap-2"
				style="grid-template-columns: repeat({visibleHours.length}, minmax(0, 1fr));"
				role="group"
				aria-label="Grafik batang ritme fokus per jam"
			>
				{#each visibleHours as h, idx (h.hour)}
					{@const isSelected = active?.hour === h.hour}
					{@const heightPct = h.score > 0 ? Math.max(14, h.score) : 8}
					<button
						type="button"
						aria-label="Pukul {h.label}:00, skor fokus {h.score}, {zoneLabel[h.zone]}"
						aria-pressed={isSelected}
						onmouseenter={() => pickHour(h.hour)}
						onfocus={() => pickHour(h.hour)}
						onclick={() => pickHour(h.hour)}
						onkeydown={(e) => handleKeydown(e, idx)}
						class="group flex flex-col items-center gap-2 rounded-lg py-1 focus-visible:outline-ocean"
					>
						<span class="flex h-28 w-full items-end justify-center">
							<span
								class="w-3/4 rounded-t-lg rounded-b-sm transition-all duration-500 ease-[var(--ease-drawer)] {barClasses(
									h.zone,
									isSelected
								)}"
								style="height: {mounted ? heightPct : 8}%; transition-delay: {Math.min(idx * 18, 280)}ms;"
							></span>
						</span>
						<span class="font-metric text-[11px] sm:text-xs {labelColor(h.zone, isSelected)}">
							{h.label}
						</span>
					</button>
				{/each}
			</div>
		</div>
	</div>

	<!-- Detail Statistik Jam Terpilih (Desktop & Mobile) -->
	{#if active}
		{@const activeSec = active.activeSeconds ?? 0}
		{@const switches = active.tabSwitches ?? 0}
		{@const doneSessions = active.completedSessions ?? 0}
		<div class="grid grid-cols-2 gap-3 rounded-xl border border-border bg-subtle/60 p-3.5 text-xs sm:grid-cols-4">
			<div class="flex items-start gap-2">
				<Gauge class="mt-0.5 size-4 shrink-0 text-ocean" aria-hidden="true" />
				<div class="min-w-0">
					<p class="text-[11px] text-ink-3">
						Pukul {active.label}:00–{String((active.hour + 1) % 24).padStart(2, '0')}:00
					</p>
					<p class="font-metric text-sm font-semibold text-heading">
						{active.score}/100
						<span class="font-sans text-[11px] font-medium text-ink-2">· {zoneLabel[active.zone]}</span>
					</p>
				</div>
			</div>

			<div class="flex items-start gap-2">
				<Clock3 class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
				<div class="min-w-0">
					<p class="text-[11px] text-ink-3">Durasi aktif nyata</p>
					<p class="font-metric text-sm font-semibold text-heading">
						{activeSec > 0 ? formatProductiveHuman(activeSec) : 'Belum ada'}
					</p>
				</div>
			</div>

			<div class="flex items-start gap-2">
				<ArrowLeftRight class="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden="true" />
				<div class="min-w-0">
					<p class="text-[11px] text-ink-3">Pindah tab</p>
					<p class="font-metric text-sm font-semibold text-heading">
						{switches}x
						<span class="font-sans text-[11px] font-medium text-ink-2">
							{switches <= 1 ? '· Terjaga' : switches <= 3 ? '· Sedang' : '· Sering'}
						</span>
					</p>
				</div>
			</div>

			<div class="flex items-start gap-2">
				<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-ocean" aria-hidden="true" />
				<div class="min-w-0">
					<p class="text-[11px] text-ink-3">Sesi Focus Room</p>
					<p class="font-metric text-sm font-semibold text-heading">
						{doneSessions} selesai
					</p>
				</div>
			</div>
		</div>
	{/if}

	<!-- Stitch Expandable Footer Drawer -->
	<div class="rounded-xl border border-border bg-canvas px-4 py-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<button
				type="button"
				aria-expanded={drawerOpen}
				aria-controls="dna-drawer-body"
				onclick={() => (drawerOpen = !drawerOpen)}
				class="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ocean transition-colors hover:text-heading"
			>
				<span>Bagaimana poin fokus dihitung?</span>
				<ChevronDown
					class="size-4 transition-transform duration-[var(--dur-drawer)] {drawerOpen ? 'rotate-180' : ''}"
					aria-hidden="true"
				/>
			</button>
			<span class="font-metric text-xs text-ink-2">{sourceBadge}</span>
		</div>

		{#if drawerOpen}
			<div
				id="dna-drawer-body"
				transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
				class="space-y-2 pt-2 text-xs leading-relaxed text-ink-2 sm:text-sm"
			>
				<p>
					Skor fokus <span class="font-metric font-medium text-heading">0–100</span> per jam tidak hanya menghitung lama tab terbuka,
					melainkan gabungan <span class="font-metric font-medium text-heading">45%</span> durasi aktif nyata (ada interaksi &lt; 2 mnt, target 45 mnt/jam),
					<span class="font-metric font-medium text-heading">35%</span> stabilitas fokus (minim pindah tab), dan
					<span class="font-metric font-medium text-heading">20%</span> bonus penyelesaian sesi Focus Room.
				</p>
				<p class="font-metric text-xs text-ink-3">
					Zona otomatis: ≥ 75 Jam produktif · 45–74 Normal · 1–44 Jam lesu · 0 Belum ada aktivitas.
				</p>
			</div>
		{/if}
	</div>

	<table class="sr-only">
		<caption>Peta ritme fokus 24 jam</caption>
		<thead>
			<tr>
				<th>Jam</th>
				<th>Skor fokus</th>
				<th>Zona</th>
			</tr>
		</thead>
		<tbody>
			{#each hours as h (h.hour)}
				<tr>
					<td>{h.label}:00</td>
					<td>{h.score}</td>
					<td>{zoneLabel[h.zone]}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Card>
