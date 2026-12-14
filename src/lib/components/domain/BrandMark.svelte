<script lang="ts">
	type Props = {
		compact?: boolean;
		href?: string;
		class?: string;
	};

	let { compact = false, href = '/', class: className = '' }: Props = $props();
</script>

<a
	{href}
	class="inline-flex items-center gap-2.5 rounded-[var(--radius-control)] text-ink transition-colors duration-[var(--dur-state)] hover:text-ocean {className}"
	aria-label="Mindscape"
>
	<svg width="26" height="14" viewBox="0 0 26 14" fill="none" aria-hidden="true" class="shrink-0 text-ocean">
		<path
			d="M1.5 9.5C4.5 9.5 5.5 3.5 9 3.5C12.5 3.5 13.5 10.5 17 10.5C20.5 10.5 21.5 5 24.5 5"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
	{#if !compact}
		<span class="font-display text-lg leading-none font-semibold tracking-tight">Mindscape</span>
	{/if}
</a>
