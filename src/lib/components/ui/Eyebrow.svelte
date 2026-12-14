<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Pill mono kecil bertitik (eyebrow) bergaya Stitch. */
	type Props = {
		children: Snippet;
		tone?: 'teal' | 'amber' | 'ocean' | 'neutral';
		/** on-deep: untuk di atas DeepPanel */
		onDeep?: boolean;
		dot?: boolean;
		class?: string;
	};

	let { children, tone = 'teal', onDeep = false, dot = true, class: className = '' }: Props = $props();

	const light: Record<string, string> = {
		teal: 'border-border bg-surface text-teal shadow-[0_2px_8px_-2px_rgba(11,53,71,0.06)]',
		amber: 'border-amber/40 bg-amber-tint text-amber-ink',
		ocean: 'border-border bg-surface text-ocean',
		neutral: 'border-border bg-surface text-ink-2'
	};
	const deep: Record<string, string> = {
		teal: 'border-[#14B8A6]/40 bg-[#134E4A]/90 text-[#99F6E4]',
		amber: 'border-[#F59E0B]/45 bg-[#F59E0B]/20 text-[#FDE68A]',
		ocean: 'border-[#38BDF8]/40 bg-[#0284C7]/20 text-[#BAE6FD]',
		neutral: 'border-white/20 bg-white/10 text-on-deep-2'
	};
	const dotColor: Record<string, string> = {
		teal: 'bg-[#14B8A6]',
		amber: 'bg-[#F59E0B]',
		ocean: 'bg-[#38BDF8]',
		neutral: 'bg-ink-3'
	};
</script>

<span
	class="font-metric inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12px] leading-none tracking-wider uppercase {onDeep
		? deep[tone]
		: light[tone]} {className}"
>
	{#if dot}<span class="size-1.5 rounded-full {dotColor[tone]}"></span>{/if}
	{@render children()}
</span>
