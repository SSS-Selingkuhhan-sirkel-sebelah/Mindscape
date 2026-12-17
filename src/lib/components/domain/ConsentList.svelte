<script lang="ts">
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import { CONSENT_ITEMS } from '#lib/mock/features.js';
	import type { ConsentState } from '#lib/types/domain.js';

	type Props = {
		value: ConsentState;
		onChange: (key: keyof ConsentState, next: boolean) => void;
		showDetails?: boolean;
		disabled?: boolean;
		class?: string;
	};

	let {
		value,
		onChange,
		showDetails = false,
		disabled = false,
		class: className = ''
	}: Props = $props();
</script>

<div class="divide-y divide-border {className}">
	{#each CONSENT_ITEMS as item (item.key)}
		<div class="py-4 first:pt-0 last:pb-0">
			<Toggle
				checked={value[item.key]}
				label={item.label}
				description={item.description}
				{disabled}
				onCheckedChange={(checked: boolean) => onChange(item.key, checked)}
			/>
			{#if showDetails}
				<div
					class="mt-2.5 grid gap-2 rounded-[var(--radius-control)] bg-subtle/60 p-3 text-xs sm:grid-cols-2"
				>
					<p class="text-ink-2">
						<span class="font-semibold text-ink">Dicatat:</span>
						{item.collected}
					</p>
					<p class="text-ink-2">
						<span class="font-semibold text-teal">Tidak dicatat:</span>
						{item.neverCollected}
					</p>
				</div>
			{/if}
		</div>
	{/each}
</div>
