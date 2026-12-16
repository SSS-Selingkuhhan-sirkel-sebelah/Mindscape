<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Kata miring beraksen khas Stitch (mis. *burnout*, *Rani.*). */
	type Props = {
		children: Snippet;
		tone?: 'ocean' | 'amber' | 'amber-ink';
		class?: string;
	};

	let { children, tone = 'ocean', class: className = '' }: Props = $props();

	const toneClass: Record<NonNullable<Props['tone']>, string> = {
		ocean: 'text-ocean',
		amber: 'text-[#FDE68A]',
		'amber-ink': 'text-amber-ink'
	};
</script>

<em class="font-normal italic {toneClass[tone]} {className}">{@render children()}</em>
