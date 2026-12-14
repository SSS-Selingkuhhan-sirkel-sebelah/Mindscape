<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Check, RotateCcw, Wind, Eye, Activity, MessageSquareHeart, Play, Volume2, VolumeX, Maximize2 } from '@lucide/svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { MICRO_BREAKS, type MicroBreakItem } from '#lib/mock/should.js';
	import { ambient } from '#lib/stores/ambient.svelte.js';
	import { calmModal } from '#lib/stores/calm.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';

	type Props = {
		/** banner = lebar penuh di posisi utama Dashboard; compact = kartu sisi di Focus Room */
		layout?: 'compact' | 'banner';
		class?: string;
	};

	let { layout = 'compact', class: className = '' }: Props = $props();

	const INHALE_SEC = 4;
	const HOLD_SEC = 2;
	const EXHALE_SEC = 6;
	const CYCLE_SEC = INHALE_SEC + HOLD_SEC + EXHALE_SEC;

	const categoryLabel: Record<MicroBreakItem['id'], string> = {
		napas: 'Napas',
		mata: 'Mata',
		regangan: 'Gerak',
		refleksi: 'Refleksi'
	};

	const categoryIcon = {
		napas: Wind,
		mata: Eye,
		regangan: Activity,
		refleksi: MessageSquareHeart
	} as const;

	let idx = $state(0);
	let mode = $state<'prompt' | 'active' | 'done'>('prompt');
	let leftSec = $state(0);
	let elapsedSec = $state(0);
	let timer: ReturnType<typeof setInterval> | null = null;

	const current = $derived<MicroBreakItem>(MICRO_BREAKS[idx % MICRO_BREAKS.length]);
	const CurrentIcon = $derived(categoryIcon[current.id]);

	const breathPhase = $derived.by(() => {
		const pos = elapsedSec % CYCLE_SEC;
		if (pos < INHALE_SEC) {
			return { label: 'Tarik napas', left: INHALE_SEC - pos, tone: 'text-teal' };
		}
		if (pos < INHALE_SEC + HOLD_SEC) {
			return { label: 'Tahan lembut', left: INHALE_SEC + HOLD_SEC - pos, tone: 'text-ocean' };
		}
		return { label: 'Hembuskan pelan', left: CYCLE_SEC - pos, tone: 'text-ink-2' };
	});

	const progressPct = $derived(
		current.durationSec > 0 ? Math.min(100, Math.round((elapsedSec / current.durationSec) * 100)) : 0
	);

	function formatTimer(sec: number): string {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	function stop() {
		if (timer) {
			clearInterval(timer);
			timer = null;
		}
	}

	function startBreak() {
		stop();
		leftSec = current.durationSec;
		elapsedSec = 0;
		mode = 'active';
		timer = setInterval(() => {
			if (leftSec <= 1) {
				stop();
				leftSec = 0;
				elapsedSec = current.durationSec;
				mode = 'done';
				toast.push(`Jeda "${current.title}" selesai.`, 'teal');
			} else {
				leftSec -= 1;
				elapsedSec += 1;
			}
		}, 1000);
	}

	function selectBreak(nextIdx: number, restartIfActive = false) {
		idx = nextIdx % MICRO_BREAKS.length;
		if (mode === 'active' && restartIfActive) {
			startBreak();
		} else {
			stop();
			mode = 'prompt';
		}
	}

	function skipBreak() {
		selectBreak((idx + 1) % MICRO_BREAKS.length, false);
	}

	function completeNow() {
		stop();
		mode = 'done';
		toast.push(`Jeda "${current.title}" tercatat.`, 'teal');
	}

	onDestroy(stop);
</script>

<section
	aria-label="Langkah ringan hari ini"
	class="rounded-2xl border border-border border-l-4 border-l-teal bg-surface p-5 shadow-soft sm:p-6 print:hidden {layout ===
	'banner'
		? 'flex flex-col gap-4'
		: 'flex flex-col justify-between gap-4'} {className}"
>
	<!-- Header + 4 tombol cepat pilih jenis jeda -->
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2">
			<span class="inline-flex size-7 items-center justify-center rounded-full bg-teal-subtle text-teal">
				<CurrentIcon class="size-4" aria-hidden="true" />
			</span>
			<h3 class="text-xs font-semibold tracking-wide text-teal uppercase">Langkah ringan hari ini</h3>
			<span
				class="font-metric inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] leading-none text-ink-2"
			>
				{current.durationLabel}
			</span>
		</div>

		<div role="group" aria-label="Pilih jenis latihan ringan" class="flex flex-wrap items-center gap-1.5">
			{#each MICRO_BREAKS as item, i (item.id)}
				{@const activeItem = i === idx % MICRO_BREAKS.length}
				{@const Icon = categoryIcon[item.id]}
				<button
					type="button"
					onclick={() => selectBreak(i, mode === 'active')}
					aria-pressed={activeItem}
					class="press inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-[var(--dur-state)] {activeItem
						? 'border-teal bg-teal-subtle text-teal'
						: 'border-border bg-canvas text-ink-2 hover:border-border-strong hover:text-heading'}"
				>
					<Icon class="size-3.5" aria-hidden="true" />
					<span>{categoryLabel[item.id]}</span>
				</button>
			{/each}
		</div>
	</div>

	{#if mode === 'active'}
		<!-- Mode aktif: panduan napas animasi 4-2-6 yang lega -->
		<div
			class="flex flex-col gap-4 rounded-xl border border-teal/30 bg-teal-subtle/60 p-4 {layout === 'banner'
				? 'sm:flex-row sm:items-center sm:justify-between sm:p-5'
				: ''}"
		>
			<div class="flex items-center gap-4">
				<div class="relative flex size-20 shrink-0 items-center justify-center" aria-hidden="true">
					<span class="breath-halo absolute inset-0 rounded-full bg-teal/20"></span>
					<span
						class="breath-orb flex size-16 items-center justify-center rounded-full border border-teal/50 bg-surface shadow-soft"
					>
						<span class="font-metric text-sm font-semibold text-heading">{formatTimer(leftSec)}</span>
					</span>
				</div>

				<div class="min-w-0 flex-1 space-y-1">
					<div class="flex items-baseline gap-3">
						<p class="font-display text-lg font-medium text-heading" aria-live="polite">
							{breathPhase.label}
						</p>
						<span class="font-metric text-xs font-medium {breathPhase.tone}">{breathPhase.left} dtk</span>
					</div>
					<p class="text-xs text-ink-2">{current.instruction}</p>
					<p class="font-metric text-[11px] text-ink-3">
						{INHALE_SEC} dtk tarik · {HOLD_SEC} dtk tahan · {EXHALE_SEC} dtk hembuskan
					</p>
					<div class="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-border/70">
						<div
							class="h-full rounded-full bg-teal transition-[width] duration-700 ease-out"
							style="width: {progressPct}%;"
						></div>
					</div>
				</div>
			</div>

			<div class="flex flex-wrap shrink-0 items-center gap-2">
				<button
					type="button"
					onclick={() => ambient.toggle('ocean')}
					aria-pressed={ambient.playing}
					class="press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors {ambient.playing
						? 'border-teal/50 bg-surface text-teal'
						: 'border-border-strong bg-surface text-ink-2 hover:text-heading'}"
				>
					{#if ambient.playing}
						<Volume2 class="size-3.5" aria-hidden="true" />
						<span>Ombak aktif</span>
					{:else}
						<VolumeX class="size-3.5" aria-hidden="true" />
						<span>Suara ombak</span>
					{/if}
				</button>
				<Button variant="deep" shape="pill" icon={Check} onclick={completeNow}>Selesai</Button>
				<Button variant="outline" shape="pill" onclick={skipBreak}>Ganti jeda</Button>
			</div>
		</div>
	{:else if mode === 'done'}
		<div
			class="flex flex-col gap-3 rounded-xl border border-teal/35 bg-teal-subtle px-4 py-3.5 {layout === 'banner'
				? 'sm:flex-row sm:items-center sm:justify-between'
				: ''}"
		>
			<div>
				<p class="text-sm font-semibold text-teal">Bagus, semoga kepalamu terasa sedikit lebih lega.</p>
				<p class="mt-0.5 text-xs text-ink-2">{current.why}</p>
			</div>
			<div class="flex shrink-0 items-center gap-2.5">
				<Button variant="deep" shape="pill" icon={RotateCcw} onclick={startBreak}>Ulangi</Button>
				<Button variant="outline" shape="pill" onclick={skipBreak}>Jeda lain</Button>
			</div>
		</div>
	{:else}
		<div
			class="flex flex-col gap-4 {layout === 'banner'
				? 'md:flex-row md:items-center md:justify-between md:gap-6'
				: ''}"
		>
			<div class="max-w-2xl space-y-1">
				<p class="font-display text-[20px] leading-[26px] font-medium text-heading text-pretty">
					{current.title}
				</p>
				<p class="text-sm leading-relaxed text-ink-2">
					{current.instruction}
				</p>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-2">
				<Button variant="deep" shape="pill" icon={Play} class="px-6" onclick={startBreak}>
					Mulai {current.durationLabel}
				</Button>
				{#if current.id === 'napas'}
					<button
						type="button"
						onclick={() => calmModal.show(1)}
						aria-label="Buka panduan napas layar penuh"
						title="Mode fokus napas penuh"
						class="press inline-flex size-11 items-center justify-center rounded-full border border-border-strong bg-surface text-ink-2 transition-colors hover:bg-subtle hover:text-heading"
					>
						<Maximize2 class="size-4" aria-hidden="true" />
					</button>
				{/if}
				<Button variant="outline" shape="pill" onclick={skipBreak}>Ganti</Button>
			</div>
		</div>
	{/if}
</section>

<style>
	/* Siklus napas 12 detik: 0-33.3% tarik (4s), 33.3-50% tahan (2s), 50-100% hembuskan (6s). */
	@keyframes breath-cycle {
		0%,
		100% {
			transform: scale(0.72);
		}
		33.33% {
			transform: scale(1);
		}
		50% {
			transform: scale(1);
		}
	}

	@keyframes breath-halo {
		0%,
		100% {
			transform: scale(0.75);
			opacity: 0.2;
		}
		33.33% {
			transform: scale(1.16);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.16);
			opacity: 0.45;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.breath-orb {
			animation: breath-cycle 12s ease-in-out infinite;
		}
		.breath-halo {
			animation: breath-halo 12s ease-in-out infinite;
		}
	}
</style>
