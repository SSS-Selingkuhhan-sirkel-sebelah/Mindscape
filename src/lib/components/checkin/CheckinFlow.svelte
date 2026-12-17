<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Lock, Moon, Sun } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Button from '#lib/components/ui/Button.svelte';
	import HintBubble from '#lib/components/ui/HintBubble.svelte';
	import MoodSelector from '#lib/components/ui/MoodSelector.svelte';
	import TagChip from '#lib/components/ui/TagChip.svelte';
	import type { ActivityTagItem } from '#lib/api/mindscape.js';
	import {
		CARD_QUESTIONS,
		TOTAL_STEPS,
		createAutoAdvanceTimer,
		formatStepAnnouncement,
		formatStepLabel,
		getFinishLabel,
		getNavigation,
		isCardComplete,
		nextStep,
		prevStep,
		resolveBubbleAlign,
		shouldScheduleAutoAdvance,
		type CardAnswers,
		type CardStep
	} from '#lib/utils/checkinFlow.js';
	import { getScaleHint, getTagHint, type ScaleLevel } from '#lib/utils/checkinHints.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import CheckinScenery from './CheckinScenery.svelte';
	import StressSlider from './StressSlider.svelte';

	type SleepCalc = { valid: boolean; hours: number; label: string };

	type Props = {
		mood: number;
		energy: number;
		subjectiveStress: number;
		stressSlider: number;
		bedTime: string;
		wakeTime: string;
		selectedTags: string[];
		note: string;
		step: CardStep;
		energyAnswered: boolean;
		isUpdating: boolean;
		saving: boolean;
		errorMsg?: string;
		consentBlocked: boolean;
		consentMessage: string | null;
		sleepCalc: SleepCalc;
		activityTags: ActivityTagItem[];
		onfinish: () => void | Promise<void>;
		oncancel: () => void;
		onenableconsent: () => void | Promise<void>;
	};

	let {
		mood = $bindable(),
		energy = $bindable(),
		subjectiveStress = $bindable(),
		stressSlider = $bindable(),
		bedTime = $bindable(),
		wakeTime = $bindable(),
		selectedTags = $bindable(),
		note = $bindable(),
		step = $bindable(),
		energyAnswered = $bindable(),
		isUpdating,
		saving,
		errorMsg,
		consentBlocked,
		consentMessage,
		sleepCalc,
		activityTags,
		onfinish,
		oncancel,
		onenableconsent
	}: Props = $props();

	/** Judul per soal, disusun mengikuti CARD_QUESTIONS (Req 1.2). */
	const QUESTION_TITLES: Record<string, string> = {
		mood: 'Suasana hati',
		energy: 'Energi',
		stress: 'Stres',
		sleep: 'Jam tidur',
		tags: 'Aktivitas',
		note: 'Catatan'
	};

	function cardTitle(s: CardStep): string {
		return CARD_QUESTIONS[s].map((q) => QUESTION_TITLES[q] ?? q).join(' & ');
	}

	const answers = $derived<CardAnswers>({
		mood,
		energyAnswered,
		sleepValid: sleepCalc.valid
	});
	const nav = $derived(getNavigation(step));
	const canAdvance = $derived(isCardComplete(step, answers));
	const steps = Array.from({ length: TOTAL_STEPS }, (_, i) => (i + 1) as CardStep);

	/** Arah animasi: 1 maju, -1 mundur. Diatur sebelum `step` berubah. */
	let direction = $state<1 | -1>(1);
	/** Fokus hanya dipindahkan setelah user berpindah kartu, bukan saat pertama tampil. */
	let hasNavigated = false;

	/*
	 * Auto-advance Card 1 (Req 3.1 sampai 3.5). Dipicu dari handler pilihan, bukan $effect,
	 * agar Card 1 yang tampil lagi lewat "Kembali" tidak langsung maju (Req 3.4).
	 */
	const autoAdvance = createAutoAdvanceTimer(() => {
		if (step === 1) goTo(nextStep(step));
	});

	/** Menilai ulang auto-advance dari jawaban terbaru (Req 3.2). */
	function evaluateAutoAdvance(next: CardAnswers) {
		if (shouldScheduleAutoAdvance(step, next, isUpdating)) autoAdvance.schedule();
		else autoAdvance.cancel();
	}

	function selectMood(value: number | undefined) {
		mood = value ?? 0;
		// `answers` turunan belum tentu diperbarui, jadi jawaban disusun dari nilai baru.
		evaluateAutoAdvance({ mood, energyAnswered, sleepValid: sleepCalc.valid });
	}

	function selectEnergy(level: number) {
		energy = level;
		energyAnswered = true;
		evaluateAutoAdvance({ mood, energyAnswered: true, sleepValid: sleepCalc.valid });
	}

	onDestroy(() => autoAdvance.cancel());

	const LEVELS: ScaleLevel[] = [1, 2, 3, 4, 5];
	const moodHints = LEVELS.map((lvl) => getScaleHint('mood', lvl));
	const energyLabels = ['Sangat rendah', 'Rendah', 'Sedang', 'Baik', 'Penuh'];
	const MOOD_REQUIRED_MSG = 'Pilih suasana hatimu terlebih dahulu.';

	function goTo(target: CardStep) {
		// Meninggalkan Card 1 atau berpindah kartu membatalkan auto-advance tertunda (Req 3.5).
		autoAdvance.cancel();
		if (target === step) return;
		direction = target > step ? 1 : -1;
		hasNavigated = true;
		step = target;
	}

	function goNext() {
		if (!canAdvance) return;
		goTo(nextStep(step));
	}

	function goBack() {
		goTo(prevStep(step));
	}

	/** Memindahkan fokus ke Card_Title kartu baru (Req 4.1). */
	function focusTitle(node: HTMLElement) {
		if (hasNavigated) node.focus();
	}

	const FLY_OFFSET = 48;

	function toggleTag(tag: string) {
		if (selectedTags.includes(tag)) {
			selectedTags = selectedTags.filter((t) => t !== tag);
		} else {
			selectedTags = [...selectedTags, tag];
		}
	}

	/* Catatan terlipat default; tetap terbuka bila `note` sudah berisi (mis. Update_Mode). */
	let showNoteField = $state(false);

	/* Status muat tombol izin consent selama `onenableconsent` berjalan. */
	let enablingConsent = $state(false);
	async function handleEnableConsent() {
		if (enablingConsent) return;
		enablingConsent = true;
		try {
			await onenableconsent();
		} finally {
			enablingConsent = false;
		}
	}
</script>

<div class="flex flex-col gap-4">
	<!-- Indikator langkah (Req 1.4) -->
	<div class="flex items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<span class="font-metric text-sm font-semibold text-heading" aria-hidden="true">
				{formatStepLabel(step)}
			</span>
			<div class="flex items-center gap-1.5" aria-hidden="true">
				{#each steps as s (s)}
					<span
						class="h-2 rounded-full transition-[width,background-color] duration-[var(--dur-state)] {s ===
						step
							? 'w-6 bg-ocean'
							: s < step
								? 'w-2 bg-teal'
								: 'w-2 bg-border-strong'}"
					></span>
				{/each}
			</div>
		</div>

		{#if isUpdating}
			<button
				type="button"
				class="press rounded text-sm font-semibold text-ocean underline-offset-4 hover:underline"
				onclick={oncancel}
			>
				Batal
			</button>
		{/if}
	</div>

	<!-- Pengumuman perpindahan langkah untuk pembaca layar (Req 4.2) -->
	<p class="sr-only" aria-live="polite" aria-atomic="true">{formatStepAnnouncement(step)}</p>

	<!-- Tumpukan kartu: kartu masuk dan keluar menempati sel grid yang sama -->
	<div class="grid">
		{#key step}
			<section
				class="glass relative rounded-[var(--radius-card)] border p-5 [grid-area:1/1] sm:p-8"
				aria-labelledby="checkin-card-title-{step}"
				in:fly={{
					x: FLY_OFFSET * direction,
					duration: motionSafe(DURATION.drawer),
					easing: cubicOut
				}}
				out:fly={{
					x: -FLY_OFFSET * direction,
					duration: motionSafe(DURATION.drawer),
					easing: cubicOut
				}}
			>
				<CheckinScenery variant={step} />

				<div class="relative z-10 flex flex-col gap-6 sm:gap-7">
					<h2
						id="checkin-card-title-{step}"
						tabindex="-1"
						use:focusTitle
						class="font-display text-[20px] leading-[26px] font-semibold tracking-[-0.01em] text-heading outline-none focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-[22px] sm:leading-[28px]"
					>
						{cardTitle(step)}
					</h2>

					{#if step === 1}
						<!-- ============ Card 1: Mood dan Energi ============ -->
						<div data-question="mood">
							<!-- Pesan Mood wajib tampil dengan text-amber-ink lewat prop error (Req 2.4) -->
							<MoodSelector
								bind:value={() => mood, selectMood}
								hints={moodHints}
								error={canAdvance ? undefined : MOOD_REQUIRED_MSG}
							/>
						</div>
						<div data-question="energy" class="flex flex-col gap-2">
							<div class="flex items-baseline justify-between gap-2">
								<span id="energy-label-{step}" class="text-base font-semibold text-heading">
									Tingkat Energi
								</span>
								<span class="font-metric text-xs text-ink-2">
									{energyLabels[energy - 1]} · {energy}/5
								</span>
							</div>
							<div
								role="radiogroup"
								aria-labelledby="energy-label-{step}"
								class="grid grid-cols-5 gap-1 rounded-xl border border-border bg-canvas p-1"
							>
								{#each LEVELS as lvl, i (lvl)}
									{@const active = energy === lvl}
									<HintBubble
										text={getScaleHint('energy', lvl)}
										align={resolveBubbleAlign(i, LEVELS.length)}
									>
										{#snippet children({ describedby })}
											<button
												type="button"
												role="radio"
												aria-checked={active}
												aria-label="Energi {lvl} dari 5 ({energyLabels[lvl - 1]})"
												aria-describedby={describedby}
												onclick={() => selectEnergy(lvl)}
												class="font-metric press min-h-10 w-full rounded-lg text-sm font-semibold transition-all duration-[var(--dur-state)] {active
													? 'border border-border bg-surface text-heading shadow-soft'
													: 'border border-transparent text-ink-2 hover:text-heading'}"
											>
												{lvl}
											</button>
										{/snippet}
									</HintBubble>
								{/each}
							</div>
							<div
								class="flex items-center justify-between px-1 text-[11px] text-ink-3"
								aria-hidden="true"
							>
								<span>Rendah</span>
								<span>Sedang</span>
								<span>Penuh</span>
							</div>
						</div>
					{:else if step === 2}
						<!-- ============ Card 2: Stres dan Jam tidur ============ -->
						<div data-question="stress">
							<StressSlider bind:value={subjectiveStress} bind:slider={stressSlider} />
						</div>
						<!-- Jam tidur dan jam bangun, durasi dihitung otomatis lewat sleepCalc (Req 2.5) -->
						<div data-question="sleep" class="flex flex-col gap-2">
							<div class="flex items-baseline justify-between gap-2">
								<span id="sleep-label-{step}" class="text-base font-semibold text-heading">
									Jam tidur semalam
								</span>
								<span
									class="font-metric text-xs font-semibold {sleepCalc.valid
										? sleepCalc.hours < 6.5
											? 'text-amber-ink'
											: 'text-teal'
										: 'text-ink-3'}"
									aria-live="polite"
								>
									{sleepCalc.label}
								</span>
							</div>

							<div
								role="group"
								aria-labelledby="sleep-label-{step}"
								class="grid grid-cols-2 gap-2 rounded-xl border border-border bg-canvas p-1.5"
							>
								<label
									for="bed-time-{step}"
									class="flex flex-col gap-0.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 transition-colors focus-within:border-ocean"
								>
									<span class="inline-flex items-center gap-1 text-[11px] font-medium text-ink-3">
										<Moon class="size-3 text-ocean" aria-hidden="true" />
										Jam tidur
									</span>
									<input
										id="bed-time-{step}"
										type="time"
										bind:value={bedTime}
										required
										class="font-metric w-full bg-transparent text-sm font-semibold text-heading focus:outline-none"
									/>
								</label>

								<label
									for="wake-time-{step}"
									class="flex flex-col gap-0.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 transition-colors focus-within:border-ocean"
								>
									<span class="inline-flex items-center gap-1 text-[11px] font-medium text-ink-3">
										<Sun class="size-3 text-amber" aria-hidden="true" />
										Jam bangun
									</span>
									<input
										id="wake-time-{step}"
										type="time"
										bind:value={wakeTime}
										required
										class="font-metric w-full bg-transparent text-sm font-semibold text-heading focus:outline-none"
									/>
								</label>
							</div>

							<p class="px-1 text-[11px] text-ink-3">
								{#if sleepCalc.valid}
									Total <span class="font-metric font-medium text-ink-2">
										{formatNumber(sleepCalc.hours, 1)} jam
									</span> · Baseline personal 7,0 jam
								{:else}
									Masukkan jam tidur dan jam bangun untuk menghitung durasi.
								{/if}
							</p>
						</div>
					{:else}
						<!-- ============ Card 3: Tag dan Catatan (opsional, Req 2.6) ============ -->
						<div data-question="tags" class="flex flex-col gap-2.5">
							<span id="tags-label-{step}" class="text-base font-semibold text-heading">
								Tag Aktivitas
								<span class="font-normal text-ink-3 sm:hidden">(Opsional)</span>
								<span class="hidden font-normal text-ink-3 sm:inline">
									(Opsional · membantu baca pola)
								</span>
							</span>
							<div
								role="group"
								aria-labelledby="tags-label-{step}"
								class="flex flex-wrap items-center gap-2"
							>
								{#each activityTags as tag, i (tag.code)}
									<HintBubble
										text={getTagHint({
											code: tag.code,
											label: tag.label,
											category: tag.category
										})}
										align={resolveBubbleAlign(i, activityTags.length)}
									>
										{#snippet children({ describedby })}
											<TagChip
												selected={selectedTags.includes(tag.code)}
												onchange={() => toggleTag(tag.code)}
												{describedby}
											>
												{tag.label}
											</TagChip>
										{/snippet}
									</HintBubble>
								{/each}
							</div>
						</div>

						<!-- Catatan singkat, terlipat default -->
						<div data-question="note">
							{#if showNoteField || note.length > 0}
								<div class="flex flex-col gap-2">
									<div class="flex items-baseline justify-between gap-2">
										<label for="checkin-note-{step}" class="text-sm font-semibold text-heading">
											Catatan singkat <span class="font-normal text-ink-3">(Opsional)</span>
										</label>
										<span class="font-metric text-[11px] text-ink-3">{note.length}/1000</span>
									</div>
									<textarea
										id="checkin-note-{step}"
										rows={2}
										maxlength={1000}
										bind:value={note}
										placeholder="Tulis singkat hal yang paling terasa hari ini (opsional)..."
										class="w-full resize-y rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm leading-relaxed text-heading transition-colors placeholder:text-ink-3 focus:border-ocean focus:bg-surface focus:outline-none"
									></textarea>
								</div>
							{:else}
								<button
									type="button"
									onclick={() => (showNoteField = true)}
									class="rounded text-xs font-medium text-ocean underline-offset-4 transition-colors hover:underline"
								>
									+ Tambah catatan singkat (opsional)
								</button>
							{/if}
						</div>

						<!-- Consent_Strip dan pesan gagal simpan; isian tetap utuh (Req 13.1, 13.2) -->
						{#if consentBlocked || errorMsg}
							<div data-slot="feedback" class="flex flex-col gap-3">
								{#if consentBlocked}
									<div
										role="status"
										class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/45 bg-amber-tint/70 px-4 py-3.5"
									>
										<div
											class="flex items-start gap-2.5 text-xs leading-relaxed text-amber-ink sm:text-[13px]"
										>
											<Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
											<span>
												{consentMessage ||
													'Izin data check-in sedang nonaktif. Aktifkan terlebih dahulu agar isianmu tersimpan ke server.'}
											</span>
										</div>
										<Button
											variant="deep"
											shape="pill"
											size="md"
											loading={enablingConsent}
											onclick={handleEnableConsent}
											class="press px-4 text-xs"
										>
											Aktifkan izin check-in
										</Button>
									</div>
								{/if}
								{#if errorMsg}
									<p role="alert" class="text-sm font-medium text-amber-ink">{errorMsg}</p>
								{/if}
							</div>
						{/if}
					{/if}

					<!-- Navigasi kartu (Req 2.1, 2.2, 2.7) -->
					<div class="flex flex-wrap items-center justify-between gap-3 pt-2">
						{#if nav.showBack}
							<Button variant="outline" shape="pill" class="press" onclick={goBack}>Kembali</Button>
						{:else}
							<span aria-hidden="true"></span>
						{/if}

						{#if nav.showNext}
							<Button
								variant="deep"
								shape="pill"
								class="press"
								disabled={!canAdvance}
								onclick={goNext}
							>
								Lanjut
							</Button>
						{:else if nav.showFinish}
							<Button
								variant="deep"
								shape="pill"
								class="press"
								loading={saving}
								disabled={saving}
								onclick={onfinish}
							>
								{getFinishLabel(isUpdating)}
							</Button>
						{/if}
					</div>
				</div>
			</section>
		{/key}
	</div>
</div>
