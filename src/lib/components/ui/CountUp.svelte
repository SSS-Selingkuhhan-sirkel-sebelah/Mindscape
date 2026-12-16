<script lang="ts">
	import { animate } from 'motion';
	import { prefersReducedMotion } from '#lib/utils/motion.js';
	import { formatNumber } from '#lib/utils/format.js';

	/** Angka naik pelan saat nilai berubah atau tampil. Reduced motion: langsung tampil. */
	type Props = {
		value: number;
		digits?: number;
		duration?: number;
		class?: string;
	};

	let { value, digits = 0, duration = 0.65, class: className = '' }: Props = $props();

	let shown = $state<number | null>(null);
	// Variabel non-reaktif agar $effect hanya bereaksi pada perubahan prop `value`.
	let currentVal: number | null = null;

	$effect(() => {
		const target = Number.isFinite(value) ? value : 0;

		if (prefersReducedMotion()) {
			currentVal = target;
			shown = target;
			return;
		}

		const from = currentVal === null ? Math.round(target * 0.75) : currentVal;
		if (from === target) {
			currentVal = target;
			shown = target;
			return;
		}

		const controls = animate(from, target, {
			duration,
			ease: [0.2, 0, 0, 1],
			onUpdate: (v) => {
				currentVal = v;
				shown = v;
			},
			onComplete: () => {
				currentVal = target;
				shown = target;
			}
		});

		return () => {
			controls.stop();
		};
	});

	const text = $derived(formatNumber(shown ?? (Number.isFinite(value) ? value : 0), digits));
</script>

<span class="tabular-nums {className}" aria-label={formatNumber(value, digits)}>{text}</span>
