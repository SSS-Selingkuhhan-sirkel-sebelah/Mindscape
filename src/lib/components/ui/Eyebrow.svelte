<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Pill kecil bertitik (eyebrow) bergaya Stitch — non-interaktif, tanpa caret teks. */
	type Props = {
		children: Snippet;
		tone?: 'teal' | 'amber' | 'ocean' | 'neutral';
		/** on-deep: untuk di atas DeepPanel */
		onDeep?: boolean;
		dot?: boolean;
		/** sentence: teks biasa (disarankan); upper: huruf kapital untuk label teknis */
		casing?: 'sentence' | 'upper';
		class?: string;
	};

	let {
		children,
		tone = 'teal',
		onDeep = false,
		dot = true,
		casing = 'sentence',
		class: className = ''
	}: Props = $props();

	const light: Record<string, string> = {
		teal: 'border-border bg-surface text-teal shadow-soft',
		amber: 'border-amber/40 bg-amber-tint text-amber-ink',
		ocean: 'border-border bg-surface text-ocean',
		neutral: 'border-border bg-surface text-ink-2'
	};
	const deep: Record<string, string> = {
		teal: 'border-[var(--deep-badge-teal-border)] bg-[var(--deep-badge-teal-bg)] text-[var(--deep-badge-teal-ink)]',
		amber: 'border-[var(--deep-badge-amber-border)] bg-[var(--deep-badge-amber-bg)] text-[var(--deep-badge-amber-ink)]',
		ocean: 'border-[var(--deep-badge-ocean-border)] bg-[var(--deep-badge-ocean-bg)] text-[var(--deep-badge-ocean-ink)]',
		neutral: 'border-[var(--deep-badge-neutral-border)] bg-[var(--deep-badge-neutral-bg)] text-on-deep-2'
	};
	const dotColor: Record<string, string> = {
		teal: 'bg-[var(--wave-teal)]',
		amber: 'bg-[var(--wave-amber)]',
		ocean: 'bg-ocean',
		neutral: 'bg-ink-3'
	};
</script>

<span
	class="inline-flex cursor-default items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] leading-4 font-medium caret-transparent select-none {casing ===
	'upper'
		? 'tracking-wider uppercase'
		: ''} {onDeep ? deep[tone] : light[tone]} {className}"
>
	{#if dot}<span class="size-1.5 shrink-0 rounded-full {dotColor[tone]}" aria-hidden="true"></span>{/if}
	{@render children()}
</span>
