<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { X, Play, Pause, RotateCcw, Volume2, VolumeX, Wind } from '@lucide/svelte';
	import { fade, fly } from 'svelte/transition';
	import { onDestroy } from 'svelte';
	import { calmModal } from '#lib/stores/calm.svelte.js';
	import { ambient } from '#lib/stores/ambient.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	const INHALE = 4;
	const HOLD = 2;
	const EXHALE = 6;
	const CYCLE = INHALE + HOLD + EXHALE;

	let durationMin = $state<1 | 2 | 3>(1);
	let status = $state<'ready' | 'running' | 'paused' | 'done'>('ready');
	let elapsedSec = $state(0);
	let timer: ReturnType<typeof setInterval> | null = null;

	const totalSec = $derived(durationMin * 60);
	const leftSec = $derived(Math.max(0, totalSec - elapsedSec));
	const progressPct = $derived(totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0);

	const phase = $derived.by(() => {
		if (status === 'done') return { label: 'Selesai · Semoga lebih lega', hint: 'Bahu rileks, lanjut perlahan', left: 0 };
		if (status === 'ready') return { label: 'Siap bernapas pelan?', hint: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan', left: INHALE };
		const pos = elapsedSec % CYCLE;
		if (pos < INHALE) return { label: 'Tarik napas pelan', hint: 'Lewat hidung, rasakan dada mengembang', left: INHALE - pos };
		if (pos < INHALE + HOLD) return { label: 'Tahan lembut', hint: 'Jangan tegang, lemaskan bahu', left: INHALE + HOLD - pos };
		return { label: 'Hembuskan perlahan', hint: 'Lepaskan penat bersama hembusan napas', left: CYCLE - pos };
	});

	const R = 96;
	const C = 2 * Math.PI * R;
	const arcOffset = $derived(C * (1 - progressPct / 100));

	function fmt(sec: number): string {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	function stopTimer() {
		if (timer) {
			clearInterval(timer);
			timer = null;
		}
	}

	function start() {
		if (status === 'done') elapsedSec = 0;
		status = 'running';
		stopTimer();
		timer = setInterval(() => {
			if (elapsedSec + 1 >= totalSec) {
				elapsedSec = totalSec;
				stopTimer();
				status = 'done';
				toast.push(`Sesi napas ${durationMin} menit selesai.`, 'teal');
			} else {
				elapsedSec += 1;
			}
		}, 1000);
	}

	function pause() {
		stopTimer();
		status = 'paused';
	}

	function reset() {
		stopTimer();
		elapsedSec = 0;
		status = 'ready';
	}

	function pickDuration(m: 1 | 2 | 3) {
		stopTimer();
		durationMin = m;
		elapsedSec = 0;
		status = 'ready';
	}

	$effect(() => {
		if (calmModal.open) {
			durationMin = calmModal.initialMinutes;
		} else {
			stopTimer();
			status = 'ready';
			elapsedSec = 0;
		}
	});

	onDestroy(stopTimer);
</script>

<Dialog.Root bind:open={calmModal.open}>
	<Dialog.Portal>
		<Dialog.Overlay forceMount>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						class="fixed inset-0 z-50 bg-[#0b1220]/65 backdrop-blur-sm"
						transition:fade={{ duration: motionSafe(DURATION.drawer) }}
					></div>
				{/if}
			{/snippet}
		</Dialog.Overlay>

		<Dialog.Content forceMount>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						class="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border border-border bg-surface p-6 text-center shadow-lift sm:p-8"
						transition:fly={{ y: 10, duration: motionSafe(DURATION.drawer) }}
					>
						<div class="flex items-center justify-between gap-2">
							<span class="inline-flex items-center gap-1.5 rounded-full border border-teal/35 bg-teal-subtle px-3 py-1 text-xs font-semibold text-teal">
								<Wind class="size-3.5" aria-hidden="true" />
								Napas cepat · 4-2-6
							</span>
							<Dialog.Close
								class="inline-flex size-10 items-center justify-center rounded-full text-ink-2 hover:bg-subtle hover:text-heading"
								aria-label="Tutup panduan napas"
							>
								<X class="size-5" aria-hidden="true" />
							</Dialog.Close>
						</div>

						<Dialog.Title class="sr-only">Panduan Napas Tenang</Dialog.Title>
						<Dialog.Description class="sr-only">
							Latihan pernapasan 4 detik tarik, 2 detik tahan, 6 detik hembuskan untuk meredakan ketegangan ringan.
						</Dialog.Description>

						<!-- Visualisasi lingkaran napas besar + progress arc SVG + water ripple saat selesai -->
						<div class="relative mx-auto my-6 flex size-[220px] items-center justify-center">
							{#if status === 'done'}
								<span
									aria-hidden="true"
									class="anim-water-ripple pointer-events-none absolute inset-4 rounded-full border-2 border-teal/50"
								></span>
								<span
									aria-hidden="true"
									class="anim-water-ripple-2 pointer-events-none absolute inset-4 rounded-full border border-ocean/45"
								></span>
							{/if}

							<svg viewBox="0 0 220 220" class="absolute inset-0 size-full -rotate-90" aria-hidden="true">
								<circle cx="110" cy="110" r={R} fill="none" stroke="var(--border)" stroke-width="4" />
								<circle
									cx="110"
									cy="110"
									r={R}
									fill="none"
									stroke="var(--teal)"
									stroke-width="4"
									stroke-linecap="round"
									stroke-dasharray={C}
									stroke-dashoffset={arcOffset}
									style="transition: stroke-dashoffset 1s linear;"
								/>
							</svg>

							<span
								aria-hidden="true"
								class="calm-halo absolute size-40 rounded-full bg-teal/15 {status === 'running' ? 'is-running' : ''}"
							></span>
							<div
								class="calm-orb relative z-10 flex size-32 flex-col items-center justify-center rounded-full border border-teal/40 bg-teal-subtle/80 shadow-soft {status ===
								'running'
									? 'is-running'
									: ''}"
							>
								<span class="font-metric text-2xl font-semibold text-heading">{fmt(leftSec)}</span>
								{#if status === 'running'}
									<span class="font-metric mt-0.5 text-xs font-medium text-teal">{phase.left} dtk</span>
								{/if}
							</div>
						</div>

						<div class="space-y-1">
							<p class="font-display text-xl font-medium text-heading" aria-live="polite">{phase.label}</p>
							<p class="text-xs text-ink-2">{phase.hint}</p>
						</div>

						<!-- Pilihan durasi 1 / 2 / 3 menit -->
						<div class="mt-5 flex items-center justify-center gap-1.5">
							{#each [1, 2, 3] as m (m)}
								<button
									type="button"
									onclick={() => pickDuration(m as 1 | 2 | 3)}
									aria-pressed={durationMin === m}
									class="font-metric rounded-full border px-3 py-1 text-xs font-medium transition-colors {durationMin === m
										? 'border-teal bg-teal-subtle text-teal'
										: 'border-border bg-canvas text-ink-2 hover:text-heading'}"
								>
									{m} menit
								</button>
							{/each}
						</div>

						<!-- Kontrol utama + toggle suara ombak -->
						<div class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
							{#if status === 'running'}
								<button
									type="button"
									onclick={pause}
									class="press inline-flex min-h-11 items-center gap-2 rounded-full bg-btn-deep px-6 text-sm font-semibold text-on-btn-deep shadow-btn hover:bg-btn-deep-hover"
								>
									<Pause class="size-4" aria-hidden="true" />
									<span>Jeda</span>
								</button>
							{:else}
								<button
									type="button"
									onclick={start}
									class="press inline-flex min-h-11 items-center gap-2 rounded-full bg-btn-deep px-6 text-sm font-semibold text-on-btn-deep shadow-btn hover:bg-btn-deep-hover"
								>
									<Play class="size-4" aria-hidden="true" />
									<span>{status === 'paused' ? 'Lanjutkan' : status === 'done' ? 'Ulangi' : 'Mulai napas'}</span>
								</button>
							{/if}

							{#if status === 'paused' || status === 'done'}
								<button
									type="button"
									onclick={reset}
									aria-label="Ulangi timer napas"
									class="press inline-flex size-11 items-center justify-center rounded-full border border-border-strong bg-surface text-ink-2 hover:bg-subtle hover:text-heading"
								>
									<RotateCcw class="size-4" aria-hidden="true" />
								</button>
							{/if}

							<button
								type="button"
								onclick={() => ambient.toggle('ocean')}
								aria-pressed={ambient.playing}
								class="press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors {ambient.playing
									? 'border-teal/50 bg-teal-subtle text-teal'
									: 'border-border-strong bg-surface text-ink-2 hover:bg-subtle hover:text-heading'}"
							>
								{#if ambient.playing}
									<Volume2 class="size-4" aria-hidden="true" />
									<span>Ombak aktif</span>
								{:else}
									<VolumeX class="size-4" aria-hidden="true" />
									<span>Suara ombak</span>
								{/if}
							</button>
						</div>
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	@keyframes calm-orb-cycle {
		0%,
		100% {
			transform: scale(0.76);
		}
		33.33% {
			transform: scale(1.06);
		}
		50% {
			transform: scale(1.06);
		}
	}
	@keyframes calm-halo-cycle {
		0%,
		100% {
			transform: scale(0.78);
			opacity: 0.2;
		}
		33.33% {
			transform: scale(1.22);
			opacity: 0.6;
		}
		50% {
			transform: scale(1.22);
			opacity: 0.45;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.calm-orb.is-running {
			animation: calm-orb-cycle 12s ease-in-out infinite;
		}
		.calm-halo.is-running {
			animation: calm-halo-cycle 12s ease-in-out infinite;
		}
	}
</style>
