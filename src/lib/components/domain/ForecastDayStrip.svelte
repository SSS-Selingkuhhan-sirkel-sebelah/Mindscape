<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { offsetLabel } from '#lib/utils/forecast/chartSeries.js';
	import type { ChartSeries } from '#lib/utils/forecast/chartSeries.js';
	import { zoneLabel, zoneTone, type RiskTone } from '#lib/utils/forecast/risk.js';

	type Props = {
		series: ChartSeries;
		/** Tampilkan label "Ilustrasi" bila data berasal dari contoh, bukan server. */
		isIllustration?: boolean;
		class?: string;
	};

	let { series, isIllustration = false, class: className = '' }: Props = $props();

	const days = $derived(series.projection.slice(0, 7));

	const weekdayFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' });

	/** Nama hari singkat dari tanggal ISO `YYYY-MM-DD`; jatuh ke label tanggal bila tidak valid. */
	function weekday(iso: string, fallback: string): string {
		const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
		if (!m) return fallback;
		const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		return Number.isFinite(ms) ? weekdayFormatter.format(new Date(ms)) : fallback;
	}

	const peakIdx = $derived.by(() => {
		let best = -1;
		days.forEach((p, i) => {
			if (best < 0 || p.value > days[best].value) best = i;
		});
		return best;
	});

	let activeIndex = $state<number | null>(null);
	const currentIdx = $derived(
		activeIndex !== null && activeIndex < days.length ? activeIndex : peakIdx
	);
	const selected = $derived(currentIdx >= 0 ? days[currentIdx] : undefined);

	const lastStress = $derived(
		series.context.length > 0 ? series.context[series.context.length - 1] : null
	);

	const barBg: Record<RiskTone, string> = {
		teal: 'bg-teal',
		ocean: 'bg-ocean',
		amber: 'bg-amber'
	};
	const toneText: Record<RiskTone, string> = {
		teal: 'text-teal',
		ocean: 'text-ocean-action',
		amber: 'text-amber-ink'
	};
</script>

<div class="sm:hidden {className}">
	<Card padding="md" class="flex flex-col gap-3 rounded-2xl">
		<div class="flex flex-wrap items-center gap-2">
			<h3 class="font-display text-base font-medium text-heading">Proyeksi 7 hari</h3>
			{#if isIllustration}
				<Pill tone="amber">Ilustrasi</Pill>
			{/if}
		</div>

		{#if days.length === 0}
			<p
				class="rounded-xl border border-dashed border-border-strong bg-subtle/60 px-3 py-5 text-center text-xs text-ink-2"
			>
				Proyeksi 7 hari belum terbentuk. Proyeksi muncul setelah data check-in dan ritme cukup.
			</p>
		{:else}
			<!--
				Lebar 360px: 360 − 32 (px-4 layout) − 2 (border Card) − 32 (p-4 Card) + 24 (-mx-3) = 318px,
				dibagi 7 kolom tanpa gap ≈ 45px per tombol (≥ 44px) tanpa scroll horizontal.
			-->
			<div
				class="-mx-3 grid grid-cols-7 gap-0"
				role="group"
				aria-label="Proyeksi risiko burnout 7 hari"
			>
				{#each days as day, i (day.date)}
					{@const tone = zoneTone(day.zone)}
					{@const isActive = i === currentIdx}
					<button
						type="button"
						class="flex min-h-[5.5rem] min-w-0 flex-col items-center justify-end gap-1 rounded-lg border px-0 pt-1.5 pb-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ocean {isActive
							? 'border-border-strong bg-subtle text-heading'
							: 'border-transparent text-ink-2 hover:bg-subtle/60'}"
						aria-pressed={isActive}
						aria-label="{day.label} {offsetLabel(
							day.date,
							series.anchorDate
						)}: {day.value}%, zona {zoneLabel(day.zone).toLowerCase()}"
						onclick={() => (activeIndex = i)}
					>
						<span
							class="flex h-12 w-4 items-end overflow-hidden rounded-full bg-border/60"
							aria-hidden="true"
						>
							<span
								class="w-full rounded-full {barBg[tone]} {isActive ? 'opacity-100' : 'opacity-70'}"
								style="height: {Math.max(8, day.value)}%"
							></span>
						</span>
						<span class="font-metric text-[11px] leading-none">{day.value}</span>
						<span class="w-full truncate text-center leading-none">
							{weekday(day.date, day.label)}
						</span>
					</button>
				{/each}
			</div>

			<div
				class="rounded-xl border border-border bg-subtle/60 px-3 py-2.5 text-xs text-ink-2"
				aria-live="polite"
			>
				{#if selected}
					<p class="font-semibold text-heading">
						{selected.label}
						{offsetLabel(selected.date, series.anchorDate)}
					</p>
					<div class="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
						<span>
							Beban burnout: <strong class="font-metric text-heading">{selected.value}%</strong>
						</span>
						<span>
							Rentang: <strong class="font-metric text-heading">
								{selected.lower}–{selected.upper}%
							</strong>
						</span>
						<span class="font-semibold {toneText[zoneTone(selected.zone)]}">
							Zona {zoneLabel(selected.zone).toLowerCase()}
						</span>
					</div>
				{/if}
			</div>
		{/if}

		<p class="text-xs text-ink-2">
			{#if lastStress}
				Stres harian terakhir <strong class="font-metric text-heading">
					{lastStress.value}/100
				</strong>
				· {lastStress.label}
			{:else}
				Skor stres harian belum tersedia.
			{/if}
		</p>
	</Card>
</div>
