<script lang="ts">
	import { Collapsible } from 'bits-ui';
	import { ChevronDown } from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import type { Snippet } from 'svelte';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { cubicOut } from 'svelte/easing';

	type Props = {
		title: string;
		open?: boolean;
		children: Snippet;
		class?: string;
	};

	let { title, open = $bindable(false), children, class: className = '' }: Props = $props();
</script>

<Collapsible.Root bind:open class={className}>
	<Collapsible.Trigger
		class="group flex min-h-11 w-full items-center justify-between gap-3 rounded-[var(--radius-control)] text-left text-sm font-semibold text-ink hover:text-ocean"
	>
		{title}
		<ChevronDown
			class="size-4 shrink-0 text-ink-2 transition-transform duration-[var(--dur-drawer)] ease-[var(--ease-drawer)] group-data-[state=open]:rotate-180"
			aria-hidden="true"
		/>
	</Collapsible.Trigger>
	<Collapsible.Content forceMount>
		{#snippet child({ props, open: isOpen })}
			{#if isOpen}
				<div {...props} transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}>
					<div class="pt-2 pb-1">{@render children()}</div>
				</div>
			{/if}
		{/snippet}
	</Collapsible.Content>
</Collapsible.Root>
