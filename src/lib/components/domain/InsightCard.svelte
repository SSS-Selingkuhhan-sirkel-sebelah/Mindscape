<script lang="ts">
	import { ArrowRight } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import ConfidenceBadge from './ConfidenceBadge.svelte';
	import ExplainerCard from './ExplainerCard.svelte';
	import type { ConfidenceLevel, ExplainerFactor } from '#lib/types/domain.js';

	type Props = {
		headline: string;
		body: string;
		confidence: ConfidenceLevel;
		activeDays: number;
		factors: ExplainerFactor[];
		actionLabel?: string;
		actionHref?: string;
		isFallback?: boolean;
		class?: string;
	};

	let {
		headline,
		body,
		confidence,
		activeDays,
		factors,
		actionLabel,
		actionHref,
		isFallback = false,
		class: className = ''
	}: Props = $props();
</script>

<Card padding="lg" class="space-y-4 {className}">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			<Pill tone="ocean">Insight utama hari ini</Pill>
			{#if isFallback}
				<Pill tone="neutral">Template lokal</Pill>
			{/if}
		</div>
		<ConfidenceBadge level={confidence} days={activeDays} />
	</div>

	<div class="space-y-2">
		<h2 class="font-display text-headline-md font-medium text-ink">{headline}</h2>
		<p class="max-w-3xl text-[15px] leading-relaxed text-ink-2">{body}</p>
	</div>

	<ExplainerCard {factors} />

	{#if actionLabel && actionHref}
		<div class="pt-1">
			<Button href={actionHref} variant="secondary" icon={ArrowRight}>{actionLabel}</Button>
		</div>
	{/if}
</Card>
