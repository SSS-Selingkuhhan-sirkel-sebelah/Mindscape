<script lang="ts">
	import { Sprout, ArrowRight, Check } from '@lucide/svelte';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import ForecastChart from '#lib/components/domain/ForecastChart.svelte';
	import ConfidenceBadge from '#lib/components/domain/ConfidenceBadge.svelte';
	import { TODAY_SUMMARY } from '#lib/mock/demo.js';
	import { FORECAST_DATA } from '#lib/mock/should.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal, revealGroup } from '#lib/utils/reveal.js';

	const qaState = $derived(page.url.searchParams.get('state'));
	const isUnder14Days = $derived(qaState === 'learning' || baselineStatus.activeDays < 14);

	const PREVENTIVE_STEPS = [
		{
			id: 'p-1',
			title: 'Matikan layar 30 mnt sebelum tidur',
			note: 'Membantu mengembalikan durasi tidur ke baseline 7,0 jam.'
		},
		{
			id: 'p-2',
			title: 'Geser 1 tugas berat ke jam produktif',
			note: 'Jadwalkan di rentang 09:00–11:30 saat fokus paling stabil.'
		},
		{
			id: 'p-3',
			title: 'Sisipkan jeda 10 menit di jam lesu',
			note: 'Mengurangi pindah tab berlebih sekitar pukul 14:00–15:30.'
		}
	] as const;

	let checkedSteps = $state<string[]>([]);

	function togglePreventive(id: string, title: string) {
		if (checkedSteps.includes(id)) {
			checkedSteps = checkedSteps.filter((x) => x !== id);
		} else {
			checkedSteps = [...checkedSteps, id];
			toast.push(`Ditandai: ${title}`, 'teal');
		}
	}

	function parseWeight(weight: string): number {
		const n = Number.parseInt(weight, 10);
		return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
	}

	function driverAccent(idx: number): { border: string; bar: string; tone: 'amber' | 'ocean' | 'teal' } {
		if (idx === 0) return { border: 'border-l-amber', bar: 'bg-amber', tone: 'amber' };
		if (idx === 1) return { border: 'border-l-ocean', bar: 'bg-ocean', tone: 'ocean' };
		return { border: 'border-l-teal', bar: 'bg-teal', tone: 'teal' };
	}
</script>

<svelte:head>
	<title>Prediksi 7 Hari · Mindscape</title>
</svelte:head>

<div class="space-y-7">
	<!-- Switcher Analitik di mobile -->
	<div class="grid grid-cols-2 gap-1 rounded-full border border-border bg-subtle p-1 sm:hidden">
		<a
			href="/app/focus-dna"
			class="flex min-h-10 items-center justify-center rounded-full text-sm font-semibold text-ink-2 hover:text-ink"
		>
			Focus DNA
		</a>
		<a
			href="/app/prediksi"
			aria-current="page"
			class="flex min-h-10 items-center justify-center rounded-full bg-surface text-sm font-semibold text-heading shadow-soft"
		>
			Prediksi 7 Hari
		</a>
	</div>

	<!-- 1. Editorial Header (Stitch parity) -->
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div class="space-y-1">
			<h1 class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[36px] sm:leading-[42px]">
				Prediksi Risiko <AccentText>Burnout</AccentText>
			</h1>
			<p class="max-w-2xl text-sm text-ink-2">
				Proyeksi 7 hari ke depan dari tren stres, jam tidur, dan beban kerjamu agar kamu bisa menyesuaikan ritme lebih
				awal.
			</p>
		</div>
		<ConfidenceBadge
			level={isUnder14Days ? 'rendah' : TODAY_SUMMARY.confidence}
			days={isUnder14Days ? Math.min(baselineStatus.activeDays, 6) : TODAY_SUMMARY.activeDays}
		/>
	</header>

	{#if isUnder14Days}
		<div use:reveal>
			<Card tone="subtle" padding="lg" class="space-y-4 rounded-[20px]">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<Pill tone="ocean" icon={Sprout}>Data kurang dari 14 hari</Pill>
				<span class="font-metric text-xs text-ink-2">
					{Math.min(baselineStatus.activeDays, 6)} / 14 hari terkumpul
				</span>
			</div>
			<h2 class="font-display text-headline-md font-medium text-heading">
				Model prediksi musiman sedang mengumpulkan data
			</h2>
			<p class="max-w-2xl text-sm leading-relaxed text-ink-2">
				Prediksi 7 hari membutuhkan minimal <strong class="font-metric text-heading">14 hari data</strong> agar pola
				mingguan terbaca dengan akurat. Teruskan check-in singkat setiap hari, lalu kembali melihat proyeksi ini.
			</p>
			<div class="h-2 w-full max-w-md overflow-hidden rounded-full bg-border">
				<div class="h-full rounded-full bg-ocean transition-all duration-500" style="width: 43%"></div>
			</div>
			<div class="pt-1">
				<Button href="/app/checkin" variant="deep" shape="pill" icon={ArrowRight}>Isi check-in hari ini</Button>
			</div>
			</Card>
		</div>
	{:else}
		<!-- 2. Top Atmospheric DeepPanel Summary Banner (Stitch 1:1 + CountUp + WaveArt) -->
		<div use:reveal>
			<DeepPanel as="section" aria-label="Ringkasan proyeksi risiko" class="flex flex-col gap-5 p-6 sm:p-8">
			<WaveArt variant="strip" marker={{ x: 760, y: 52 }} class="opacity-90" />

			<div class="relative z-10 flex flex-wrap items-center gap-2.5">
				<Eyebrow onDeep tone="amber">Risiko meningkat · {FORECAST_DATA.riskPct}%</Eyebrow>
				<span
					class="font-metric inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs text-on-deep-2"
				>
					Tren naik 5 hari (Drift)
				</span>
			</div>

			<div class="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.65fr_1fr]">
				<h2 class="font-display text-[22px] leading-[1.34] font-medium text-on-deep sm:text-[26px]">
					Jika pola tidur &lt; 6 jam berlanjut, beban stres diprediksi melewati
					<AccentText tone="amber">ambang waspada</AccentText>
					pada {FORECAST_DATA.peakDayLabel} (skor {FORECAST_DATA.peakScore}).
				</h2>

				<div class="flex flex-col items-start gap-3 lg:items-end lg:border-l lg:border-white/15 lg:pl-6">
					<div class="flex items-baseline gap-2.5">
						<span class="font-display text-[48px] leading-none font-medium text-on-deep sm:text-[56px]">
							<CountUp value={FORECAST_DATA.riskPct} />%
						</span>
						<span class="font-metric text-xs text-on-deep-2">Risiko burnout 7 hari</span>
					</div>

					<div class="font-metric flex flex-wrap items-center gap-2 text-xs leading-none text-on-deep-2 lg:justify-end">
						<span class="rounded-full border border-white/15 bg-white/10 px-2.5 py-1">Tidur −1,5j</span>
						<span class="rounded-full border border-white/15 bg-white/10 px-2.5 py-1">Pindah tab +140%</span>
						<span class="rounded-full border border-[#FBBF24]/40 bg-[#F59E0B]/20 px-2.5 py-1 text-[#FDE68A]">
							Ambang {FORECAST_DATA.personalThreshold}
						</span>
					</div>
				</div>
			</div>
			</DeepPanel>
		</div>

		<!-- 3. Grafik Proyeksi 7 Hari -->
		<div use:reveal={{ delay: 0.05 }}>
			<ForecastChart points={FORECAST_DATA.points} threshold={FORECAST_DATA.personalThreshold} />
		</div>

		<!-- 4. Lower 2-Column Tactile Cards (55% Faktor Pendorong & Pola / 45% Langkah Pencegahan Ringan) -->
		<div class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[55fr_45fr]">
			<!-- Left (55%): Faktor pendorong utama dengan progress bar visual -->
			<div use:reveal={{ delay: 0.08 }} class="flex">
				<Card padding="lg" class="flex w-full flex-col gap-5 rounded-2xl">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="space-y-0.5">
						<h2 class="font-display text-headline-md font-medium text-heading">Faktor pendorong utama</h2>
						<p class="text-xs text-ink-2">Kontribusi relatif tiap sinyal terhadap proyeksi 7 hari ke depan.</p>
					</div>
					<span class="font-metric rounded-full border border-border bg-canvas px-3 py-1 text-[11px] text-ink-2">
						Asosiasi data pribadi · Bukan sebab-akibat medis
					</span>
				</div>

				<ul use:revealGroup={{ gap: 0.08 }} class="flex flex-col gap-3">
					{#each FORECAST_DATA.drivers as item, idx (item.id)}
						{@const pct = parseWeight(item.weight)}
						{@const style = driverAccent(idx)}
						<li
							data-item
							class="flex flex-col gap-2.5 rounded-xl border border-border border-l-4 bg-canvas p-4 {style.border}"
						>
							<div class="flex flex-wrap items-center justify-between gap-2">
								<p class="text-sm font-semibold text-heading">{item.label}</p>
								<Pill tone={style.tone} metric>Kontribusi {item.weight}</Pill>
							</div>
							<p class="text-xs leading-relaxed text-ink-2">{item.detail}</p>
							<div
								class="h-2 w-full overflow-hidden rounded-full bg-border"
								role="progressbar"
								aria-valuenow={pct}
								aria-valuemin={0}
								aria-valuemax={100}
								aria-label="Kontribusi {item.label}: {item.weight}"
							>
								<div
									class="h-full rounded-full transition-all duration-700 ease-[var(--ease-drawer)] {style.bar}"
									style="width: {pct}%"
								></div>
							</div>
						</li>
					{/each}
				</ul>
				</Card>
			</div>

			<!-- Right (45%): Langkah pencegahan ringan (Stitch 1:1) -->
			<div use:reveal={{ delay: 0.12 }} class="flex">
				<Card padding="lg" class="flex w-full flex-col justify-between gap-5 rounded-2xl">
				<div class="flex flex-col gap-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="font-display text-headline-md font-medium text-heading">Langkah pencegahan ringan</h2>
						<Pill tone={checkedSteps.length > 0 ? 'teal' : 'neutral'} metric>
							{checkedSteps.length}/{PREVENTIVE_STEPS.length}
						</Pill>
					</div>

					<ul class="flex flex-col gap-3">
						{#each PREVENTIVE_STEPS as step (step.id)}
							{@const done = checkedSteps.includes(step.id)}
							<li
								class="rounded-xl border transition-colors duration-[var(--dur-state)] {done
									? 'border-teal/40 bg-teal-subtle/70'
									: 'border-border bg-canvas hover:border-border-strong'}"
							>
								<button
									type="button"
									role="checkbox"
									aria-checked={done}
									onclick={() => togglePreventive(step.id, step.title)}
									class="flex w-full items-start gap-3 p-4 text-left"
								>
									<span
										class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-[var(--dur-state)] {done
											? 'border-teal bg-teal text-white'
											: 'border-border-strong bg-surface'}"
										aria-hidden="true"
									>
										{#if done}<Check class="size-3 stroke-[2.5]" />{/if}
									</span>
									<span class="flex flex-col gap-0.5">
										<span
											class="text-sm font-semibold {done ? 'text-ink-3 line-through' : 'text-heading'}"
										>
											{step.title}
										</span>
										<span class="text-xs leading-relaxed text-ink-2">{step.note}</span>
									</span>
								</button>
							</li>
						{/each}
					</ul>
				</div>

				<footer class="border-t border-border pt-4">
					<p class="text-xs leading-relaxed text-ink-3">
						Prediksi berbasis pola historis pribadimu, bukan validasi atau diagnosis klinis.
					</p>
				</footer>
				</Card>
			</div>
		</div>
	{/if}
</div>
