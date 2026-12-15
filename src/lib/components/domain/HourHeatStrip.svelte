<script lang="ts">
	import type { HourBlock } from '#lib/mock/features.js';
	import { formatProductiveHuman } from '#lib/stores/productiveTime.svelte.js';

	type Props = {
		hours: HourBlock[];
		class?: string;
	};

	let { hours, class: className = '' }: Props = $props();

	const activeHours = $derived(hours.filter((h) => h.hour >= 6 && h.hour <= 22));

	function cellClass(zone: HourBlock['zone']): string {
		if (zone === 'emas') return 'bg-ocean text-on-ocean-action border-ocean';
		if (zone === 'lesu') return 'bg-amber-tint text-amber-ink border-amber/50';
		if (zone === 'stabil') return 'bg-teal-subtle text-teal border-teal/40';
		return 'bg-subtle text-ink-3 border-border';
	}

	function tooltipFor(h: HourBlock): string {
		const dur = h.activeSeconds ? formatProductiveHuman(h.activeSeconds) : 'Belum ada aktivitas';
		const tabs = h.tabSwitches ?? 0;
		return `Pukul ${h.label}:00 · Skor ${h.score}/100 · Aktif ${dur} · ${tabs}x pindah tab`;
	}
</script>

<div class="space-y-2 {className}">
	<p class="text-xs font-semibold text-ink-2">Pita intensitas jam aktif (06:00–22:00)</p>
	<div class="grid grid-cols-6 gap-1.5 sm:grid-cols-9 lg:grid-cols-17">
		{#each activeHours as h (h.hour)}
			<div
				class="flex flex-col items-center justify-center rounded-[var(--radius-control)] border px-1 py-2 text-center {cellClass(h.zone)}"
				title={tooltipFor(h)}
			>
				<span class="font-metric text-[11px] font-semibold">{h.label}</span>
				<span class="font-metric text-[10px] opacity-85">{h.score > 0 ? h.score : '—'}</span>
			</div>
		{/each}
	</div>
</div>
