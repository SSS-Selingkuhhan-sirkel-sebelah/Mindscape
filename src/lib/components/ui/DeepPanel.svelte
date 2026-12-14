<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	/** Kartu "deep ocean" Stitch: navy di light, surface + border di dark. */
	type Props = {
		children: Snippet;
		as?: 'article' | 'section' | 'div' | 'aside';
		radius?: 20 | 12;
		class?: string;
	} & Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'>;

	let { children, as = 'article', radius = 20, class: className = '', ...rest }: Props = $props();
</script>

<svelte:element
	this={as}
	class="relative overflow-hidden border border-[var(--deep-border)] bg-deep text-on-deep shadow-deep {radius === 20
		? 'rounded-[20px]'
		: 'rounded-[12px]'} {className}"
	{...rest}
>
	{@render children()}
</svelte:element>
