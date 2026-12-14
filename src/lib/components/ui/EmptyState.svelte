<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IconComponent } from '#lib/types/ui.js';

	type Props = {
		title: string;
		body?: string;
		icon?: IconComponent;
		action?: Snippet;
		class?: string;
	};

	let { title, body, icon: Icon, action, class: className = '' }: Props = $props();
</script>

<div class="flex flex-col items-center px-6 py-10 text-center {className}">
	{#if Icon}
		<span class="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-subtle text-ocean">
			<Icon class="size-6" aria-hidden="true" />
		</span>
	{/if}
	<h3 class="font-display text-headline-md font-medium text-ink">{title}</h3>
	{#if body}<p class="mt-2 max-w-sm text-[15px] text-ink-2">{body}</p>{/if}
	{#if action}<div class="mt-5">{@render action()}</div>{/if}
</div>
