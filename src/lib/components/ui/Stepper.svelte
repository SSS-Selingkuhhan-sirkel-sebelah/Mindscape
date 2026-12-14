<script lang="ts">
	import { Minus, Plus } from '@lucide/svelte';
	import { formatNumber } from '#lib/utils/format.js';

	type Props = {
		value?: number;
		label: string;
		min?: number;
		max?: number;
		step?: number;
		unit?: string;
		error?: string;
		disabled?: boolean;
		class?: string;
	};

	let {
		value = $bindable(0),
		label,
		min = 0,
		max = 100,
		step = 1,
		unit = '',
		error,
		disabled = false,
		class: className = ''
	}: Props = $props();

	const id = $props.id();
	const round = (n: number) => Math.round(n / step) * step;
	const set = (n: number) => (value = Math.min(max, Math.max(min, round(n))));
	const display = $derived(`${formatNumber(value, 1)}${unit ? ` ${unit}` : ''}`);

	function onkeydown(e: KeyboardEvent) {
		const map: Record<string, number> = {
			ArrowUp: value + step,
			ArrowRight: value + step,
			ArrowDown: value - step,
			ArrowLeft: value - step,
			PageUp: value + step * 4,
			PageDown: value - step * 4,
			Home: min,
			End: max
		};
		if (e.key in map) {
			e.preventDefault();
			set(map[e.key]);
		}
	}

	const btn =
		'inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-40';
</script>

<div class={className}>
	<span id="{id}-label" class="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
	<div
		class="inline-flex items-center gap-1 rounded-[var(--radius-control)] border bg-surface p-0.5 {error
			? 'border-amber-ink'
			: 'border-border-strong'} {disabled ? 'opacity-50' : ''}"
	>
		<button type="button" class={btn} aria-label="Kurangi {label}" disabled={disabled || value <= min} onclick={() => set(value - step)}>
			<Minus class="size-4" aria-hidden="true" />
		</button>
		<div
			role="spinbutton"
			tabindex={disabled ? -1 : 0}
			aria-labelledby="{id}-label"
			aria-valuenow={value}
			aria-valuemin={min}
			aria-valuemax={max}
			aria-valuetext={display}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? `${id}-err` : undefined}
			aria-disabled={disabled || undefined}
			class="font-metric min-w-24 rounded-sm px-2 text-center text-base text-ink"
			{onkeydown}
		>
			{display}
		</div>
		<button type="button" class={btn} aria-label="Tambah {label}" disabled={disabled || value >= max} onclick={() => set(value + step)}>
			<Plus class="size-4" aria-hidden="true" />
		</button>
	</div>
	{#if error}
		<p id="{id}-err" class="mt-1.5 text-sm text-amber-ink">{error}</p>
	{/if}
</div>
