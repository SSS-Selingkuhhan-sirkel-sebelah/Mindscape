<script lang="ts">
	import { Check, Clock, Minus, Plus } from '@lucide/svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import MoodSelector from '#lib/components/ui/MoodSelector.svelte';
	import TagChip from '#lib/components/ui/TagChip.svelte';
	import { CHECKIN_TAGS, DEMO_TODAY, formatIndonesianDate } from '#lib/mock/demo.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { reveal } from '#lib/utils/reveal.js';

	let mood = $state<number>(checkin.today.mood);
	let energy = $state<number>(checkin.today.energy);
	let subjectiveStress = $state<number>(checkin.today.subjectiveStress);
	let sleepHours = $state<number>(checkin.today.sleepHours);
	let selectedTags = $state<string[]>([...checkin.today.tags]);
	let saving = $state(false);
	let updatedInSession = $state(false);
	let rippleKey = $state(0);
	let errorMsg = $state<string | undefined>(undefined);
	let inspectedIdx = $state<number>(6);

	// Efek "Air Tenang": aura warna super lembut yang bergeser sesuai mood (1=hangat amber → 5=sejuk teal)
	const ambientMoodBg = $derived.by(() => {
		if (mood <= 1) return 'radial-gradient(60% 50% at 50% 0%, rgba(217, 119, 6, 0.12), transparent 72%)';
		if (mood === 2) return 'radial-gradient(60% 50% at 50% 0%, rgba(217, 119, 6, 0.08), transparent 72%)';
		if (mood === 3) return 'radial-gradient(60% 50% at 50% 0%, rgba(2, 132, 199, 0.08), transparent 72%)';
		if (mood === 4) return 'radial-gradient(60% 50% at 50% 0%, rgba(2, 132, 199, 0.13), transparent 72%)';
		return 'radial-gradient(60% 50% at 50% 0%, rgba(20, 184, 166, 0.15), transparent 72%)';
	});

	const moodLabels = ['Berat', 'Kurang', 'Biasa', 'Cukup', 'Baik'];
	const energyLabels = ['Sangat rendah', 'Rendah', 'Sedang', 'Baik', 'Penuh'];
	const stressLevels = [
		{ value: 1, label: '1 · Tenang', short: 'Tenang' },
		{ value: 2, label: '2 · Ringan', short: 'Ringan' },
		{ value: 3, label: '3 · Sedang', short: 'Sedang' },
		{ value: 4, label: '4 · Tinggi', short: 'Tinggi' },
		{ value: 5, label: '5 · Tertekan', short: 'Tertekan' }
	];

	const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
	function shortWeekday(iso: string): string {
		const [y, m, d] = iso.split('-').map(Number);
		return DAY_SHORT[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
	}

	function moodDotColor(val: number): string {
		if (val >= 4) return 'bg-teal';
		if (val === 3) return 'bg-ocean';
		return 'bg-amber';
	}

	function adjustSleep(next: number) {
		const clamped = Math.min(14, Math.max(0, Math.round(next * 2) / 2));
		sleepHours = clamped;
	}

	function handleSleepKeydown(e: KeyboardEvent) {
		const map: Record<string, number> = {
			ArrowUp: sleepHours + 0.5,
			ArrowRight: sleepHours + 0.5,
			ArrowDown: sleepHours - 0.5,
			ArrowLeft: sleepHours - 0.5,
			PageUp: sleepHours + 2,
			PageDown: sleepHours - 2,
			Home: 0,
			End: 14
		};
		if (e.key in map) {
			e.preventDefault();
			adjustSleep(map[e.key]);
		}
	}

	function toggleTag(tag: string) {
		if (selectedTags.includes(tag)) {
			selectedTags = selectedTags.filter((t) => t !== tag);
		} else {
			selectedTags = [...selectedTags, tag];
		}
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!mood) {
			errorMsg = 'Pilih suasana hatimu terlebih dahulu.';
			return;
		}
		errorMsg = undefined;
		saving = true;
		setTimeout(() => {
			checkin.saveToday({
				mood,
				energy,
				subjectiveStress,
				sleepHours,
				tags: [...selectedTags]
			});
			saving = false;
			updatedInSession = true;
			rippleKey += 1;
			inspectedIdx = checkin.last7Days.length - 1;
			toast.push('Check-in hari ini tersimpan dan tren 7 hari diperbarui.', 'teal');
		}, 280);
	}

	// Grafik SVG interaktif 7 hari (Mood & Stres subjektif, skala 1-5)
	const W = 640;
	const H = 166;
	const PAD = { top: 18, right: 20, bottom: 26, left: 28 };
	const innerW = W - PAD.left - PAD.right;
	const innerH = H - PAD.top - PAD.bottom;

	const xPos = (i: number, len: number) =>
		len <= 1 ? PAD.left + innerW / 2 : PAD.left + (i / (len - 1)) * innerW;
	const yPos = (v: number) => PAD.top + innerH - ((v - 1) / 4) * innerH;

	const moodPoints = $derived(
		checkin.last7Days.map((d, i) => ({
			x: xPos(i, checkin.last7Days.length),
			y: yPos(d.mood)
		}))
	);

	const moodPath = $derived(
		moodPoints
			.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
			.join(' ')
	);

	const moodAreaPath = $derived.by(() => {
		if (moodPoints.length === 0) return '';
		const first = moodPoints[0];
		const last = moodPoints[moodPoints.length - 1];
		const baseY = PAD.top + innerH;
		return `${moodPath} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
	});

	const stressPath = $derived(
		checkin.last7Days
			.map(
				(d, i) =>
					`${i === 0 ? 'M' : 'L'} ${xPos(i, checkin.last7Days.length).toFixed(1)} ${yPos(d.subjectiveStress).toFixed(1)}`
			)
			.join(' ')
	);

	const inspectedDay = $derived(
		checkin.last7Days[Math.min(inspectedIdx, checkin.last7Days.length - 1)] ?? checkin.last7Days[0]
	);
	const chartGradId = $props.id();
</script>

<svelte:head>
	<title>Check-in Harian · Mindscape</title>
</svelte:head>

<div class="relative mx-auto flex w-full max-w-[740px] flex-col gap-6">
	<!-- Efek Air Tenang: lapisan aura warna halus bergeser mengikuti mood -->
	<div
		aria-hidden="true"
		class="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[420px] transition-[background] duration-700 ease-out"
		style:background={ambientMoodBg}
	></div>

	<!-- Header selaras Stitch -->
	<header class="relative z-10 flex flex-wrap items-end justify-between gap-3 pt-1">
		<div>
			<p class="font-metric text-xs text-ink-3">{formatIndonesianDate(DEMO_TODAY)}</p>
			<h1
				class="font-display mt-1 text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-balance text-heading sm:text-display"
			>
				Bagaimana <AccentText>kondisimu</AccentText> hari ini?
			</h1>
		</div>

		{#if updatedInSession && checkin.today.updatedAt}
			<span
				class="font-metric inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal-subtle px-3.5 py-1.5 text-xs whitespace-nowrap text-teal shadow-soft"
			>
				<Clock class="size-3.5 shrink-0" aria-hidden="true" />
				<span>Diperbarui {checkin.today.updatedAt}</span>
			</span>
		{:else}
			<span
				class="font-metric inline-flex items-center rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs whitespace-nowrap text-ink-2 shadow-soft"
			>
				<span class="sm:hidden">~30 dtk</span>
				<span class="hidden sm:inline">~30 detik · Bisa diperbarui hari ini</span>
			</span>
		{/if}
	</header>

	<!-- Kartu Formulir Check-in Utama -->
	<form
		onsubmit={handleSubmit}
		use:reveal={{ y: 10 }}
		aria-label="Formulir check-in harian"
		class="relative z-10 flex flex-col gap-6 overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:gap-7 sm:p-8"
	>
		{#if rippleKey > 0}
			{#key rippleKey}
				<span
					aria-hidden="true"
					class="anim-water-ripple pointer-events-none absolute top-1/2 left-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-teal/40"
				></span>
			{/key}
		{/if}
		<!-- 1. Mood hari ini (Lucide + label teks) -->
		<MoodSelector bind:value={mood} error={errorMsg} />

		<!-- 2. Baris 2 kolom: Tingkat Energi (1-5) & Jam tidur semalam (step 0,5) -->
		<div class="grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-6">
			<!-- Kiri: Tingkat Energi 1-5 -->
			<div class="flex flex-col gap-2">
				<div class="flex items-baseline justify-between gap-2">
					<span id="energy-label" class="text-base font-semibold text-heading">Tingkat Energi</span>
					<span class="font-metric text-xs text-ink-2">
						{energyLabels[energy - 1]} · {energy}/5
					</span>
				</div>
				<div
					role="radiogroup"
					aria-labelledby="energy-label"
					class="grid grid-cols-5 gap-1 rounded-xl border border-border bg-canvas p-1"
				>
					{#each [1, 2, 3, 4, 5] as lvl (lvl)}
						{@const active = energy === lvl}
						<button
							type="button"
							role="radio"
							aria-checked={active}
							aria-label="Energi {lvl} dari 5 ({energyLabels[lvl - 1]})"
							onclick={() => (energy = lvl)}
							class="font-metric press min-h-10 rounded-lg text-sm font-semibold transition-all duration-[var(--dur-state)] {active
								? 'border border-border bg-surface text-heading shadow-soft'
								: 'border border-transparent text-ink-2 hover:text-heading'}"
						>
							{lvl}
						</button>
					{/each}
				</div>
				<div class="flex items-center justify-between px-1 text-[11px] text-ink-3" aria-hidden="true">
					<span>Rendah</span>
					<span>Sedang</span>
					<span>Penuh</span>
				</div>
			</div>

			<!-- Kanan: Jam tidur semalam -->
			<div class="flex flex-col gap-2">
				<span id="sleep-label" class="text-base font-semibold text-heading">Jam tidur semalam</span>
				<div
					role="group"
					aria-labelledby="sleep-label"
					class="flex items-center justify-between rounded-xl border border-border bg-canvas px-2.5 py-1.5"
				>
					<button
						type="button"
						aria-label="Kurangi jam tidur 0,5 jam"
						disabled={sleepHours <= 0}
						onclick={() => adjustSleep(sleepHours - 0.5)}
						class="press inline-flex size-10 items-center justify-center rounded-lg border border-border-strong bg-surface text-heading transition-colors duration-[var(--dur-state)] hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Minus class="size-4" aria-hidden="true" />
					</button>
					<div
						role="spinbutton"
						tabindex="0"
						aria-labelledby="sleep-label"
						aria-valuenow={sleepHours}
						aria-valuemin={0}
						aria-valuemax={14}
						aria-valuetext="{formatNumber(sleepHours, 1)} jam"
						onkeydown={handleSleepKeydown}
						class="font-metric rounded-md px-3 py-1 text-base font-medium text-heading"
					>
						{formatNumber(sleepHours, 1)} jam
					</div>
					<button
						type="button"
						aria-label="Tambah jam tidur 0,5 jam"
						disabled={sleepHours >= 14}
						onclick={() => adjustSleep(sleepHours + 0.5)}
						class="press inline-flex size-10 items-center justify-center rounded-lg border border-border-strong bg-surface text-heading transition-colors duration-[var(--dur-state)] hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
					>
						<Plus class="size-4" aria-hidden="true" />
					</button>
				</div>
				<p class="px-1 text-[11px] text-ink-3">Langkah 0,5 jam · Baseline personal 7,0 jam</p>
			</div>
		</div>

		<!-- 3. Stres yang dirasa (1-5) -->
		<div class="flex flex-col gap-2.5">
			<span id="stress-label" class="text-base font-semibold text-heading">Stres yang dirasa (1–5)</span>
			<div
				role="radiogroup"
				aria-labelledby="stress-label"
				class="grid grid-cols-5 gap-2"
			>
				{#each stressLevels as item (item.value)}
					{@const active = subjectiveStress === item.value}
					{@const isHigh = item.value >= 4}
					<button
						type="button"
						role="radio"
						aria-checked={active}
						aria-label="Stres {item.label}"
						onclick={() => (subjectiveStress = item.value)}
						class="press flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-2.5 transition-all duration-[var(--dur-state)] {active
							? isHigh
								? 'scale-[1.02] border-amber bg-amber-tint text-amber-ink shadow-soft'
								: 'scale-[1.02] border-ocean bg-subtle text-heading shadow-soft'
							: 'border-border-strong bg-surface text-heading hover:bg-subtle'}"
					>
						<span class="font-metric text-base font-semibold">{item.value}</span>
						<span
							class="hidden text-[11px] leading-4 font-medium sm:inline {active
								? isHigh
									? 'text-amber-ink'
									: 'text-heading'
								: 'text-ink-3'}"
						>
							{item.label}
						</span>
					</button>
				{/each}
			</div>
		</div>

		<!-- 4. Tag Aktivitas (Opsional) -->
		<div class="flex flex-col gap-2.5">
			<span class="text-base font-semibold text-heading">
				Tag Aktivitas
				<span class="font-normal text-ink-3 sm:hidden">(Opsional)</span>
				<span class="hidden font-normal text-ink-3 sm:inline">(Opsional · membantu baca pola)</span>
			</span>
			<div class="flex flex-wrap items-center gap-2">
				{#each CHECKIN_TAGS as tag (tag)}
					<TagChip selected={selectedTags.includes(tag)} onchange={() => toggleTag(tag)}>
						{tag}
					</TagChip>
				{/each}
			</div>
		</div>

		<!-- 5. Footer kartu + tombol pill deep -->
		<footer
			class="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between"
		>
			<p class="text-center text-xs text-ink-3 sm:text-left">
				Data ini melengkapi baseline personalmu, bukan diagnosis medis.
			</p>
			<Button
				type="submit"
				variant="deep"
				shape="pill"
				size="lg"
				loading={saving}
				icon={Check}
				class="w-full sm:w-auto sm:px-7"
			>
				{updatedInSession ? 'Perbarui Check-in' : 'Simpan Check-in'}
			</Button>
		</footer>
	</form>

	<!-- Kartu Riwayat & Tren 7 Hari Interaktif -->
	<section
		use:reveal={{ delay: 0.08, y: 12 }}
		aria-label="Riwayat 7 Hari Terakhir"
		class="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6"
	>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div>
				<h2 class="font-display text-[20px] leading-[26px] font-medium text-heading">
					Riwayat 7 Hari Terakhir
				</h2>
				<p class="mt-0.5 text-xs text-ink-3">Klik atau arahkan kursor ke titik untuk inspeksi harian</p>
			</div>
			<div class="flex items-center gap-3.5 text-xs text-ink-2">
				<span class="inline-flex items-center gap-1.5">
					<span class="h-0.5 w-4 rounded-full bg-teal"></span>
					Mood
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-0.5 w-4 border-t-2 border-dashed border-amber"></span>
					Stres
				</span>
			</div>
		</div>

		<!-- Grafik tren 7 hari interaktif dengan .anim-draw & area lembut -->
		<div class="w-full overflow-hidden rounded-xl border border-border bg-canvas/70 px-2 pt-2 pb-1">
			<svg
				viewBox="0 0 {W} {H}"
				class="h-auto w-full select-none"
				role="img"
				aria-label="Tren 7 hari terakhir: mood hari ini {checkin.today.mood} dari 5, stres subjektif {checkin.today.subjectiveStress} dari 5, tidur {formatNumber(checkin.today.sleepHours, 1)} jam."
			>
				<defs>
					<linearGradient id="{chartGradId}-mood" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color="var(--teal)" stop-opacity="0.22" />
						<stop offset="100%" stop-color="var(--teal)" stop-opacity="0" />
					</linearGradient>
				</defs>

				<!-- Garis grid 1, 3, 5 -->
				{#each [1, 3, 5] as t (t)}
					<line
						x1={PAD.left}
						y1={yPos(t)}
						x2={W - PAD.right}
						y2={yPos(t)}
						stroke="var(--border)"
						stroke-width="1"
					/>
					<text
						x={PAD.left - 8}
						y={yPos(t) + 4}
						text-anchor="end"
						fill="var(--ink-3)"
						font-size="11"
						class="font-metric"
					>
						{t}
					</text>
				{/each}

				<!-- Garis panduan hari terpilih -->
				{#if checkin.last7Days[inspectedIdx]}
					{@const activeX = xPos(inspectedIdx, checkin.last7Days.length)}
					<line
						x1={activeX}
						y1={PAD.top - 4}
						x2={activeX}
						y2={PAD.top + innerH}
						stroke="var(--ocean)"
						stroke-opacity="0.35"
						stroke-width="1.5"
						stroke-dasharray="3 3"
					/>
				{/if}

				<!-- Area lembut di bawah garis Mood -->
				<path d={moodAreaPath} fill="url(#{chartGradId}-mood)" />

				<!-- Garis Mood & Stres dengan animasi draw -->
				<path
					d={moodPath}
					fill="none"
					stroke="var(--teal)"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="anim-draw"
					style="--len: 900"
				/>
				<path
					d={stressPath}
					fill="none"
					stroke="var(--amber)"
					stroke-width="2"
					stroke-dasharray="5 4"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>

				<!-- Titik data & area interaksi per hari -->
				{#each checkin.last7Days as d, i (d.date)}
					{@const cx = xPos(i, checkin.last7Days.length)}
					{@const cyMood = yPos(d.mood)}
					{@const cyStress = yPos(d.subjectiveStress)}
					{@const isSelected = i === inspectedIdx}

					{#if isSelected}
						<circle cx={cx} cy={cyMood} r="9" fill="var(--teal)" fill-opacity="0.16" />
						<circle cx={cx} cy={cyStress} r="8" fill="var(--amber)" fill-opacity="0.14" />
					{/if}

					<circle
						{cx}
						cy={cyMood}
						r={isSelected ? 5 : 3.5}
						fill="var(--surface)"
						stroke="var(--teal)"
						stroke-width={isSelected ? 2.5 : 2}
					/>
					<rect
						x={cx - (isSelected ? 4 : 3)}
						y={cyStress - (isSelected ? 4 : 3)}
						width={isSelected ? 8 : 6}
						height={isSelected ? 8 : 6}
						rx="1.5"
						fill="var(--surface)"
						stroke="var(--amber)"
						stroke-width={isSelected ? 2.25 : 2}
					/>
					<text
						x={cx}
						y={H - 6}
						text-anchor="middle"
						fill={isSelected ? 'var(--heading)' : 'var(--ink-3)'}
						font-size="11"
						font-weight={isSelected ? '600' : '400'}
						class="font-metric"
					>
						{d.label}
					</text>

					<!-- Kolom hit interaktif untuk hover & klik -->
					<rect
						x={cx - innerW / 14}
						y={PAD.top - 8}
						width={innerW / 7}
						height={innerH + 30}
						fill="transparent"
						role="button"
						tabindex="0"
						aria-label="Inspeksi {d.label}: Mood {d.mood}/5, Stres {d.subjectiveStress}/5, Tidur {formatNumber(d.sleepHours, 1)} jam"
						class="cursor-pointer outline-none"
						onmouseenter={() => (inspectedIdx = i)}
						onclick={() => (inspectedIdx = i)}
						onfocus={() => (inspectedIdx = i)}
						onkeydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								inspectedIdx = i;
							}
						}}
					/>
				{/each}
			</svg>
		</div>

		<!-- Panel inspeksi hari terpilih -->
		{#if inspectedDay}
			<div
				class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle/60 px-3.5 py-2.5 text-xs"
			>
				<div class="flex flex-wrap items-center gap-2">
					<span class="font-metric font-semibold text-heading">
						{inspectedDay.label}
						{#if inspectedIdx === checkin.last7Days.length - 1}
							<span class="text-ocean">(Hari ini)</span>
						{/if}
					</span>
					<span class="text-ink-3">·</span>
					<span class="font-metric text-ink-2">
						Mood <strong class="text-teal">{inspectedDay.mood}/5</strong> ({moodLabels[inspectedDay.mood - 1]})
					</span>
					<span class="text-ink-3">·</span>
					<span class="font-metric text-ink-2">
						Energi <strong class="text-heading">{inspectedDay.energy}/5</strong>
					</span>
					<span class="text-ink-3">·</span>
					<span class="font-metric text-ink-2">
						Stres <strong class="text-amber-ink">{inspectedDay.subjectiveStress}/5</strong>
					</span>
					<span class="text-ink-3">·</span>
					<span class="font-metric text-ink-2">
						Tidur <strong class="text-heading">{formatNumber(inspectedDay.sleepHours, 1)} jam</strong>
					</span>
				</div>

				{#if inspectedDay.tags.length > 0}
					<div class="flex flex-wrap items-center gap-1">
						{#each inspectedDay.tags.slice(0, 3) as t (t)}
							<span class="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-ink-2">
								{t}
							</span>
						{/each}
					</div>
				{/if}
			</div>
		{/if}

		<!-- Strip 7 kartu harian bergaya Stitch (sinkron dengan titik grafik) -->
		<div class="grid grid-cols-7 gap-1.5 sm:gap-2">
			{#each checkin.last7Days as d, i (d.date)}
				{@const active = i === inspectedIdx}
				<button
					type="button"
					onmouseenter={() => (inspectedIdx = i)}
					onclick={() => (inspectedIdx = i)}
					aria-pressed={active}
					class="press flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 transition-colors duration-[var(--dur-state)] {active
						? 'border-ocean bg-subtle'
						: 'border-border bg-canvas hover:border-border-strong'}"
				>
					<span class="text-[11px] font-medium {active ? 'text-heading' : 'text-ink-3'}">
						{shortWeekday(d.date)}
					</span>
					<span
						class="size-2.5 rounded-full {moodDotColor(d.mood)}"
						title="Mood: {moodLabels[d.mood - 1] ?? d.mood}"
					></span>
					<span class="font-metric text-[11px] font-medium text-heading sm:text-xs">
						{formatNumber(d.sleepHours, 1)}j
					</span>
				</button>
			{/each}
		</div>
	</section>
</div>
