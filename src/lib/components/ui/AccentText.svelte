<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Kata miring beraksen khas Stitch (mis. *burnout*, *Rani.*). */
	type Props = {
		children: Snippet;
		tone?: 'ocean' | 'amber';
		class?: string;
	};

	let { children, tone = 'ocean', class: className = '' }: Props = $props();
</script>

<em class="font-normal italic {tone === 'ocean' ? 'text-ocean' : 'text-[#FDE68A]'} {className}">{@render children()}</em>
