<script lang="ts">
	import { onMount } from 'svelte';
	import { animate, inView } from 'motion';
	import { prefersReducedMotion } from '#lib/utils/motion.js';
	import { formatNumber } from '#lib/utils/format.js';

	/** Angka naik pelan saat masuk viewport. Reduced motion: langsung tampil. */
	type Props = {
		value: number;
		digits?: number;
		duration?: number;
		class?: string;
	};

	let { value, digits = 0, duration = 1.1, class: className = '' }: Props = $props();

	let el: HTMLElement | undefined = $state();
	let shown = $state(0);
	let ready = $state(false);

	onMount(() => {
		if (prefersReducedMotion() || !el) {
			shown = value;
			ready = true;
			return;
		}
		const stop = inView(el, () => {
			const controls = animate(0, value, {
				duration,
				ease: [0.2, 0, 0, 1],
				onUpdate: (v) => (shown = v)
			});
			ready = true;
			return () => controls.stop();
		});
		return () => stop();
	});

	const text = $derived(formatNumber(ready ? shown : prefersReducedMotion() ? value : 0, digits));
</script>

<span bind:this={el} class="tabular-nums {className}" aria-label={formatNumber(value, digits)}>{text}</span>
