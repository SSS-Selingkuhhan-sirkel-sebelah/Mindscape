<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		Activity,
		ArrowRight,
		Check,
		Eye,
		Maximize2,
		MessageSquareHeart,
		Play,
		RotateCcw,
		Volume2,
		VolumeX,
		Wind,
		X
	} from '@lucide/svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { MICRO_BREAKS, type MicroBreakItem } from '#lib/mock/should.js';
	import { ambient } from '#lib/stores/ambient.svelte.js';
	import { calmModal } from '#lib/stores/calm.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';

	type Props = {
		/** banner = panggung editorial 2-kolom di Dashboard; compact = kartu ringkas di Focus Room */
		layout?: 'compact' | 'banner';
		class?: string;
	};

	let { layout = 'compact', class: className = '' }: Props = $props();

	const INHALE_SEC = 4;
	const HOLD_SEC = 2;
	const EXHALE_SEC = 6;
	const CYCLE_SEC = INHALE_SEC + HOLD_SEC + EXHALE_SEC;

	const RING_R = 42;
	const RING_C = 2 * Math.PI * RING_R;

	type RitualMeta = {
		index: string;
		shortTitle: string;
		subtitle: string;
		headlineLead: string;
		headlineAccent: string;
		durationShort: string;
		accentTextClass: string;
		iconActiveClass: string;
		dotClass: string;
		ringStroke: string;
		icon: typeof Wind;
	};

	const RITUAL_META: Record<MicroBreakItem['id'], RitualMeta> = {
		napas: {
			index: '01',
			shortTitle: 'Napas tenang',
			subtitle: 'Pola 4-2-6 · bahu rileks',
			headlineLead: 'Napas tenang',
			headlineAccent: '1 menit.',
			durationShort: '1 mnt',
			accentTextClass: 'text-teal',
			iconActiveClass: 'border-teal/35 bg-teal-subtle text-teal',
			dotClass: 'bg-teal',
			ringStroke: 'var(--teal)',
			icon: Wind
		},
		mata: {
			index: '02',
			shortTitle: 'Istirahat mata',
			subtitle: 'Pandang jauh 6m · aturan 20-20-20',
			headlineLead: 'Istirahatkan mata',
			headlineAccent: 'sejenak.',
			durationShort: '20 dtk',
			accentTextClass: 'text-ocean',
			iconActiveClass: 'border-ocean/35 bg-subtle text-ocean',
			dotClass: 'bg-ocean',
			ringStroke: 'var(--ocean)',
			icon: Eye
		},
		regangan: {
			index: '03',
			shortTitle: 'Regangan bahu',
			subtitle: 'Putar bahu & lemaskan leher',
			headlineLead: 'Lepas tegang',
			headlineAccent: 'bahu & leher.',
			durationShort: '45 dtk',
			accentTextClass: 'text-amber-ink',
			iconActiveClass: 'border-amber/40 bg-amber-tint text-amber-ink',
			dotClass: 'bg-amber',
			ringStroke: 'var(--amber)',
			icon: Activity
		},
		refleksi: {
			index: '04',
			shortTitle: 'Refleksi singkat',
			subtitle: 'Ringankan satu beban pikiran',
			headlineLead: 'Satu jeda',
			headlineAccent: 'reflektif.',
			durationShort: '30 dtk',
			accentTextClass: 'text-teal',
			iconActiveClass: 'border-teal/35 bg-teal-subtle text-teal',
			dotClass: 'bg-teal',
			ringStroke: 'var(--teal)',
			icon: MessageSquareHeart
		}
	};

	let idx = $state(0);
	let mode = $state<'prompt' | 'active' | 'done'>('prompt');
	let leftSec = $state(0);
	let elapsedSec = $state(0);
	let completedIds = $state<MicroBreakItem['id'][]>([]);
	let timer: ReturnType<typeof setInterval> | null = null;

	const current = $derived<MicroBreakItem>(MICRO_BREAKS[idx % MICRO_BREAKS.length]);
	const meta = $derived(RITUAL_META[current.id]);
	const isBanner = $derived(layout === 'banner');
	const isCurrentDone = $derived(completedIds.includes(current.id));

	const progressRatio = $derived(
		current.durationSec > 0 ? Math.min(1, Math.max(0, elapsedSec / current.durationSec)) : 0
	);
	const ringDashOffset = $derived(RING_C * (1 - progressRatio));

	// Panduan langsung yang disesuaikan dengan masing-masing jenis ritual (bukan semuanya napas 4-2-6).
	const liveCue = $derived.by(() => {
		if (current.id === 'napas') {
			const pos = elapsedSec % CYCLE_SEC;
			if (pos < INHALE_SEC) {
				return {
					label: 'Tarik napas pelan',
					sub: `${INHALE_SEC - pos} dtk · lewat hidung`,
					detail: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan'
				};
			}
			if (pos < INHALE_SEC + HOLD_SEC) {
				return {
					label: 'Tahan lembut',
					sub: `${INHALE_SEC + HOLD_SEC - pos} dtk · bahu rileks`,
					detail: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan'
				};
			}
			return {
				label: 'Hembuskan perlahan',
				sub: `${CYCLE_SEC - pos} dtk · lepaskan penat`,
				detail: '4 dtk tarik · 2 dtk tahan · 6 dtk hembuskan'
			};
		}

		if (current.id === 'mata') {
			return {
				label: 'Tatap titik jauh di luar layar',
				sub: 'Sekitar 6 meter · berkedip perlahan',
				detail: 'Aturan 20-20-20 untuk meredakan lelah visual'
			};
		}

		if (current.id === 'regangan') {
			if (elapsedSec < 15) {
				return {
					label: 'Putar bahu ke belakang',
					sub: '5 putaran pelan · jangan terburu-buru',
					detail: 'Tahap 1 dari 3 · lepas ketegangan pundak'
				};
			}
			if (elapsedSec < 30) {
				return {
					label: 'Miringkan kepala ke kanan',
					sub: 'Rasakan tarikan lembut sisi kiri leher',
					detail: 'Tahap 2 dari 3 · jaga napas tetap teratur'
				};
			}
			return {
				label: 'Miringkan kepala ke kiri',
				sub: 'Lemaskan rahang dan pundakmu',
				detail: 'Tahap 3 dari 3 · hampir selesai'
			};
		}

		return {
			label: 'Beri ruang untuk pikiranmu',
			sub: 'Pilih satu hal yang wajar ditunda ke besok',
			detail: 'Tidak semua daftar tugas harus selesai malam ini'
		};
	});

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

	function markCompleted(id: MicroBreakItem['id']) {
		if (!completedIds.includes(id)) {
			completedIds = [...completedIds, id];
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
				markCompleted(current.id);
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

	function nextBreak() {
		selectBreak((idx + 1) % MICRO_BREAKS.length, false);
	}

	function cancelBreak() {
		stop();
		mode = 'prompt';
	}

	function completeNow() {
		stop();
		elapsedSec = current.durationSec;
		leftSec = 0;
		mode = 'done';
		markCompleted(current.id);
		toast.push(`Jeda "${current.title}" tercatat.`, 'teal');
	}

	onDestroy(stop);
</script>

<section
	aria-label="Langkah ringan hari ini"
	class="ritual-shell relative overflow-hidden rounded-[22px] border border-border bg-surface shadow-soft print:hidden {isBanner
		? 'grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr]'
		: 'flex flex-col'} {className}"
>
	<!-- Panggung utama ritual (kiri di banner, atas di compact) -->
	<div class="relative flex flex-col justify-between gap-5 overflow-hidden p-5 sm:p-7">
		<!-- Motif riak air tipis khas Mindscape di sudut kanan atas -->
		<svg
			viewBox="0 0 260 200"
			aria-hidden="true"
			class="pointer-events-none absolute -top-6 -right-8 h-48 w-64 text-teal/15"
		>
			<circle cx="210" cy="40" r="46" fill="none" stroke="currentColor" stroke-width="1" />
			<circle cx="210" cy="40" r="82" fill="none" stroke="currentColor" stroke-width="1" opacity="0.7" />
			<circle cx="210" cy="40" r="120" fill="none" stroke="currentColor" stroke-width="1" opacity="0.45" />
		</svg>
		<div
			aria-hidden="true"
			class="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full blur-3xl"
			style="background: radial-gradient(circle, var(--ambient-teal) 0%, transparent 72%);"
		></div>

		<!-- Baris metadata editorial (tanpa uppercase kaku) -->
		<div class="relative z-10 flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-2.5">
				<span class="size-2 rounded-full {meta.dotClass}" aria-hidden="true"></span>
				<span class="text-[13px] font-medium text-ink-2">Langkah ringan hari ini</span>
				<span aria-hidden="true" class="text-border-strong">·</span>
				<span class="font-metric text-xs text-ink-3">{meta.index} / 0{MICRO_BREAKS.length}</span>
			</div>

			{#if completedIds.length > 0}
				<span
					class="font-metric inline-flex items-center gap-1.5 rounded-full border border-teal/35 bg-teal-subtle px-2.5 py-1 text-[11px] leading-none text-teal"
				>
					<Check class="size-3" aria-hidden="true" />
					{completedIds.length}/{MICRO_BREAKS.length} selesai
				</span>
			{:else}
				<span class="font-metric text-xs text-ink-3">{current.durationLabel}</span>
			{/if}
		</div>

		<!-- Konten utama panggung -->
		{#if mode === 'active'}
			<div class="anim-fade-up relative z-10 flex flex-col gap-5 py-1 sm:flex-row sm:items-center sm:gap-6">
				<!-- Cincin progres SVG + halo napas organik -->
				<div class="relative flex size-24 shrink-0 items-center justify-center">
					{#if current.id === 'napas'}
						<span class="breath-halo absolute inset-0 rounded-full bg-teal/20" aria-hidden="true"></span>
					{/if}
					<svg viewBox="0 0 96 96" class="size-24 -rotate-90" aria-hidden="true">
						<circle cx="48" cy="48" r={RING_R} fill="none" stroke="var(--border)" stroke-width="4" />
						<circle
							cx="48"
							cy="48"
							r={RING_R}
							fill="none"
							stroke={meta.ringStroke}
							stroke-width="4.5"
							stroke-linecap="round"
							stroke-dasharray={RING_C}
							stroke-dashoffset={ringDashOffset}
							class="transition-[stroke-dashoffset] duration-700 ease-out"
						/>
					</svg>
					<span
						class="font-metric absolute text-[17px] font-semibold text-heading"
						aria-label="Sisa waktu {formatTimer(leftSec)}"
					>
						{formatTimer(leftSec)}
					</span>
				</div>

				<div class="min-w-0 flex-1 space-y-1.5">
					<p class="font-display text-[22px] leading-[28px] font-medium text-heading" aria-live="polite">
						{liveCue.label}
					</p>
					<p class="text-sm text-ink-2">{liveCue.sub}</p>
					<p class="font-metric pt-0.5 text-[11px] text-ink-3">{liveCue.detail}</p>
				</div>
			</div>

			<div class="relative z-10 flex flex-wrap items-center gap-2 pt-1">
				<Button variant="deep" shape="pill" icon={Check} onclick={completeNow} class="px-5">Selesai</Button>
				<button
					type="button"
					onclick={() => ambient.toggle('ocean')}
					aria-pressed={ambient.playing}
					class="press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-[var(--dur-state)] {ambient.playing
						? 'border-teal/50 bg-teal-subtle text-teal'
						: 'border-border bg-canvas text-ink-2 hover:border-border-strong hover:text-heading'}"
				>
					{#if ambient.playing}
						<Volume2 class="size-3.5" aria-hidden="true" />
						<span>Ombak aktif</span>
					{:else}
						<VolumeX class="size-3.5" aria-hidden="true" />
						<span>Suara ombak</span>
					{/if}
				</button>
				<button
					type="button"
					onclick={cancelBreak}
					class="press inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-medium text-ink-3 transition-colors hover:bg-canvas hover:text-heading"
				>
					<X class="size-3.5" aria-hidden="true" />
					<span>Batal</span>
				</button>
			</div>
		{:else if mode === 'done'}
			<div class="anim-fade-up relative z-10 space-y-2 py-1">
				<p class="font-display text-[24px] leading-[30px] font-medium text-heading text-balance sm:text-[26px]">
					Semoga kepalamu terasa sedikit <em class="font-normal text-teal italic">lebih lega.</em>
				</p>
				<p class="max-w-[46ch] text-sm leading-relaxed text-ink-2">{current.why}</p>
			</div>

			<div class="relative z-10 flex flex-wrap items-center gap-2.5 pt-1">
				<Button variant="deep" shape="pill" icon={ArrowRight} onclick={nextBreak} class="px-5">
					Lanjut ritual berikutnya
				</Button>
				<Button variant="outline" shape="pill" icon={RotateCcw} onclick={startBreak}>Ulangi</Button>
			</div>
		{:else}
			<div class="relative z-10 space-y-2.5">
				<h3 class="font-display text-[24px] leading-[1.18] font-medium tracking-[-0.015em] text-heading sm:text-[28px]">
					{meta.headlineLead} <em class="font-normal italic {meta.accentTextClass}">{meta.headlineAccent}</em>
				</h3>
				<p class="max-w-[48ch] text-[15px] leading-[24px] text-pretty text-ink-2">
					{current.instruction}
				</p>
				<p class="text-xs leading-relaxed text-ink-3">{current.why}</p>
			</div>

			<div class="relative z-10 flex flex-wrap items-center gap-2.5 pt-1">
				<Button variant="deep" shape="pill" icon={Play} onclick={startBreak} class="px-5">
					<span>Mulai</span>
					<span class="font-metric opacity-80">· {current.durationLabel}</span>
				</Button>

				<button
					type="button"
					onclick={() => ambient.toggle('ocean')}
					aria-pressed={ambient.playing}
					class="press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-[var(--dur-state)] {ambient.playing
						? 'border-teal/50 bg-teal-subtle text-teal'
						: 'border-border bg-canvas text-ink-2 hover:border-border-strong hover:text-heading'}"
				>
					{#if ambient.playing}
						<Volume2 class="size-3.5" aria-hidden="true" />
						<span>Ombak aktif</span>
					{:else}
						<VolumeX class="size-3.5" aria-hidden="true" />
						<span>Suara ombak</span>
					{/if}
				</button>

				{#if current.id === 'napas'}
					<button
						type="button"
						onclick={() => calmModal.show(1)}
						class="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-2 transition-colors hover:bg-canvas hover:text-heading"
					>
						<Maximize2 class="size-3.5" aria-hidden="true" />
						<span>Layar penuh</span>
					</button>
				{/if}

				{#if isCurrentDone}
					<span class="font-metric ml-auto inline-flex items-center gap-1 text-xs text-teal">
						<Check class="size-3.5" aria-hidden="true" />
						Sudah dicoba
					</span>
				{/if}
			</div>
		{/if}
	</div>

	<!-- Indeks 4 Ritual (panel kanan di banner, baris selector ringkas di compact) -->
	{#if isBanner}
		<div
			role="tablist"
			aria-label="Pilih ritual latihan ringan"
			class="flex flex-col justify-center gap-1.5 border-t border-border bg-canvas/60 p-3 sm:p-4 lg:border-t-0 lg:border-l"
		>
			<div class="grid grid-cols-2 gap-1.5 lg:grid-cols-1 lg:gap-1">
				{#each MICRO_BREAKS as item, i (item.id)}
					{@const itemMeta = RITUAL_META[item.id]}
					{@const Icon = itemMeta.icon}
					{@const active = i === idx % MICRO_BREAKS.length}
					{@const done = completedIds.includes(item.id)}
					<button
						type="button"
						role="tab"
						aria-selected={active}
						onclick={() => selectBreak(i, mode === 'active')}
						class="group press flex min-h-11 items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-all duration-150 {active
							? 'border-border-strong bg-surface shadow-soft'
							: 'border-transparent bg-transparent hover:border-border/80 hover:bg-surface/65'}"
					>
						<span
							class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors {active
								? itemMeta.iconActiveClass
								: 'border-border bg-surface text-ink-3 group-hover:text-heading'}"
						>
							{#if done}
								<Check class="size-3.5 text-teal" aria-hidden="true" />
							{:else}
								<Icon class="size-3.5" aria-hidden="true" />
							{/if}
						</span>

						<div class="min-w-0 flex-1">
							<div class="flex items-baseline justify-between gap-2">
								<span class="truncate text-[13px] font-semibold {active ? 'text-heading' : 'text-ink-2 group-hover:text-heading'}">
									{itemMeta.shortTitle}
								</span>
								<span class="font-metric shrink-0 text-[11px] {active ? itemMeta.accentTextClass : 'text-ink-3'}">
									{itemMeta.durationShort}
								</span>
							</div>
							<p class="hidden truncate text-[11px] text-ink-3 lg:block">{itemMeta.subtitle}</p>
						</div>
					</button>
				{/each}
			</div>
		</div>
	{:else}
		<!-- Mode compact (Focus Room): 4 selector ramping di bagian bawah -->
		<div
			role="tablist"
			aria-label="Pilih ritual latihan ringan"
			class="grid grid-cols-2 gap-1.5 border-t border-border bg-canvas/60 p-2.5 sm:grid-cols-4"
		>
			{#each MICRO_BREAKS as item, i (item.id)}
				{@const itemMeta = RITUAL_META[item.id]}
				{@const Icon = itemMeta.icon}
				{@const active = i === idx % MICRO_BREAKS.length}
				{@const done = completedIds.includes(item.id)}
				<button
					type="button"
					role="tab"
					aria-selected={active}
					onclick={() => selectBreak(i, mode === 'active')}
					class="press inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 {active
						? 'border-border-strong bg-surface text-heading shadow-soft'
						: 'border-transparent text-ink-2 hover:bg-surface/65 hover:text-heading'}"
				>
					{#if done}
						<Check class="size-3.5 shrink-0 text-teal" aria-hidden="true" />
					{:else}
						<Icon class="size-3.5 shrink-0 {active ? 'text-teal' : 'text-ink-3'}" aria-hidden="true" />
					{/if}
					<span class="truncate">{itemMeta.shortTitle.split(' ')[0]}</span>
				</button>
			{/each}
		</div>
	{/if}
</section>

<style>
	/* Siklus napas 12 detik: 0-33.3% tarik (4s), 33.3-50% tahan (2s), 50-100% hembuskan (6s). */
	@keyframes breath-halo {
		0%,
		100% {
			transform: scale(0.84);
			opacity: 0.16;
		}
		33.33% {
			transform: scale(1.12);
			opacity: 0.42;
		}
		50% {
			transform: scale(1.12);
			opacity: 0.34;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.breath-halo {
			animation: breath-halo 12s ease-in-out infinite;
		}
	}
</style>
