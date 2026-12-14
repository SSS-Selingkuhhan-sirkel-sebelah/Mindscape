<script lang="ts">
	import { Check } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { revealGroup } from '#lib/utils/reveal.js';
	import type { CoachSuggestion } from '#lib/mock/features.js';

	type Props = {
		items: CoachSuggestion[];
		class?: string;
	};

	let { items, class: className = '' }: Props = $props();
	let doneIds = $state<string[]>([]);

	const visibleItems = $derived(items.slice(0, 3));
	const completedCount = $derived(visibleItems.filter((item) => doneIds.includes(item.id)).length);

	function toggle(id: string) {
		doneIds = doneIds.includes(id) ? doneIds.filter((x) => x !== id) : [...doneIds, id];
	}
</script>

<Card padding="lg" class="space-y-4 rounded-2xl {className}">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="space-y-0.5">
			<h2 class="font-display text-headline-md font-medium text-heading">3 langkah ringan hari ini</h2>
			<p class="text-xs text-ink-2">Pilih satu saja dulu — tandai saat sudah dicoba.</p>
		</div>
		<Pill tone={completedCount === visibleItems.length && visibleItems.length > 0 ? 'teal' : 'neutral'} metric>
			{completedCount}/{visibleItems.length} dicoba
		</Pill>
	</div>

	<ol use:revealGroup={{ gap: 0.06 }} class="flex flex-col gap-3">
		{#each visibleItems as step, i (step.id)}
			{@const checked = doneIds.includes(step.id)}
			{@const indexLabel = String(i + 1).padStart(2, '0')}
			<li
				data-item
				class="rounded-xl border transition-all duration-[var(--dur-drawer)] ease-[var(--ease-drawer)] {checked
					? 'border-teal/40 bg-teal-subtle/70'
					: 'border-border bg-canvas hover:border-border-strong'}"
			>
				<button
					type="button"
					role="checkbox"
					aria-checked={checked}
					aria-label="Tandai langkah selesai: {step.title}"
					onclick={() => toggle(step.id)}
					class="flex w-full items-start gap-3.5 p-3.5 text-left"
				>
					<span
						class="font-metric mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition-all duration-[var(--dur-drawer)] {checked
							? 'scale-105 border-teal bg-teal text-white'
							: 'border-teal/40 bg-teal-subtle text-teal'}"
						aria-hidden="true"
					>
						{#if checked}
							<Check class="size-3.5 stroke-[2.5]" />
						{:else}
							{indexLabel}
						{/if}
					</span>

					<span class="min-w-0 flex-1 space-y-1.5">
						<span class="flex flex-wrap items-start justify-between gap-2">
							<span
								class="text-sm leading-snug font-semibold transition-colors duration-[var(--dur-state)] {checked
									? 'text-ink-3 line-through'
									: 'text-heading'}"
							>
								{step.title}
							</span>
							<Pill tone={checked ? 'teal' : 'ocean'} metric class="shrink-0">
								{step.duration}
							</Pill>
						</span>
						<span class="block text-xs leading-relaxed text-ink-2">
							<strong class="font-semibold text-ink">Alasan:</strong>
							{step.reason}
						</span>
					</span>
				</button>
			</li>
		{/each}
	</ol>
</Card>
