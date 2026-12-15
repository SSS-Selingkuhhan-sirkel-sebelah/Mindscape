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

<Card padding="md" class="space-y-3.5 rounded-2xl {className}">
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-semibold text-heading">Langkah hari ini</h2>
		<Pill tone={completedCount === visibleItems.length && visibleItems.length > 0 ? 'teal' : 'neutral'} metric>
			{completedCount}/{visibleItems.length}
		</Pill>
	</div>

	<ol use:revealGroup={{ gap: 0.06 }} class="flex flex-col gap-2.5">
		{#each visibleItems as step, i (step.id)}
			{@const checked = doneIds.includes(step.id)}
			{@const indexLabel = String(i + 1).padStart(2, '0')}
			<li
				data-item
				class="rounded-xl border transition-all duration-[var(--dur-drawer)] ease-[var(--ease-drawer)] {checked
					? 'border-teal/40 bg-teal-subtle/60'
					: 'border-border bg-canvas hover:border-border-strong'}"
			>
				<button
					type="button"
					role="checkbox"
					aria-checked={checked}
					aria-label="Tandai langkah selesai: {step.title}"
					onclick={() => toggle(step.id)}
					class="flex w-full items-start gap-3 p-3 text-left"
				>
					<span
						class="font-metric mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium transition-all duration-[var(--dur-drawer)] {checked
							? 'scale-105 border-teal bg-teal text-white'
							: 'border-border-strong bg-surface text-ink-2'}"
						aria-hidden="true"
					>
						{#if checked}
							<Check class="size-3.5 stroke-[2.5]" />
						{:else}
							{indexLabel}
						{/if}
					</span>

					<span class="min-w-0 flex-1 space-y-1">
						<span class="flex items-start justify-between gap-2">
							<span
								class="text-[13px] leading-snug font-semibold transition-colors duration-[var(--dur-state)] {checked
									? 'text-ink-3 line-through'
									: 'text-heading'}"
							>
								{step.title}
							</span>
							<span class="font-metric shrink-0 text-[11px] text-ink-3">{step.duration}</span>
						</span>
						<span class="block text-xs leading-relaxed text-ink-3">{step.reason}</span>
					</span>
				</button>
			</li>
		{/each}
	</ol>
</Card>
