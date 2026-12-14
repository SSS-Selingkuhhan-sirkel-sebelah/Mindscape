<script lang="ts">
	import { Pause, Play, RotateCcw, SlidersHorizontal, Minus, Plus, Check, Wind } from '@lucide/svelte';
	import { onDestroy, untrack } from 'svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import RingTimer from '#lib/components/domain/RingTimer.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import { calmModal } from '#lib/stores/calm.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	type TimerStatus = 'idle' | 'running' | 'paused' | 'done';

	type Props = {
		defaultMinutes?: number;
		sessionLabel?: string;
		onComplete?: (minutes: number) => void;
		onStatusChange?: (status: TimerStatus) => void;
		class?: string;
	};

	let {
		defaultMinutes = 45,
		sessionLabel = 'SESI FOKUS · TUGAS BERAT (JAM EMAS)',
		onComplete,
		onStatusChange,
		class: className = ''
	}: Props = $props();

	const initialMin = untrack(() => Math.min(180, Math.max(1, Math.round(defaultMinutes))));
	let durationMinutes = $state(initialMin);
	let preset = $state<'25' | '45' | '50' | 'custom'>(
		initialMin === 25 ? '25' : initialMin === 45 ? '45' : initialMin === 50 ? '50' : 'custom'
	);
	let totalSec = $state(initialMin * 60);
	let remainingSec = $state(initialMin * 60);
	let status = $state<TimerStatus>('idle');
	let customOpen = $state(false);
	let customDraft = $state(String(initialMin));
	let timerId: ReturnType<typeof setInterval> | null = null;

	const presets: Array<{ value: '25' | '45' | '50'; label: string }> = [
		{ value: '25', label: '25 mnt' },
		{ value: '45', label: '45 mnt' },
		{ value: '50', label: '50 mnt' }
	];

	const mins = $derived(String(Math.floor(remainingSec / 60)).padStart(2, '0'));
	const secs = $derived(String(remainingSec % 60).padStart(2, '0'));
	const totalFormatted = $derived(`${String(durationMinutes).padStart(2, '0')}:00`);
	const hasElapsed = $derived(remainingSec < totalSec);
	const ringProgress = $derived(
		status === 'done'
			? 100
			: status === 'idle' && !hasElapsed
				? 100
				: totalSec > 0
					? (remainingSec / totalSec) * 100
					: 0
	);

	function setStatus(next: TimerStatus) {
		status = next;
		onStatusChange?.(next);
	}

	function stopInterval() {
		if (timerId) {
			clearInterval(timerId);
			timerId = null;
		}
	}

	function start() {
		customOpen = false;
		if (status === 'done' || remainingSec <= 0) {
			remainingSec = totalSec;
		}
		setStatus('running');
		stopInterval();
		timerId = setInterval(() => {
			if (remainingSec <= 1) {
				remainingSec = 0;
				finish(true);
			} else {
				remainingSec -= 1;
			}
		}, 1000);
	}

	function pause() {
		stopInterval();
		setStatus('paused');
	}

	function finish(natural = false) {
		if (!natural && status === 'idle' && !hasElapsed) {
			toast.push('Mulai sesi terlebih dahulu untuk mencatat durasi fokus.', 'neutral');
			return;
		}
		stopInterval();
		const elapsedMin = natural
			? Math.round(totalSec / 60)
			: Math.max(1, Math.round((totalSec - remainingSec) / 60));
		setStatus('done');
		toast.push(
			natural
				? `Sesi fokus ${Math.round(totalSec / 60)} menit selesai. Ambil napas sejenak.`
				: `Sesi diakhiri (${elapsedMin} menit tercatat lokal).`,
			'teal'
		);
		onComplete?.(elapsedMin);
	}

	function reset() {
		stopInterval();
		remainingSec = totalSec;
		setStatus('idle');
	}

	function changePreset(val: '25' | '45' | '50') {
		if (status === 'running') return;
		stopInterval();
		const m = Number(val);
		preset = val;
		durationMinutes = m;
		customDraft = String(m);
		customOpen = false;
		totalSec = m * 60;
		remainingSec = totalSec;
		setStatus('idle');
	}

	function toggleCustomEditor() {
		if (status === 'running') return;
		customDraft = String(durationMinutes);
		customOpen = !customOpen;
	}

	function stepCustom(delta: number) {
		const cur = Number.parseInt(customDraft, 10) || durationMinutes;
		const next = Math.min(180, Math.max(1, cur + delta));
		customDraft = String(next);
	}

	function applyCustomDuration(e?: SubmitEvent) {
		e?.preventDefault();
		if (status === 'running') return;
		const parsed = Number.parseInt(customDraft, 10);
		if (Number.isNaN(parsed) || parsed < 1 || parsed > 180) {
			toast.push('Masukkan durasi antara 1 hingga 180 menit.', 'amber');
			return;
		}
		stopInterval();
		durationMinutes = parsed;
		preset = parsed === 25 ? '25' : parsed === 45 ? '45' : parsed === 50 ? '50' : 'custom';
		totalSec = parsed * 60;
		remainingSec = totalSec;
		customOpen = false;
		setStatus('idle');
		toast.push(`Durasi fokus diatur ke ${parsed} menit.`, 'teal');
	}

	onDestroy(stopInterval);
</script>

<DeepPanel
	as="section"
	radius={20}
	aria-label="Timer fokus"
	class="flex flex-col items-center justify-center gap-5 px-5 py-8 text-center sm:gap-6 sm:px-8 sm:py-10 {className}"
>
	<!-- Kontur konsentris tenang di latar -->
	<svg
		viewBox="0 0 740 420"
		preserveAspectRatio="xMidYMid slice"
		class="pointer-events-none absolute inset-0 h-full w-full"
		aria-hidden="true"
	>
		<circle
			cx="370"
			cy="205"
			r="148"
			fill="none"
			stroke="#14B8A6"
			stroke-opacity="0.14"
			stroke-width="1"
			class={status === 'running' ? 'anim-ring' : ''}
		/>
		<circle
			cx="370"
			cy="205"
			r="200"
			fill="none"
			stroke="#38BDF8"
			stroke-opacity="0.10"
			stroke-width="1"
			class={status === 'running' ? 'anim-ring anim-ring-2' : ''}
		/>
		<circle
			cx="370"
			cy="205"
			r="256"
			fill="none"
			stroke="#14B8A6"
			stroke-opacity="0.07"
			stroke-width="1"
			class={status === 'running' ? 'anim-ring anim-ring-3' : ''}
		/>
	</svg>

	<!-- Pita gelombang lembut di dasar panel -->
	<div class="pointer-events-none absolute inset-x-0 bottom-0 h-32 opacity-85 sm:h-36" aria-hidden="true">
		<WaveArt variant="strip" marker={null} />
	</div>

	<!-- Eyebrow status sesi -->
	<div class="relative z-10 flex flex-col items-center gap-2">
		<Eyebrow onDeep tone={status === 'paused' ? 'amber' : 'teal'}>
			{#if status === 'paused'}
				SESI DITAHAN SEBENTAR
			{:else if status === 'done'}
				SESI SELESAI · SAATNYA JEDA
			{:else}
				{sessionLabel}
			{/if}
		</Eyebrow>
	</div>

	<!-- Cincin timer + angka mono besar + water ripple tenang saat selesai -->
	<div class="relative z-10 w-[216px] sm:w-[258px]">
		{#if status === 'done'}
			<span
				aria-hidden="true"
				class="anim-water-ripple pointer-events-none absolute inset-3 rounded-full border-2 border-[#2DD4BF]/65"
			></span>
			<span
				aria-hidden="true"
				class="anim-water-ripple-2 pointer-events-none absolute inset-3 rounded-full border border-[#38BDF8]/55"
			></span>
		{/if}
		<RingTimer progress={ringProgress} running={status === 'running'} size={258} class="!h-auto aspect-square !w-full">
			<button
				type="button"
				disabled={status === 'running'}
				onclick={toggleCustomEditor}
				title={status === 'running' ? 'Tahan sesi untuk mengubah durasi' : 'Klik untuk ubah durasi custom'}
				class="font-metric rounded-xl px-2 text-[52px] leading-none font-semibold tracking-tight text-white transition-opacity duration-[var(--dur-state)] hover:opacity-85 disabled:cursor-default disabled:hover:opacity-100 sm:text-[68px]"
				aria-live="off"
			>
				{mins}:{secs}
			</button>
			<span class="font-metric mt-2 text-[12px] leading-none text-[#99F6E4]">
				{#if status === 'done'}
					Selesai dari {totalFormatted}
				{:else if status === 'paused'}
					Ditahan · dari {totalFormatted}
				{:else}
					Sisa waktu dari {totalFormatted}
				{/if}
			</span>
		</RingTimer>
	</div>

	<!-- Pilihan preset halus 25 / 45 / 50 mnt + Custom -->
	<div class="relative z-10 flex flex-col items-center gap-2.5">
		<div
			role="group"
			aria-label="Pilih durasi sesi"
			class="inline-flex flex-wrap items-center justify-center gap-0.5 rounded-full border border-white/15 bg-white/8 p-0.5"
		>
			{#each presets as item (item.value)}
				{@const active = preset === item.value && !customOpen}
				<button
					type="button"
					aria-pressed={active}
					disabled={status === 'running'}
					onclick={() => changePreset(item.value)}
					class="font-metric rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors duration-[var(--dur-state)] disabled:cursor-not-allowed disabled:opacity-50 {active
						? 'bg-white/22 text-white'
						: 'text-[#99F6E4]/80 hover:bg-white/10 hover:text-white'}"
				>
					{item.label}
				</button>
			{/each}
			<button
				type="button"
				aria-expanded={customOpen}
				aria-pressed={preset === 'custom' || customOpen}
				disabled={status === 'running'}
				onclick={toggleCustomEditor}
				class="font-metric inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors duration-[var(--dur-state)] disabled:cursor-not-allowed disabled:opacity-50 {preset ===
					'custom' || customOpen
					? 'bg-white/22 text-white'
					: 'text-[#99F6E4]/80 hover:bg-white/10 hover:text-white'}"
			>
				<SlidersHorizontal class="size-3" aria-hidden="true" />
				<span>{preset === 'custom' ? `${durationMinutes} mnt` : 'Custom'}</span>
			</button>
		</div>

		{#if customOpen && status !== 'running'}
			<form
				onsubmit={applyCustomDuration}
				transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
				class="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3 py-2"
			>
				<button
					type="button"
					onclick={() => stepCustom(-5)}
					aria-label="Kurangi 5 menit"
					class="press inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
				>
					<Minus class="size-3.5" aria-hidden="true" />
				</button>

				<label for="custom-timer-minutes" class="sr-only">Durasi kustom dalam menit (1 sampai 180)</label>
				<div class="flex items-center gap-1.5 rounded-full border border-white/25 bg-black/20 px-3 py-1">
					<input
						id="custom-timer-minutes"
						type="number"
						min="1"
						max="180"
						inputmode="numeric"
						bind:value={customDraft}
						class="font-metric w-12 bg-transparent text-center text-sm font-semibold text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
					/>
					<span class="font-metric text-[11px] text-[#99F6E4]">mnt</span>
				</div>

				<button
					type="button"
					onclick={() => stepCustom(5)}
					aria-label="Tambah 5 menit"
					class="press inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
				>
					<Plus class="size-3.5" aria-hidden="true" />
				</button>

				<button
					type="submit"
					class="press inline-flex h-8 items-center gap-1 rounded-full bg-[#14B8A6] px-3 text-xs font-semibold text-[#0B1220] transition-colors duration-[var(--dur-state)] hover:bg-[#2DD4BF]"
				>
					<Check class="size-3.5" aria-hidden="true" />
					<span>Terapkan</span>
				</button>
			</form>
		{/if}
	</div>

	<!-- Tombol aksi pill bergaya Stitch -->
	<div class="relative z-10 grid w-full max-w-[340px] grid-cols-2 items-center gap-3 pt-1 sm:flex sm:w-auto sm:max-w-none sm:justify-center">
		{#if status === 'running'}
			<button
				type="button"
				onclick={pause}
				class="timer-primary-btn press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:px-7"
			>
				<Pause class="size-4" aria-hidden="true" />
				<span>Tahan sesi</span>
			</button>
			<button
				type="button"
				onclick={() => finish(false)}
				class="timer-secondary-btn press inline-flex min-h-11 items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:px-7"
			>
				Selesai sesi
			</button>
		{:else if status === 'paused'}
			<button
				type="button"
				onclick={start}
				class="timer-primary-btn press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:px-7"
			>
				<Play class="size-4" aria-hidden="true" />
				<span>Lanjutkan</span>
			</button>
			<button
				type="button"
				onclick={() => finish(false)}
				class="timer-secondary-btn press inline-flex min-h-11 items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:px-7"
			>
				Selesai sesi
			</button>
			<button
				type="button"
				onclick={reset}
				aria-label="Ulangi timer ke {totalFormatted}"
				title="Ulangi timer"
				class="timer-secondary-btn press col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors duration-[var(--dur-state)] sm:col-span-1 sm:min-h-11 sm:px-3.5"
			>
				<RotateCcw class="size-3.5" aria-hidden="true" />
				<span>Ulang</span>
			</button>
		{:else}
			<button
				type="button"
				onclick={start}
				class="timer-primary-btn press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:px-7"
			>
				<Play class="size-4" aria-hidden="true" />
				<span>{status === 'done' ? 'Mulai sesi baru' : 'Mulai sesi'}</span>
			</button>
			{#if status === 'done'}
				<button
					type="button"
					onclick={() => calmModal.show(1)}
					class="timer-secondary-btn press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)]"
				>
					<Wind class="size-4 text-[#5EEAD4]" aria-hidden="true" />
					<span>Napas 1 menit</span>
				</button>
			{:else}
				<button
					type="button"
					onclick={() => finish(false)}
					class="timer-secondary-btn press inline-flex min-h-11 items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:px-7 {status === 'idle' && !hasElapsed ? 'opacity-75' : ''}"
				>
					Selesai sesi
				</button>
			{/if}
		{/if}
	</div>
</DeepPanel>

<style>
	.timer-primary-btn {
		background: #ffffff;
		color: #0b3547;
		box-shadow: 0 8px 20px -6px rgba(0, 0, 0, 0.28);
	}
	.timer-primary-btn:hover {
		background: #f3f6f8;
	}

	.timer-secondary-btn {
		background: rgba(255, 255, 255, 0.1);
		border: 1px solid rgba(255, 255, 255, 0.25);
		color: #ffffff;
	}
	.timer-secondary-btn:hover {
		background: rgba(255, 255, 255, 0.18);
	}

	:global([data-theme='dark']) .timer-primary-btn {
		background: #38bdf8;
		color: #0b1220;
		box-shadow: 0 8px 20px -6px rgba(56, 189, 248, 0.35);
	}
	:global([data-theme='dark']) .timer-primary-btn:hover {
		background: #7dd3fc;
	}
	:global([data-theme='dark']) .timer-secondary-btn {
		background: rgba(11, 18, 32, 0.7);
		border-color: var(--border);
		color: var(--ink);
	}
	:global([data-theme='dark']) .timer-secondary-btn:hover {
		background: var(--subtle);
	}

	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .timer-primary-btn {
			background: #38bdf8;
			color: #0b1220;
			box-shadow: 0 8px 20px -6px rgba(56, 189, 248, 0.35);
		}
		:global(:root:not([data-theme='light'])) .timer-primary-btn:hover {
			background: #7dd3fc;
		}
		:global(:root:not([data-theme='light'])) .timer-secondary-btn {
			background: rgba(11, 18, 32, 0.7);
			border-color: var(--border);
			color: var(--ink);
		}
		:global(:root:not([data-theme='light'])) .timer-secondary-btn:hover {
			background: var(--subtle);
		}
	}
</style>
