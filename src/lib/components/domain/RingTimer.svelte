<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Cincin timer dari Stitch: progres + lingkaran konsentris yang "bernapas" pelan saat berjalan. */
	type Props = {
		/** 0..100 */
		progress: number;
		running?: boolean;
		size?: number;
		children: Snippet;
		class?: string;
	};

	let { progress, running = false, size = 260, children, class: className = '' }: Props = $props();

	const R = 112;
	const C = 2 * Math.PI * R;
	const offset = $derived(C * (1 - Math.max(0, Math.min(100, progress)) / 100));
</script>

<div class="relative mx-auto {className}" style:width="{size}px" style:height="{size}px" style:max-width="100%">
	<svg viewBox="0 0 260 260" class="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
		<!-- Lingkaran konsentris -->
		<circle cx="130" cy="130" r="128" fill="none" stroke="#14B8A6" stroke-opacity="0.12" class={running ? 'anim-ring' : ''} />
		<circle cx="130" cy="130" r="122" fill="none" stroke="#14B8A6" stroke-opacity="0.18" class={running ? 'anim-ring anim-ring-2' : ''} />
		<!-- Jalur dan progres -->
		<circle cx="130" cy="130" r={R} fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="6" />
		<circle
			cx="130"
			cy="130"
			r={R}
			fill="none"
			stroke="#14B8A6"
			stroke-width="6"
			stroke-linecap="round"
			stroke-dasharray={C}
			stroke-dashoffset={offset}
			style="transition: stroke-dashoffset 1s linear;"
		/>
	</svg>
	<div class="absolute inset-0 flex flex-col items-center justify-center text-center">
		{@render children()}
	</div>
</div>
