<script lang="ts">
	import { Waves, TriangleAlert } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { formatSigma } from '#lib/utils/format.js';

	type Props = {
		score: number;
		baseline: number;
		sigma: number;
		status: 'tenang' | 'waspada';
		class?: string;
	};

	let { score, baseline, sigma, status, class: className = '' }: Props = $props();

	const isCaution = $derived(status === 'waspada');
	const pct = $derived(Math.max(0, Math.min(100, score)));
	const baselinePct = $derived(Math.max(0, Math.min(100, baseline)));
</script>

<Card class="flex flex-col justify-between gap-5 {className}">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div>
			<p class="text-sm font-semibold text-ink-2">Skor stres hari ini</p>
			<div class="mt-2 flex items-baseline gap-2.5">
				<span class="font-metric text-4xl leading-none font-semibold text-ink">{score}</span>
				<span class="font-metric text-sm text-ink-3">/ 100</span>
			</div>
		</div>

		<Pill tone={isCaution ? 'amber' : 'teal'} icon={isCaution ? TriangleAlert : Waves} metric>
			{formatSigma(sigma)} · {isCaution ? 'Di atas baseline' : 'Dalam rentang tenang'}
		</Pill>
	</div>

	<div>
		<div class="mb-2 flex items-center justify-between text-xs text-ink-2">
			<span>Kedalaman beban</span>
			<span class="font-metric">Baseline pribadimu: {baseline}</span>
		</div>
		<div
			class="relative h-3 w-full overflow-hidden rounded-full bg-subtle"
			role="meter"
			aria-label="Skor stres dibandingkan baseline pribadi"
			aria-valuenow={score}
			aria-valuemin={0}
			aria-valuemax={100}
		>
			<div
				class="h-full rounded-full transition-all duration-[var(--dur-drawer)] {isCaution ? 'bg-amber' : 'bg-teal'}"
				style:width="{pct}%"
			></div>
			<div
				class="absolute inset-y-0 w-0.5 bg-ink"
				style:left="{baselinePct}%"
				title="Baseline pribadimu: {baseline}"
			></div>
		</div>
		<p class="mt-2 text-xs text-ink-3">
			Garis vertikal menandai kebiasaan normalmu (<span class="font-metric text-ink-2">{baseline}</span>), bukan
			standar orang lain.
		</p>
	</div>
</Card>
