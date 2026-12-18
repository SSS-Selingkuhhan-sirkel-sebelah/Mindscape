<script lang="ts">
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import type { HeroSummary } from '#lib/utils/forecast/hero.js';
	import { RISK_HIGH, RISK_LOW, zoneLabel } from '#lib/utils/forecast/risk.js';

	/**
	 * Papan Pasang: hero ringkasan risiko 7 hari untuk dipasang di dalam DeepPanel.
	 * Semua angka berasal dari HeroSummary (server atau ilustrasi berlabel).
	 * Tiang 0–100 vertikal di layar lebar, horizontal di layar sempit.
	 */
	type Props = {
		summary: HeroSummary;
		class?: string;
	};

	let { summary, class: className = '' }: Props = $props();

	const clampPct = (v: number) => Math.max(0, Math.min(100, v));

	const hasGauge = $derived(
		summary.zone !== null && summary.avgPct !== null && summary.peakPct !== null
	);
	const avg = $derived(clampPct(summary.avgPct ?? 0));
	const peak = $derived(clampPct(summary.peakPct ?? 0));
	const chips = $derived(summary.chips.slice(0, 2));
	const highlights = $derived(summary.highlights.slice(0, 2));
	const showProgress = $derived(!hasGauge && summary.source !== 'error');
	const progressPct = $derived(
		clampPct(Math.round((summary.dataDays / Math.max(1, summary.targetDays)) * 100))
	);
	/** Label tanggal puncak di tiang horizontal dibatasi agar tidak keluar tepi. */
	const peakLabelLeft = $derived(Math.max(14, Math.min(86, peak)));

	const zones = [
		{ from: 0, to: RISK_LOW, label: 'Rendah', cls: 'bg-teal/30' },
		{ from: RISK_LOW, to: RISK_HIGH, label: 'Sedang', cls: 'bg-ocean/25' },
		{ from: RISK_HIGH, to: 100, label: 'Tinggi', cls: 'bg-amber/30' }
	] as const;

	const toneText: Record<HeroSummary['tone'], string> = {
		teal: 'text-[var(--deep-badge-teal-ink)]',
		ocean: 'text-[var(--deep-badge-ocean-ink)]',
		amber: 'text-[var(--deep-badge-amber-ink)]'
	};
</script>

<div class="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.6fr_1fr] {className}">
	<div class="flex flex-col gap-4">
		<div class="flex flex-wrap items-center gap-2">
			{#if summary.isIllustration}
				<Eyebrow onDeep tone="amber">Ilustrasi</Eyebrow>
			{/if}
			{#if summary.zone !== null}
				<Eyebrow onDeep tone={summary.tone}>Zona {zoneLabel(summary.zone)}</Eyebrow>
			{/if}
			{#each chips as chip (chip)}
				<span
					class="font-metric inline-flex items-center rounded-full border border-[var(--deep-badge-neutral-border)] bg-[var(--deep-badge-neutral-bg)] px-3 py-1 text-xs text-on-deep-2"
				>
					{chip}
				</span>
			{/each}
		</div>

		<h2 class="font-display text-[22px] leading-[1.34] font-medium text-on-deep sm:text-[26px]">
			{summary.headline}
		</h2>

		{#if summary.message}
			<p class="text-sm leading-relaxed text-on-deep-2">{summary.message}</p>
		{/if}

		{#if hasGauge}
			<dl class="flex flex-wrap gap-x-6 gap-y-2">
				<div class="flex items-baseline gap-2">
					<dt class="font-metric text-xs text-on-deep-2">Rata-rata 7 hari</dt>
					<dd class="font-metric text-2xl font-semibold text-on-deep">
						<CountUp value={avg} />%
					</dd>
				</div>
				<div class="flex items-baseline gap-2">
					<dt class="font-metric text-xs text-on-deep-2">Puncak</dt>
					<dd class="font-metric text-2xl font-semibold {toneText[summary.tone]}">
						<CountUp value={peak} />%
					</dd>
				</div>
			</dl>
		{/if}

		{#if summary.source === 'server-early' && highlights.length > 0}
			<ul class="flex flex-wrap gap-2" aria-label="Sorotan data">
				{#each highlights as item (item)}
					<li
						class="font-metric rounded-full border border-[var(--deep-badge-neutral-border)] bg-[var(--deep-badge-neutral-bg)] px-2.5 py-1 text-xs text-on-deep-2"
					>
						{item}
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	{#if hasGauge}
		<div role="img" aria-label={summary.ariaLabel} class="lg:border-l lg:border-white/15 lg:pl-6">
			<!-- Tiang horizontal (layar sempit) -->
			<div class="pt-6 pb-8 lg:hidden">
				<div class="relative h-4 w-full overflow-hidden rounded-full">
					{#each zones as z (z.label)}
						<div
							class="absolute inset-y-0 {z.cls}"
							style:left="{z.from}%"
							style:width="{z.to - z.from}%"
						></div>
					{/each}
					<div
						class="absolute inset-y-0 left-0 bg-[var(--wave-baseline)] motion-safe:transition-[width] motion-safe:duration-700"
						style:width="{avg}%"
					></div>
				</div>
				<div class="relative">
					<!-- Garis air rata-rata -->
					<div
						class="absolute -top-6 h-8 w-0.5 -translate-x-1/2 rounded-full bg-on-deep"
						style:left="{avg}%"
					></div>
					<!-- Penanda puncak -->
					<svg
						class="absolute -top-10 size-3 -translate-x-1/2 text-[var(--wave-amber)]"
						style:left="{peak}%"
						viewBox="0 0 12 12"
						aria-hidden="true"
					>
						<path d="M0 0 L12 0 L6 10 Z" fill="currentColor" />
					</svg>
					<span
						class="font-metric absolute top-3 -translate-x-1/2 text-[11px] whitespace-nowrap text-on-deep-2"
						style:left="{peakLabelLeft}%"
					>
						Puncak {summary.peakDateLabel ?? ''}
					</span>
				</div>
			</div>

			<!-- Tiang vertikal (layar lebar) -->
			<div class="hidden h-56 items-stretch gap-3 lg:flex">
				<div class="font-metric flex flex-col justify-between text-[10px] text-on-deep-2">
					<span>100</span>
					<span>{RISK_HIGH}</span>
					<span>{RISK_LOW}</span>
					<span>0</span>
				</div>
				<div class="relative w-10 shrink-0 overflow-hidden rounded-full border border-white/15">
					{#each zones as z (z.label)}
						<div
							class="absolute inset-x-0 {z.cls}"
							style:bottom="{z.from}%"
							style:height="{z.to - z.from}%"
						></div>
					{/each}
					<!-- Air sampai rata-rata, dengan gelombang kecil di permukaan -->
					<div
						class="absolute inset-x-0 bottom-0 bg-[var(--wave-baseline)] motion-safe:transition-[height] motion-safe:duration-700"
						style:height="{avg}%"
					>
						<svg
							class="absolute -top-1.5 left-0 h-2 w-full text-on-deep"
							viewBox="0 0 40 8"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							<path
								d="M0 4 Q5 0 10 4 T20 4 T30 4 T40 4"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
							/>
						</svg>
					</div>
				</div>
				<div class="relative flex-1">
					<span
						class="font-metric absolute text-[11px] whitespace-nowrap text-on-deep-2"
						style:bottom="{avg}%"
						style:transform="translateY(50%)"
					>
						≈ Rata-rata
					</span>
					<span
						class="absolute flex items-center gap-1.5 whitespace-nowrap"
						style:bottom="{peak}%"
						style:transform="translateY(50%)"
					>
						<svg class="size-3 text-[var(--wave-amber)]" viewBox="0 0 12 12" aria-hidden="true">
							<path d="M0 6 L10 0 L10 12 Z" fill="currentColor" />
						</svg>
						<span class="font-metric text-[11px] text-on-deep">
							Puncak · {summary.peakDateLabel ?? ''}
						</span>
					</span>
				</div>
			</div>
		</div>
	{:else if showProgress}
		<div
			role="img"
			aria-label={summary.ariaLabel}
			class="flex flex-col gap-3 lg:border-l lg:border-white/15 lg:pl-6"
		>
			<div class="flex items-baseline gap-2.5">
				<span class="font-metric text-[40px] leading-none font-semibold text-on-deep">
					<CountUp value={summary.dataDays} /><span class="text-[22px] text-on-deep-2">
						/{summary.targetDays}
					</span>
				</span>
				<span class="font-metric text-xs text-on-deep-2">hari data menuju proyeksi</span>
			</div>
			<div class="h-2 w-full overflow-hidden rounded-full bg-white/10">
				<div
					class="h-full rounded-full bg-[var(--wave-teal)] motion-safe:transition-[width] motion-safe:duration-700"
					style:width="{progressPct}%"
				></div>
			</div>
			{#if summary.daysNeeded > 0}
				<p class="font-metric text-xs text-on-deep-2">Butuh {summary.daysNeeded} hari lagi</p>
			{/if}
		</div>
	{/if}
</div>
