<script lang="ts" generics="T extends string">
	import { Tabs } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import type { Option } from '#lib/types/ui.js';

	type Props = {
		value?: T;
		items: Option<T>[];
		label: string;
		panel: Snippet<[T]>;
		class?: string;
	};

	let { value = $bindable(), items, label, panel, class: className = '' }: Props = $props();
</script>

<Tabs.Root bind:value={value as string} class={className}>
	<Tabs.List aria-label={label} class="flex gap-1 overflow-x-auto border-b border-border">
		{#each items as item (item.value)}
			<Tabs.Trigger
				value={item.value}
				disabled={item.disabled}
				class="-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 border-transparent px-3 text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-ink disabled:opacity-50 data-[state=active]:border-ocean data-[state=active]:text-ink"
			>
				{#if item.icon}<item.icon class="size-4" aria-hidden="true" />{/if}
				{item.label}
			</Tabs.Trigger>
		{/each}
	</Tabs.List>
	{#each items as item (item.value)}
		<Tabs.Content value={item.value} class="pt-5">
			{@render panel(item.value)}
		</Tabs.Content>
	{/each}
</Tabs.Root>
