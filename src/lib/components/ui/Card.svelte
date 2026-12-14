<script lang="ts" module>
	import { tv } from '#lib/utils/tv.js';

	const card = tv({
		base: 'rounded-[var(--radius-card)] border shadow-soft',
		variants: {
			tone: {
				default: 'border-border bg-surface',
				subtle: 'border-border bg-subtle',
				support: 'border-teal/40 bg-teal-subtle',
				caution: 'border-amber/40 bg-amber-tint'
			},
			padding: { none: '', md: 'p-4 sm:p-6', lg: 'p-6 sm:p-8' },
			interactive: {
				true: 'lift hover:border-border-strong hover:shadow-lift focus-within:border-border-strong'
			}
		},
		defaultVariants: { tone: 'default', padding: 'md' }
	});
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	type Props = {
		children: Snippet;
		tone?: 'default' | 'subtle' | 'support' | 'caution';
		padding?: 'none' | 'md' | 'lg';
		interactive?: boolean;
		as?: 'section' | 'article' | 'div' | 'aside';
		class?: string;
	} & Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'>;

	let { children, tone, padding, interactive, as = 'section', class: className = '', ...rest }: Props = $props();
</script>

<svelte:element this={as} class="{card({ tone, padding, interactive })} {className}" {...rest}>
	{@render children()}
</svelte:element>
