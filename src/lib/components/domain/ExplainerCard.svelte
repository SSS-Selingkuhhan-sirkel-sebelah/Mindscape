<script lang="ts">
	import { ArrowUpRight, ArrowDownRight, Minus } from '@lucide/svelte';
	import Disclosure from '#lib/components/ui/Disclosure.svelte';
	import type { ExplainerFactor } from '#lib/types/domain.js';

	type Props = {
		factors: ExplainerFactor[];
		open?: boolean;
		title?: string;
		class?: string;
	};

	let { factors, open = $bindable(false), title = 'Kenapa saya bilang ini?', class: className = '' }: Props = $props();
</script>

<div class="rounded-[var(--radius-control)] border border-border bg-subtle/60 px-4 py-1 {className}">
	<Disclosure {title} bind:open>
		<ul class="divide-y divide-border">
			{#each factors as item (item.id)}
				<li class="py-3 first:pt-1 last:pb-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-sm font-semibold text-ink">{item.label}</span>
						<span class="font-metric inline-flex items-center gap-1 text-xs font-semibold text-amber-ink">
							{#if item.direction === 'up'}
								<ArrowUpRight class="size-3.5" aria-hidden="true" />
							{:else if item.direction === 'down'}
								<ArrowDownRight class="size-3.5" aria-hidden="true" />
							{:else}
								<Minus class="size-3.5" aria-hidden="true" />
							{/if}
							{item.delta}
						</span>
					</div>
					<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-2">
						<span>Hari ini: <strong class="font-metric text-ink">{item.current}</strong></span>
						<span>Baseline: <span class="font-metric">{item.baseline}</span></span>
					</div>
					<p class="mt-1 text-xs text-ink-2">{item.note}</p>
				</li>
			{/each}
		</ul>
	</Disclosure>
</div>
