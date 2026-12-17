<script lang="ts">
	import HintBubble from '#lib/components/ui/HintBubble.svelte';
	import { getScaleHint, type ScaleLevel } from '#lib/utils/checkinHints.js';
	import { resolveBubbleAlign } from '#lib/utils/checkinFlow.js';

	type Props = {
		/** Nilai stres bulat 1–5 yang disimpan. */
		value?: number;
		/** Posisi slider kontinu 1–5 selama digeser; snap ke `value` saat dilepas. */
		slider?: number;
	};

	let { value = $bindable(3), slider = $bindable(3) }: Props = $props();

	const stressLevels: { value: ScaleLevel; label: string; short: string }[] = [
		{ value: 1, label: '1 · Tenang', short: 'Tenang' },
		{ value: 2, label: '2 · Ringan', short: 'Ringan' },
		{ value: 3, label: '3 · Sedang', short: 'Sedang' },
		{ value: 4, label: '4 · Tinggi', short: 'Tinggi' },
		{ value: 5, label: '5 · Tertekan', short: 'Tertekan' }
	];

	let draggingStress = $state(false);

	const stressPct = $derived(((slider - 1) / 4) * 100);
	const currentStress = $derived(stressLevels[value - 1] ?? stressLevels[2]);
	const stressTone = $derived.by(() => {
		if (slider > 4 || value >= 5) {
			return { text: 'text-danger-ink', fill: 'bg-danger', accent: 'var(--danger)' };
		}
		if (value >= 4) {
			return { text: 'text-amber-ink', fill: 'bg-amber', accent: 'var(--amber)' };
		}
		if (value <= 2) {
			return { text: 'text-teal', fill: 'bg-teal', accent: 'var(--teal)' };
		}
		return { text: 'text-ocean', fill: 'bg-ocean', accent: 'var(--ocean)' };
	});

	function handleStressInput(e: Event) {
		const raw = Number((e.currentTarget as HTMLInputElement).value);
		slider = raw;
		value = Math.min(5, Math.max(1, Math.round(raw)));
	}

	function snapStress() {
		draggingStress = false;
		slider = value;
	}

	function setStressStep(val: number) {
		draggingStress = false;
		value = val;
		slider = val;
	}

	function handleStressKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
			e.preventDefault();
			setStressStep(Math.min(5, value + 1));
		} else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
			e.preventDefault();
			setStressStep(Math.max(1, value - 1));
		} else if (e.key === 'Home') {
			e.preventDefault();
			setStressStep(1);
		} else if (e.key === 'End') {
			e.preventDefault();
			setStressStep(5);
		}
	}
</script>

<!-- Stres yang dirasa (1-5): slider garis dengan dot yang bisa digeser -->
<div class="flex flex-col gap-2.5">
	<div class="flex items-baseline justify-between gap-2">
		<label for="stress-slider" class="text-base font-semibold text-heading">
			Stres yang dirasa (1–5)
		</label>
		<span class="font-metric text-xs font-semibold {stressTone.text}" aria-live="polite">
			{currentStress.short} · {value}/5
		</span>
	</div>

	<div
		class="rounded-2xl border border-border bg-canvas px-4 pt-5 pb-3 sm:px-5"
		style:--stress-accent={stressTone.accent}
	>
		<!-- Garis track + 5 titik snap + dot kustom yang mengalir halus lalu snap springy -->
		<div class="group relative flex h-10 items-center select-none">
			<!-- Garis dasar -->
			<div
				class="pointer-events-none absolute inset-x-3 h-1.5 rounded-full bg-border-strong/70"
				aria-hidden="true"
			>
				<!-- Garis aktif -->
				<div
					class="h-full rounded-full {stressTone.fill} {draggingStress
						? 'transition-[background-color] duration-200'
						: 'transition-[width,background-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]'}"
					style="width: {stressPct}%;"
				></div>
			</div>

			<!-- 5 titik penanda posisi di sepanjang garis -->
			<div
				class="pointer-events-none absolute inset-x-3 flex items-center justify-between"
				aria-hidden="true"
			>
				{#each stressLevels as item (item.value)}
					{@const passed = item.value <= value}
					{@const isCurrent = item.value === value}
					<span
						class="rounded-full border-2 transition-all duration-200 {isCurrent
							? 'size-2.5 scale-110 border-surface bg-[var(--stress-accent)]'
							: passed
								? 'size-2 border-surface bg-[var(--stress-accent)]'
								: 'size-2 border-canvas bg-border-strong'}"
					></span>
				{/each}
			</div>

			<!-- Dot geser kustom (mengikuti jari/kursor secara kontinu, snap memantul lembut saat dilepas) -->
			<div
				class="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2"
				aria-hidden="true"
			>
				<div
					class="stress-thumb-wrap absolute top-1/2 -translate-x-1/2 -translate-y-1/2 {draggingStress
						? 'is-dragging'
						: 'transition-[left] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]'}"
					style="left: {stressPct}%;"
				>
					<!-- Gelembung nilai melayang saat digeser -->
					<span
						class="font-metric absolute -top-8 left-1/2 -translate-x-1/2 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shadow-soft transition-all duration-150 {stressTone.text} {draggingStress
							? 'translate-y-0 scale-100 opacity-100'
							: 'translate-y-1 scale-90 opacity-0'}"
					>
						{value} · {currentStress.short}
					</span>

					<!-- Halo lembut + dot inti -->
					<span class="stress-halo absolute inset-0 rounded-full"></span>
					<span
						class="stress-dot relative block size-[22px] rounded-full border-[3px] border-surface"
					></span>
				</div>
			</div>

			<!-- Input range kontinu transparan untuk interaksi mouse, sentuh & aksesibilitas -->
			<input
				id="stress-slider"
				type="range"
				min={1}
				max={5}
				step={0.01}
				value={slider}
				oninput={handleStressInput}
				onpointerdown={() => (draggingStress = true)}
				onpointerup={snapStress}
				onpointercancel={snapStress}
				onchange={snapStress}
				onblur={snapStress}
				onkeydown={handleStressKeydown}
				aria-valuemin={1}
				aria-valuemax={5}
				aria-valuenow={value}
				aria-valuetext="{currentStress.label} dari 5"
				class="stress-input relative z-10 h-10 w-full cursor-grab opacity-0 active:cursor-grabbing"
			/>
		</div>

		<!-- Label skala di bawah garis (klik langsung → dot meluncur halus), tiap label punya keterangan -->
		<div class="mt-1 grid grid-cols-5">
			{#each stressLevels as item, i (item.value)}
				{@const active = value === item.value}
				<HintBubble
					text={getScaleHint('stress', item.value)}
					align={resolveBubbleAlign(i, stressLevels.length)}
				>
					{#snippet children({ describedby })}
						<button
							type="button"
							onclick={() => setStressStep(item.value)}
							aria-describedby={describedby}
							class="flex w-full cursor-pointer flex-col gap-0.5 py-0.5 text-[11px] transition-colors {i ===
							0
								? 'items-start text-left'
								: i === stressLevels.length - 1
									? 'items-end text-right'
									: 'items-center text-center'} {active
								? `font-semibold ${stressTone.text}`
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

<style>
	.stress-dot {
		background: var(--stress-accent, var(--ocean));
		box-shadow:
			0 2px 8px rgba(11, 53, 71, 0.22),
			0 0 0 1px color-mix(in srgb, var(--stress-accent, var(--ocean)) 35%, transparent);
		transition:
			transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
			background-color 200ms ease-out,
			box-shadow 200ms ease-out;
	}
	.stress-halo {
		background: var(--stress-accent, var(--ocean));
		opacity: 0;
		transform: scale(0.9);
		transition:
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 200ms ease-out,
			background-color 200ms ease-out;
	}
	.group:hover .stress-dot {
		transform: scale(1.1);
	}
	.group:hover .stress-halo {
		opacity: 0.16;
		transform: scale(1.65);
	}
	.stress-thumb-wrap.is-dragging .stress-dot {
		transform: scale(1.22);
		box-shadow:
			0 6px 16px rgba(11, 53, 71, 0.26),
			0 0 0 1px color-mix(in srgb, var(--stress-accent, var(--ocean)) 45%, transparent);
	}
	.stress-thumb-wrap.is-dragging .stress-halo {
		opacity: 0.24;
		transform: scale(1.95);
	}
	.group:has(.stress-input:focus-visible) .stress-dot {
		box-shadow:
			0 0 0 3px var(--surface),
			0 0 0 5px var(--stress-accent, var(--ocean));
	}
</style>
