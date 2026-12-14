<script lang="ts">
	import { onMount } from 'svelte';
	import { ChevronDown } from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Card from '#lib/components/ui/Card.svelte';
	import { DURATION, motionSafe, prefersReducedMotion } from '#lib/utils/motion.js';
	import type { HourBlock } from '#lib/mock/features.js';

	type Props = {
		hours: HourBlock[];
		class?: string;
	};

	let { hours, class: className = '' }: Props = $props();

	let range = $state<'aktif' | 'penuh'>('aktif');
	let selectedHour = $state<number>(10);
	let drawerOpen = $state(true);
	let mounted = $state(false);

	onMount(() => {
		if (prefersReducedMotion()) {
			mounted = true;
			return;
		}
		const id = requestAnimationFrame(() => {
			mounted = true;
		});
		return () => cancelAnimationFrame(id);
	});

	const visibleHours = $derived(range === 'aktif' ? hours.filter((h) => h.hour >= 6 && h.hour <= 23) : hours);

	const active = $derived(
		visibleHours.find((h) => h.hour === selectedHour) ?? visibleHours.find((h) => h.hour === 10) ?? visibleHours[0]
	);

	const activeIndex = $derived(visibleHours.findIndex((h) => h.hour === active?.hour));

	const zoneLabel: Record<HourBlock['zone'], string> = {
		emas: 'Jam emas',
		stabil: 'Normal / stabil',
		lesu: 'Jam lesu',
		istirahat: 'Istirahat'
	};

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
			if (next) selectedHour = next.hour;
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			const prev = visibleHours[Math.max(0, idx - 1)];
			if (prev) selectedHour = prev.hour;
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			const current = visibleHours[idx];
			if (current) selectedHour = current.hour;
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
	<div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
		<div class="space-y-0.5">
			<h2 class="font-display text-headline-md font-medium text-heading">
				Peta ritme fokus harian ({range === 'aktif' ? '06:00 – 23:00' : '00:00 – 23:00'})
			</h2>
			<p class="text-xs text-ink-2">
				Distribusi konsentrasi per jam dari sesi Focus Room pribadimu. Klik atau arahkan kursor ke batang jam.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-4">
			<div class="flex flex-wrap items-center gap-3.5 text-xs font-medium text-ink-2">
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2.5 rounded-full bg-ocean"></span>
					Jam emas (09–11)
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2.5 rounded-full bg-border-strong"></span>
					Normal
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2.5 rounded-full bg-amber"></span>
					Jam lesu (14–15)
				</span>
			</div>

			<div
				role="tablist"
				aria-label="Rentang jam peta ritme"
				class="inline-flex rounded-full border border-border bg-canvas p-0.5 text-xs"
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
					{active.label}:00 · Skor fokus {active.score} · {zoneLabel[active.zone]}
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
					{@const heightPct = Math.max(12, h.score)}
					<button
						type="button"
						aria-label="Pukul {h.label}:00, skor fokus {h.score}, {zoneLabel[h.zone]}"
						aria-pressed={isSelected}
						onmouseenter={() => (selectedHour = h.hour)}
						onfocus={() => (selectedHour = h.hour)}
						onclick={() => (selectedHour = h.hour)}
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

	<!-- Active Bar Detail Strip (helpful on narrow mobile screens) -->
	{#if active}
		<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle/60 px-4 py-2.5 text-xs text-ink-2 sm:hidden">
			<span class="font-metric font-semibold text-heading">
				{active.label}:00–{String((active.hour + 1) % 24).padStart(2, '0')}:00
			</span>
			<span>Skor <strong class="font-metric text-heading">{active.score}/100</strong></span>
			<span class="font-medium text-ink">{zoneLabel[active.zone]}</span>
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
				<span>Kenapa pola ini terbentuk?</span>
				<ChevronDown
					class="size-4 transition-transform duration-[var(--dur-drawer)] {drawerOpen ? 'rotate-180' : ''}"
					aria-hidden="true"
				/>
			</button>
			<span class="font-metric text-xs text-ink-2">Klasterisasi K-Means · k=3</span>
		</div>

		{#if drawerOpen}
			<p
				id="dna-drawer-body"
				transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
				class="pt-2 text-sm leading-relaxed text-ink-2"
			>
				Dihitung dari <span class="font-metric font-medium text-heading">38 sesi Focus Room</span> milikmu sendiri —
				tanpa membandingkan dengan orang lain.
			</p>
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
