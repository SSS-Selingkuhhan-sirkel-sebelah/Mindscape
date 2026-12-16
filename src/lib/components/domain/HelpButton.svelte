<script lang="ts">
	import { HeartHandshake } from '@lucide/svelte';

	type Props = {
		compact?: boolean;
		block?: boolean;
		class?: string;
	};

	let { compact = false, block = false, class: className = '' }: Props = $props();
</script>

<a
	href="/bantuan?trigger=manual"
	aria-label={compact ? 'Saya butuh bantuan' : undefined}
	title={compact ? 'Saya butuh bantuan' : undefined}
	class="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-teal/50 bg-teal-subtle text-sm font-semibold text-teal transition-colors duration-[var(--dur-state)] hover:bg-[color-mix(in_srgb,var(--teal)_12%,var(--surface))] {compact
		? 'size-11 px-0'
		: 'px-4'} {block ? 'w-full' : ''} {className}"
>
	<HeartHandshake class="size-4 shrink-0" aria-hidden="true" />
	{#if !compact}
		<span class="truncate">Saya butuh bantuan</span>
	{/if}
</a>
