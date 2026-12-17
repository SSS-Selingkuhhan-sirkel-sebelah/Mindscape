<script lang="ts">
	import HintBubble from '#lib/components/ui/HintBubble.svelte';
	import { getScaleHint, type ScaleLevel } from '#lib/utils/checkinHints.js';
	import { resolveBubbleAlign } from '#lib/utils/checkinFlow.js';

	type Props = {
		/** Level energi bulat 1–5 yang disimpan. */
		value?: number;
		/** Dipanggil pada setiap interaksi user (tekan, geser, keyboard) dengan level saat ini. */
		onchange?: (level: number) => void;
		id?: string;
	};

	let { value = $bindable(3), onchange, id = 'energy-slider' }: Props = $props();

	const energyLevels: { value: ScaleLevel; label: string; short: string }[] = [
		{ value: 1, label: '1 · Sangat rendah', short: 'Sangat rendah' },
		{ value: 2, label: '2 · Rendah', short: 'Rendah' },
		{ value: 3, label: '3 · Sedang', short: 'Sedang' },
		{ value: 4, label: '4 · Baik', short: 'Baik' },
		{ value: 5, label: '5 · Penuh', short: 'Penuh' }
	];

	/** 8 sinar pendek (selalu ada) dan 8 sinar panjang (muncul saat matahari makin terang). */
	const RAYS = Array.from({ length: 16 }, (_, i) => ({
		deg: i < 8 ? i * 45 : (i - 8) * 45 + 22.5,
		long: i >= 8
	}));

	let dragging = $state(false);
	/** Posisi kontinu 1–5 selama digeser; di luar itu posisi mengikuti `value`. */
	let slider = $state(3);

	const pos = $derived(dragging ? slider : value);
	/** Progres kontinu 0..1 yang mengendalikan terang dan luas cahaya lewat CSS. */
	const progress = $derived((pos - 1) / 4);
	const currentEnergy = $derived(energyLevels[value - 1] ?? energyLevels[2]);

	const clampLevel = (n: number) => Math.min(5, Math.max(1, Math.round(n)));

	function handlePointerDown() {
		slider = value;
		dragging = true;
		onchange?.(value);
	}

	function handleInput(e: Event) {
		const raw = Number((e.currentTarget as HTMLInputElement).value);
		slider = raw;
		dragging = true;
		value = clampLevel(raw);
		onchange?.(value);
	}

	function snap() {
		dragging = false;
		slider = value;
	}

	function setStep(level: number) {
		dragging = false;
		value = level;
		slider = level;
		onchange?.(level);
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
			e.preventDefault();
			setStep(Math.min(5, value + 1));
		} else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
			e.preventDefault();
			setStep(Math.max(1, value - 1));
		} else if (e.key === 'Home') {
			e.preventDefault();
			setStep(1);
		} else if (e.key === 'End') {
			e.preventDefault();
			setStep(5);
		}
	}
</script>

<!-- Tingkat energi (1-5): matahari yang digeser; makin ke kanan makin terang dan luas cahayanya -->
<div class="flex flex-col gap-2.5">
	<div class="flex items-baseline justify-between gap-2">
		<label for={id} class="text-base font-semibold text-heading">Tingkat Energi</label>
		<span class="font-metric text-xs font-semibold text-amber-ink" aria-live="polite">
			{currentEnergy.short} · {value}/5
		</span>
	</div>

	<div
		class="energy-panel relative rounded-2xl border border-border bg-canvas px-4 pt-5 pb-3 sm:px-5"
		style:--p={progress}
	>
		<!-- Cahaya meluas di dalam panel; dipotong oleh lapisan sendiri agar bubble tidak terpotong -->
		<div
			class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
			aria-hidden="true"
		>
			<div class="energy-glow-rail absolute inset-x-7 top-10 h-0 sm:inset-x-8">
				<span class="energy-halo" class:is-dragging={dragging}></span>
			</div>
		</div>

		<div class="relative z-10">
			<div class="group relative flex h-10 items-center select-none">
				<!-- Garis dasar dan garis aktif (scaleX, bukan width) -->
				<div
					class="pointer-events-none absolute inset-x-3 h-1.5 overflow-hidden rounded-full bg-border-strong/70"
					aria-hidden="true"
				>
					<div
						class="energy-fill h-full w-full rounded-full bg-amber"
						class:is-dragging={dragging}
					></div>
				</div>

				<!-- 5 titik snap -->
				<div
					class="pointer-events-none absolute inset-x-3 flex items-center justify-between"
					aria-hidden="true"
				>
					{#each energyLevels as item (item.value)}
						{@const passed = item.value <= value}
						<span
							class="size-2 rounded-full border-2 transition-colors duration-200 {passed
								? 'border-surface bg-amber'
								: 'border-canvas bg-border-strong'}"
						></span>
					{/each}
				</div>

				<!-- Matahari sebagai gagang: inti, sinar, dan lingkar terang -->
				<div
					class="energy-rail pointer-events-none absolute inset-x-3 inset-y-0"
					aria-hidden="true"
				>
					<div class="energy-thumb" class:is-dragging={dragging}>
						{#each RAYS as ray, i (i)}
							<span class="energy-ray-wrap" style:transform="rotate({ray.deg}deg)">
								<span class="energy-ray" class:is-long={ray.long}></span>
							</span>
						{/each}
						<span class="energy-core">
							<span class="energy-core-base"></span>
							<span class="energy-core-bright"></span>
						</span>
					</div>
				</div>

				<!-- Input range kontinu transparan untuk mouse, sentuh, dan aksesibilitas -->
				<input
					{id}
					type="range"
					min={1}
					max={5}
					step={0.01}
					value={pos}
					oninput={handleInput}
					onpointerdown={handlePointerDown}
					onpointerup={snap}
					onpointercancel={snap}
					onchange={snap}
					onblur={snap}
					onkeydown={handleKeydown}
					aria-valuemin={1}
					aria-valuemax={5}
					aria-valuenow={value}
					aria-valuetext="{currentEnergy.label} dari 5"
					class="energy-input relative z-10 h-10 w-full cursor-grab opacity-0 active:cursor-grabbing"
				/>
			</div>

			<!-- Label skala (klik langsung → matahari meluncur), tiap label punya keterangan -->
			<div class="mt-1 grid grid-cols-5">
				{#each energyLevels as item, i (item.value)}
					{@const active = value === item.value}
					<HintBubble
						text={getScaleHint('energy', item.value)}
						align={resolveBubbleAlign(i, energyLevels.length)}
					>
						{#snippet children({ describedby })}
							<button
								type="button"
								onclick={() => setStep(item.value)}
								aria-describedby={describedby}
								class="flex w-full cursor-pointer flex-col gap-0.5 py-0.5 text-[11px] transition-colors {i ===
								0
									? 'items-start text-left'
									: i === energyLevels.length - 1
										? 'items-end text-right'
										: 'items-center text-center'} {active
									? 'font-semibold text-amber-ink'
									: 'text-ink-3 hover:text-heading'}"
							>
								<span class="font-metric text-xs">{item.value}</span>
								<span class="hidden sm:inline">{item.short}</span>
							</button>
						{/snippet}
					</HintBubble>
				{/each}
			</div>
		</div>
	</div>
</div>

<style>
	/*
	 * Semua efek diturunkan dari satu progres kontinu --p (0..1) lewat calc(), sehingga
	 * terang dan luas cahaya naik mulus mengikuti posisi geser. Hanya transform dan opacity
	 * yang dianimasikan. Posisi horizontal memakai satuan cqw dari rail (container-type).
	 */
	.energy-rail,
	.energy-glow-rail {
		container-type: inline-size;
	}

	.energy-halo {
		position: absolute;
		top: 0;
		left: 0;
		width: 176px;
		height: 176px;
		border-radius: 9999px;
		background: radial-gradient(
			circle,
			color-mix(in srgb, var(--wave-amber) 62%, transparent) 0%,
			color-mix(in srgb, var(--wave-amber) 24%, transparent) 40%,
			transparent 70%
		);
		opacity: calc(0.1 + 0.9 * var(--p, 0));
		transform: translate(calc(100cqw * var(--p, 0)), 0) translate(-50%, -50%)
			scale(calc(0.3 + 1.1 * var(--p, 0)));
		transition:
			transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1),
			opacity 240ms ease-out;
		will-change: transform, opacity;
	}
	.energy-halo.is-dragging {
		transition:
			transform 90ms linear,
			opacity 90ms linear;
	}

	.energy-fill {
		transform-origin: left center;
		transform: scaleX(var(--p, 0));
		opacity: calc(0.45 + 0.55 * var(--p, 0));
		transition:
			transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1),
			opacity 240ms ease-out;
	}
	.energy-fill.is-dragging {
		transition: none;
	}

	.energy-thumb {
		position: absolute;
		top: 50%;
		left: 0;
		width: 0;
		height: 0;
		transform: translateX(calc(100cqw * var(--p, 0)));
		transition: transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.energy-thumb.is-dragging {
		transition: none;
	}

	.energy-core {
		position: absolute;
		top: -13px;
		left: -13px;
		width: 26px;
		height: 26px;
		border-radius: 9999px;
		border: 3px solid var(--surface);
		box-shadow: 0 2px 8px rgba(11, 53, 71, 0.22);
		transform: scale(calc(0.9 + 0.25 * var(--p, 0)));
		transition: transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.energy-core-base,
	.energy-core-bright {
		position: absolute;
		inset: 0;
		border-radius: 9999px;
	}
	.energy-core-base {
		background: var(--wave-amber);
		opacity: calc(0.5 + 0.5 * var(--p, 0));
		transition: opacity 240ms ease-out;
	}
	.energy-core-bright {
		background: radial-gradient(
			circle at 35% 35%,
			color-mix(in srgb, var(--surface) 80%, var(--wave-amber)) 0%,
			var(--wave-amber) 70%
		);
		opacity: var(--p, 0);
		transition: opacity 240ms ease-out;
	}

	.energy-ray-wrap {
		position: absolute;
		top: -48px;
		left: -48px;
		width: 96px;
		height: 96px;
	}
	.energy-ray {
		position: absolute;
		top: 18px;
		left: 50%;
		width: 3px;
		height: 14px;
		margin-left: -1.5px;
		border-radius: 9999px;
		background: var(--wave-amber);
		transform-origin: center bottom;
		transform: scaleY(calc(0.1 + 0.9 * var(--p, 0)));
		opacity: calc(0.15 + 0.85 * var(--p, 0));
		transition:
			transform 240ms ease-out,
			opacity 240ms ease-out;
	}
	.energy-ray.is-long {
		top: 2px;
		height: 20px;
		transform: scaleY(calc(max(0, var(--p, 0) - 0.5) * 2));
		opacity: calc(max(0, var(--p, 0) - 0.5) * 2);
	}

	/* Input transparan: lebar gagang asli disamakan dengan gagang kustom (26px) agar sejajar. */
	.energy-input {
		-webkit-appearance: none;
		appearance: none;
		background: transparent;
	}
	.energy-input::-webkit-slider-runnable-track {
		-webkit-appearance: none;
		background: transparent;
		height: 40px;
	}
	.energy-input::-moz-range-track {
		background: transparent;
		height: 40px;
	}
	.energy-input::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 24px;
		height: 40px;
		border: 0;
		background: transparent;
	}
	.energy-input::-moz-range-thumb {
		width: 24px;
		height: 40px;
		border: 0;
		background: transparent;
	}

	.group:has(.energy-input:focus-visible) .energy-core {
		box-shadow:
			0 0 0 3px var(--surface),
			0 0 0 5px var(--ocean);
	}

	@media (prefers-reduced-motion: reduce) {
		.energy-halo,
		.energy-fill,
		.energy-thumb,
		.energy-core,
		.energy-core-base,
		.energy-core-bright,
		.energy-ray {
			transition: none;
		}
	}
</style>
