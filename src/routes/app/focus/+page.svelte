<script lang="ts">
	import {
		ArrowLeft,
		ChevronDown,
		Eye,
		EyeOff,
		Lock,
		Monitor,
		Moon,
		ShieldCheck,
		Sun,
		Wind
	} from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { fade, slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import HelpButton from '#lib/components/domain/HelpButton.svelte';
	import FocusTimer from '#lib/components/domain/FocusTimer.svelte';
	import TaskList from '#lib/components/domain/TaskList.svelte';
	import MicroBreakCard from '#lib/components/domain/MicroBreakCard.svelte';
	import AmbientSoundControl from '#lib/components/domain/AmbientSoundControl.svelte';
	import { INITIAL_FOCUS_TASKS, TODAY_SUMMARY } from '#lib/mock/demo.js';
	import { checkSafetyText } from '#lib/safety.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { reveal } from '#lib/utils/reveal.js';
	import type { FocusTask } from '#lib/types/domain.js';

	let tasks = $state<FocusTask[]>(INITIAL_FOCUS_TASKS.map((t) => ({ ...t })));
	let notes = $state('');
	let sensingPaused = $state(false);
	let quietMode = $state(false);
	let signalOpen = $state(false);
	let showMicroBreak = $state(false);
	let mobileTab = $state<'catatan' | 'tugas' | 'sinyal'>('catatan');

	const hasAnySensingConsent = $derived(
		consent.state.typing || consent.state.tabSwitch || consent.state.idle
	);
	const sensingActive = $derived(!sensingPaused && hasAnySensingConsent);

	const activeTask = $derived(tasks.find((t) => !t.done) ?? null);
	const activeTaskTitle = $derived(activeTask ? activeTask.title : 'Refleksi bebas');
	const timerEyebrow = $derived(
		activeTask?.category === 'ringan'
			? 'SESI FOKUS · TUGAS RINGAN'
			: 'SESI FOKUS · TUGAS BERAT (JAM EMAS)'
	);

	const signalRows = $derived([
		{
			id: 'wpm',
			label: 'Kecepatan ketik',
			enabled: consent.state.typing,
			value: `${TODAY_SUMMARY.typing.wpm} WPM`,
			baseline: `baseline ${TODAY_SUMMARY.typing.baselineWpm} WPM`
		},
		{
			id: 'pause',
			label: 'Rasio koreksi & jeda',
			enabled: consent.state.typing,
			value: `${formatNumber(TODAY_SUMMARY.typing.errorRatePct, 1)}% · ${TODAY_SUMMARY.typing.pauseMs} ms`,
			baseline: `baseline ${formatNumber(TODAY_SUMMARY.typing.baselineErrorPct, 1)}% · ${TODAY_SUMMARY.typing.baselinePauseMs} ms`
		},
		{
			id: 'tab',
			label: 'Perpindahan tab',
			enabled: consent.state.tabSwitch,
			value: `${TODAY_SUMMARY.windowSignals.tabLeavePerWindow}x / 5 mnt`,
			baseline: `baseline ${TODAY_SUMMARY.windowSignals.baselineTabLeave}x`
		},
		{
			id: 'idle',
			label: 'Waktu diam',
			enabled: consent.state.idle,
			value: `${TODAY_SUMMARY.windowSignals.idleRatioPct}%`,
			baseline: `baseline ${TODAY_SUMMARY.windowSignals.baselineIdlePct}%`
		}
	]);

	const themeCycle: ThemeChoice[] = ['light', 'dark', 'system'];
	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}

	function toggleSensingPause() {
		if (!hasAnySensingConsent) {
			goto('/app/privasi');
			return;
		}
		sensingPaused = !sensingPaused;
		toast.push(
			sensingPaused
				? 'Sensing agregat dijeda sementara. Isi ketikan tetap tidak direkam.'
				: 'Sensing agregat aktif kembali untuk ritme 5 menitan.',
			sensingPaused ? 'neutral' : 'teal'
		);
	}

	function toggleQuietMode() {
		quietMode = !quietMode;
		if (quietMode) {
			mobileTab = 'catatan';
		}
		toast.push(
			quietMode
				? 'Mode Hening aktif — panel samping disembunyikan agar fokus lebih tenang.'
				: 'Mode Hening dimatikan — panel tugas & sinyal ditampilkan kembali.',
			'neutral'
		);
	}

	function handleNotesInput() {
		// Deteksi safety deterministik (rule-based) tanpa LLM.
		const res = checkSafetyText(notes);
		if (res.triggered) {
			goto('/bantuan?from=catatan');
		}
	}

	function handleSessionComplete() {
		showMicroBreak = true;
	}
</script>

<svelte:head>
	<title>Focus Room · Mindscape</title>
</svelte:head>

<div class="flex flex-col">
	<!-- Header imersif 3-bagian bergaya Stitch (tanpa sidebar & bottom nav) -->
	<header
		class="-mx-4 -mt-6 border-b border-border bg-surface px-4 sm:-mx-8 sm:-mt-8 sm:px-8 lg:-mx-10 lg:-mt-10 lg:px-10"
	>
		<div class="mx-auto flex min-h-16 max-w-[1200px] items-center justify-between gap-2 py-2">
			<!-- Kiri: Kembali ke Ringkasan -->
			<div class="flex items-center justify-start">
				<a
					href="/app"
					aria-label="Kembali ke Ringkasan"
					class="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading sm:px-3.5"
				>
					<ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
					<span class="hidden sm:inline">Kembali ke Ringkasan</span>
				</a>
			</div>

			<!-- Tengah: Judul Fraunces -->
			<div class="flex shrink-0 items-center justify-center">
				<h1 class="font-display text-headline-md font-medium whitespace-nowrap text-heading">
					Focus Room
				</h1>
			</div>

			<!-- Kanan: Pill sensing + Mode Hening + Tema + Bantuan -->
			<div class="flex items-center justify-end gap-1.5 sm:gap-2">
				<!-- Pill sensing agregat (desktop) -->
				<div
					class="hidden items-center gap-2 rounded-full border py-1 pr-1.5 pl-3.5 text-xs whitespace-nowrap transition-colors duration-[var(--dur-state)] xl:inline-flex {sensingActive
						? 'border-teal/40 bg-teal-subtle text-teal'
						: sensingPaused
							? 'border-amber/40 bg-amber-tint text-amber-ink'
							: 'border-border bg-subtle text-ink-2'}"
				>
					<span class="inline-flex items-center gap-2 font-medium">
						<span
							class="inline-block size-1.5 rounded-full {sensingActive
								? 'bg-[#14B8A6]'
								: sensingPaused
									? 'bg-amber'
									: 'bg-ink-3'}"
							aria-hidden="true"
						></span>
						{#if sensingActive}
							<span>Sensing agregat aktif · Isi ketikan tidak direkam</span>
						{:else if sensingPaused}
							<span>Sensing agregat dijeda</span>
						{:else}
							<span>Sensing nonaktif (Pusat Privasi)</span>
						{/if}
					</span>
					<button
						type="button"
						onclick={toggleSensingPause}
						class="press inline-flex items-center justify-center rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-[var(--dur-state)] {sensingActive
							? 'border-teal/40 bg-surface text-heading hover:bg-canvas'
							: 'border-border-strong bg-surface text-heading hover:bg-canvas'}"
					>
						{#if !hasAnySensingConsent}
							Atur izin
						{:else if sensingPaused}
							Lanjutkan
						{:else}
							Jeda sensing
						{/if}
					</button>
				</div>

				<!-- Suara ambient sintetis (hujan / ombak / ruang hening) -->
				<AmbientSoundControl />

				<!-- Tombol Mode Hening -->
				<button
					type="button"
					aria-pressed={quietMode}
					onclick={toggleQuietMode}
					class="press inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-[var(--dur-state)] {quietMode
						? 'border-transparent bg-btn-deep text-on-btn-deep'
						: 'border-border-strong bg-surface text-heading hover:bg-canvas'}"
				>
					{#if quietMode}
						<Eye class="size-3.5 shrink-0" aria-hidden="true" />
					{:else}
						<EyeOff class="size-3.5 shrink-0" aria-hidden="true" />
					{/if}
					<span>Mode Hening</span>
				</button>

				<!-- Toggle tema -->
				<button
					type="button"
					onclick={nextTheme}
					aria-label="Ganti tema tampilan"
					title="Ganti tema ({theme.choice})"
					class="inline-flex size-9 items-center justify-center rounded-full border border-border bg-surface text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-canvas hover:text-heading"
				>
					{#if theme.choice === 'light'}
						<Sun class="size-4" aria-hidden="true" />
					{:else if theme.choice === 'dark'}
						<Moon class="size-4" aria-hidden="true" />
					{:else}
						<Monitor class="size-4" aria-hidden="true" />
					{/if}
				</button>

				<!-- Tombol bantuan tenang (compact) -->
				<HelpButton compact class="!size-9 !min-h-9" />
			</div>
		</div>
	</header>

	<!-- Strip privasi ringkas untuk layar < xl (sesuai Stitch Mobile) -->
	<div class="mt-4 flex justify-center xl:hidden">
		<div
			class="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border py-1 pr-1.5 pl-3 text-xs {sensingActive
				? 'border-teal/40 bg-teal-subtle text-teal'
				: sensingPaused
					? 'border-amber/40 bg-amber-tint text-amber-ink'
					: 'border-border bg-subtle text-ink-2'}"
		>
			<span class="inline-flex items-center gap-1.5 font-medium">
				<span
					class="size-1.5 shrink-0 rounded-full {sensingActive
						? 'bg-[#14B8A6]'
						: sensingPaused
							? 'bg-amber'
							: 'bg-ink-3'}"
					aria-hidden="true"
				></span>
				{#if sensingActive}
					<span>Sensing agregat aktif · Isi ketikan tidak direkam</span>
				{:else if sensingPaused}
					<span>Sensing agregat dijeda</span>
				{:else}
					<span>Sensing nonaktif</span>
				{/if}
			</span>
			<button
				type="button"
				onclick={toggleSensingPause}
				class="rounded-full border border-teal/35 bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-heading hover:bg-canvas"
			>
				{#if !hasAnySensingConsent}
					Privasi
				{:else if sensingPaused}
					Lanjut
				{:else}
					Jeda
				{/if}
			</button>
		</div>
	</div>

	<!-- Area kerja utama: 66/34 di desktop, terpusat saat Mode Hening -->
	<div
		class="mx-auto mt-5 w-full transition-all duration-[var(--dur-drawer)] sm:mt-7 {quietMode
			? 'max-w-[740px]'
			: 'grid max-w-[1200px] grid-cols-1 items-start gap-5 lg:grid-cols-[66fr_34fr] lg:gap-8'}"
	>
		<!-- Kolom kiri utama (Timer + Tab mobile + Catatan) -->
		<div class="flex flex-col gap-5 sm:gap-6">
			<div use:reveal={{ y: 10 }}>
				<FocusTimer
					defaultMinutes={45}
					sessionLabel={timerEyebrow}
					onComplete={handleSessionComplete}
				/>
			</div>

			<!-- Switcher 3-tab mobile (hanya < lg dan saat Mode Hening mati) -->
			{#if !quietMode}
				<div
					role="tablist"
					aria-label="Panel pendukung fokus"
					class="grid w-full grid-cols-3 gap-1 rounded-full border border-border bg-surface p-1 shadow-soft lg:hidden"
				>
					<button
						type="button"
						role="tab"
						aria-selected={mobileTab === 'catatan'}
						onclick={() => (mobileTab = 'catatan')}
						class="h-10 rounded-full text-xs font-semibold transition-colors duration-[var(--dur-state)] {mobileTab === 'catatan'
							? 'bg-btn-deep text-on-btn-deep'
							: 'text-ink-2 hover:text-heading'}"
					>
						Catatan
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mobileTab === 'tugas'}
						onclick={() => (mobileTab = 'tugas')}
						class="h-10 rounded-full text-xs font-semibold transition-colors duration-[var(--dur-state)] {mobileTab === 'tugas'
							? 'bg-btn-deep text-on-btn-deep'
							: 'text-ink-2 hover:text-heading'}"
					>
						Tugas ({tasks.length})
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mobileTab === 'sinyal'}
						onclick={() => {
							mobileTab = 'sinyal';
							signalOpen = true;
						}}
						class="h-10 rounded-full text-xs font-semibold transition-colors duration-[var(--dur-state)] {mobileTab === 'sinyal'
							? 'bg-btn-deep text-on-btn-deep'
							: 'text-ink-2 hover:text-heading'}"
					>
						Sinyal
					</button>
				</div>
			{/if}

			<!-- Kartu Catatan Sesi -->
			<section
				aria-label="Catatan sesi"
				class="flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 {quietMode || mobileTab === 'catatan'
					? 'flex'
					: 'hidden lg:flex'}"
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<label for="focus-notes" class="font-display text-headline-md font-medium text-heading">
						Catatan sesi ini — <AccentText>{activeTaskTitle}</AccentText>
					</label>
					<span
						class="font-metric rounded-full border border-teal/40 bg-teal-subtle px-2.5 py-1 text-xs leading-none text-teal"
					>
						Lokal
					</span>
				</div>

				<textarea
					id="focus-notes"
					bind:value={notes}
					oninput={handleNotesInput}
					placeholder="Tulis poin pikiran atau ringkasan kerja selama sesi berlangsung..."
					class="min-h-[210px] w-full resize-y rounded-xl border border-border bg-canvas p-4 text-[15px] leading-relaxed text-ink placeholder:text-ink-3 transition-colors duration-[var(--dur-state)] focus:border-ocean focus:outline-none sm:min-h-[240px]"
				></textarea>

				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs text-ink-2">
						Tersimpan lokal di browser · Hanya ritme waktu &amp; jeda yang dihitung
					</span>
					<button
						type="button"
						onclick={() => (showMicroBreak = !showMicroBreak)}
						class="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 text-xs font-medium text-ink-2 transition-colors duration-[var(--dur-state)] hover:border-border-strong hover:text-heading"
					>
						<Wind class="size-3.5 text-teal" aria-hidden="true" />
						<span>{showMicroBreak ? 'Tutup jeda napas' : 'Jeda singkat'}</span>
					</button>
				</div>
			</section>

			<!-- Kartu Micro-break muncul tenang saat sesi selesai atau diminta -->
			{#if showMicroBreak}
				<div transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}>
					<MicroBreakCard />
				</div>
			{/if}
		</div>

		<!-- Kolom kanan (Tugas + Sinyal agregat terlipat); disembunyikan halus saat Mode Hening -->
		{#if !quietMode}
			<aside
				transition:fade={{ duration: motionSafe(DURATION.drawer) }}
				class="flex flex-col gap-5 sm:gap-6"
			>
				<div class={mobileTab === 'tugas' ? 'block' : 'hidden lg:block'}>
					<TaskList bind:tasks />
				</div>

				<!-- Kartu Sinyal Agregat (window 5 menit) terlipat bergaya Stitch -->
				<section
					aria-label="Sinyal agregat (window 5 menit)"
					class="flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 {mobileTab === 'sinyal'
						? 'flex'
						: 'hidden lg:flex'}"
				>
					<div class="flex items-start justify-between gap-3">
						<div class="space-y-1">
							<h2 class="font-display text-[18px] leading-[24px] font-medium text-heading">
								Sinyal agregat (window 5 menit)
							</h2>
							<p class="text-xs text-ink-3">
								{#if sensingPaused}
									Sensing dijeda sementara agar kamu bisa bekerja tanpa pembacaan ritme.
								{:else if !hasAnySensingConsent}
									Izin sinyal dimatikan di Pusat Privasi.
								{:else}
									Diciutkan agar kamu tetap fokus pada tugas.
								{/if}
							</p>
						</div>

						<button
							type="button"
							aria-expanded={signalOpen}
							onclick={() => (signalOpen = !signalOpen)}
							class="press inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-canvas px-3 py-1.5 text-xs font-medium whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
						>
							<span>{signalOpen ? 'Tutup' : 'Lihat metrik'}</span>
							<ChevronDown
								class="size-3.5 transition-transform duration-[var(--dur-drawer)] {signalOpen ? 'rotate-180' : ''}"
								aria-hidden="true"
							/>
						</button>
					</div>

					{#if signalOpen}
						<div
							transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
							class="flex flex-col gap-3 border-t border-border pt-3"
						>
							{#if sensingPaused}
								<div class="flex flex-col gap-2.5 rounded-xl border border-amber/40 bg-amber-tint p-3.5 text-xs text-amber-ink">
									<p class="leading-relaxed">
										Pembacaan sinyal agregat sedang dijeda untuk sesi ini. Tidak ada metrik yang diperbarui sampai kamu melanjutkannya.
									</p>
									<div>
										<button
											type="button"
											onclick={toggleSensingPause}
											class="rounded-full border border-amber/50 bg-surface px-3 py-1 text-xs font-semibold text-heading hover:bg-canvas"
										>
											Lanjutkan sensing
										</button>
									</div>
								</div>
							{:else}
								<p class="flex items-start gap-2 text-xs leading-relaxed text-ink-2">
									<ShieldCheck class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
									<span>Hanya statistik waktu dan jumlah yang dihitung. Isi ketikan tidak pernah direkam.</span>
								</p>

								<div class="grid grid-cols-2 gap-2.5">
									{#each signalRows as row (row.id)}
										<div
											class="rounded-xl border border-border p-3 {row.enabled
												? 'bg-canvas'
												: 'bg-subtle/60 opacity-80'}"
										>
											<div class="flex items-center justify-between gap-1">
												<span class="text-[11px] font-medium text-ink-2">{row.label}</span>
												{#if !row.enabled}
													<Pill tone="neutral" icon={Lock} class="!px-1.5 !py-0.5 !text-[10px]">Mati</Pill>
												{/if}
											</div>
											{#if row.enabled}
												<p class="font-metric mt-1 text-sm font-semibold text-heading">{row.value}</p>
												<p class="font-metric mt-0.5 text-[11px] text-ink-3">{row.baseline}</p>
											{:else}
												<p class="mt-1 text-[11px] leading-snug text-ink-3">
													Aktifkan di <a href="/app/privasi" class="text-ocean underline">Privasi</a>.
												</p>
											{/if}
										</div>
									{/each}
								</div>
							{/if}
						</div>
					{/if}
				</section>
			</aside>
		{/if}
	</div>
</div>
