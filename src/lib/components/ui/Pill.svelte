<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IconComponent, Tone } from '#lib/types/ui.js';

	type Props = {
		children: Snippet;
		tone?: Tone;
		icon?: IconComponent;
		/** Tampilkan isi dengan JetBrains Mono (untuk angka). */
		metric?: boolean;
		class?: string;
	};

	let { children, tone = 'neutral', icon: Icon, metric = false, class: className = '' }: Props = $props();

	const tones: Record<Tone, string> = {
		neutral: 'border-border bg-subtle text-ink-2',
		ocean: 'border-ocean/40 bg-surface text-ink',
		teal: 'border-teal/40 bg-teal-subtle text-teal',
		amber: 'border-amber/50 bg-amber-tint text-amber-ink'
	};
</script>

<span
	class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs leading-4 font-medium {tones[tone]} {metric
		? 'font-metric'
		: ''} {className}"
>
	{#if Icon}<Icon class="size-3.5" aria-hidden="true" />{/if}
	{@render children()}
</span>
