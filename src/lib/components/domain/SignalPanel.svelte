<script lang="ts">
	import { ShieldCheck, Lock } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import Card from '#lib/components/ui/Card.svelte';
	import Disclosure from '#lib/components/ui/Disclosure.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import type { TodaySummary } from '#lib/types/domain.js';

	type Props = {
		summary: TodaySummary;
		class?: string;
	};

	let { summary, class: className = '' }: Props = $props();

	const rows = $derived([
		{
			id: 'screen_time',
			label: 'Waktu di Mindscape',
			enabled: consent.state.typing,
			value: `${formatNumber(summary.screenTime.hours, 1)} jam`,
			baseline: `baseline ${formatNumber(summary.screenTime.baselineHours, 1)} jam`
		},
		{
			id: 'err',
			label: 'Rasio koreksi & jeda',
			enabled: consent.state.typing,
			value: `${formatNumber(summary.typing.errorRatePct, 1)}% · ${summary.typing.pauseMs} ms`,
			baseline: `baseline ${formatNumber(summary.typing.baselineErrorPct, 1)}% · ${summary.typing.baselinePauseMs} ms`
		},
		{
			id: 'tab',
			label: 'Pindah tab (per 5 mnt)',
			enabled: consent.state.tabSwitch,
			value: `${summary.windowSignals.tabLeavePerWindow} kali`,
			baseline: `baseline ${summary.windowSignals.baselineTabLeave} kali`
		},
		{
			id: 'idle',
			label: 'Proporsi waktu idle',
			enabled: consent.state.idle,
			value: `${summary.windowSignals.idleRatioPct}%`,
			baseline: `baseline ${summary.windowSignals.baselineIdlePct}%`
		}
	]);
</script>

<Card class={className}>
	<Disclosure title="Panel sinyal perilaku (agregat per 5 menit)">
		<div class="space-y-3 pt-1">
			<p class="flex items-center gap-2 text-xs text-ink-2">
				<ShieldCheck class="size-4 shrink-0 text-teal" aria-hidden="true" />
				Hanya statistik waktu dan jumlah yang dihitung. Isi ketikan dan nama situs tidak pernah direkam.
			</p>

			<div class="grid gap-3 sm:grid-cols-2">
				{#each rows as row (row.id)}
					<div
						class="rounded-[var(--radius-control)] border border-border p-3 {row.enabled
							? 'bg-surface'
							: 'bg-subtle/60 opacity-75'}"
					>
						<div class="flex items-center justify-between gap-2">
							<span class="text-xs font-semibold text-ink-2">{row.label}</span>
							{#if !row.enabled}
								<Pill tone="neutral" icon={Lock}>Nonaktif</Pill>
							{/if}
						</div>
						{#if row.enabled}
							<p class="font-metric mt-1 text-base font-semibold text-ink">{row.value}</p>
							<p class="font-metric mt-0.5 text-xs text-ink-3">{row.baseline}</p>
						{:else}
							<p class="mt-1 text-xs text-ink-2">
								Izin dimatikan. Aktifkan di <a
									href={resolve('/app/privasi')}
									class="text-ocean underline"
								>
									Pusat Privasi
								</a> bila ingin dipantau.
							</p>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	</Disclosure>
</Card>
