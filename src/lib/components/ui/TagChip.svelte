<script lang="ts">
	import { Check } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	type Props = {
		children: Snippet;
		selected?: boolean;
		disabled?: boolean;
		onchange?: (selected: boolean) => void;
		class?: string;
	};

	let { children, selected = $bindable(false), disabled = false, onchange, class: className = '' }: Props = $props();
</script>

<button
	type="button"
	aria-pressed={selected}
	{disabled}
	onclick={() => {
		selected = !selected;
		onchange?.(selected);
	}}
	class="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-[var(--dur-state)] disabled:cursor-not-allowed disabled:opacity-50 {selected
		? 'border-ocean bg-subtle text-ink'
		: 'border-border bg-surface text-ink-2 hover:border-border-strong hover:text-ink'} {className}"
>
	{#if selected}<Check class="size-3.5" aria-hidden="true" />{/if}
	{@render children()}
</button>
