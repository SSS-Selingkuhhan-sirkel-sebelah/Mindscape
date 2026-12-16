<script lang="ts">
	import { ShieldCheck, Info } from '@lucide/svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import type { ConfidenceLevel } from '#lib/types/domain.js';

	type Props = {
		level: ConfidenceLevel;
		days: number;
		class?: string;
	};

	let { level, days, class: className = '' }: Props = $props();

	const map: Record<ConfidenceLevel, { label: string; tone: 'teal' | 'ocean' | 'amber' }> = {
		tinggi: { label: 'Keyakinan: Tinggi', tone: 'teal' },
		sedang: { label: 'Keyakinan: Sedang', tone: 'ocean' },
		rendah: { label: 'Keyakinan: Rendah', tone: 'amber' }
	};

	const cfg = $derived(map[level]);
</script>

{#if level !== 'rendah'}
	<Pill tone={cfg.tone} icon={level === 'tinggi' ? ShieldCheck : Info} class={className}>
		<span>{cfg.label}</span>
		<span class="font-metric opacity-80">({days} hari)</span>
	</Pill>
{/if}
