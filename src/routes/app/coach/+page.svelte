<script lang="ts">
	import { ShieldCheck, Info, FileText, ArrowRight, ChevronDown } from '@lucide/svelte';
	import { page } from '$app/state';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Card from '#lib/components/ui/Card.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ConfidenceBadge from '#lib/components/domain/ConfidenceBadge.svelte';
	import SuggestionSteps from '#lib/components/domain/SuggestionSteps.svelte';
	import ChatThread from '#lib/components/domain/ChatThread.svelte';
	import { TODAY_SUMMARY } from '#lib/mock/demo.js';
	import { COACH_DATA } from '#lib/mock/features.js';
	import { reveal } from '#lib/utils/reveal.js';
	import { formatNumber, formatSigma } from '#lib/utils/format.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	const qaState = $derived(page.url.searchParams.get('state'));
	const isLoading = $derived(qaState === 'loading');
	const isFallback = $derived(qaState === 'fallback');
	const isRateLimit = $derived(qaState === 'ratelimit');

	let dataOpen = $state(false);
	let dataFormat = $state<'ringkas' | 'json'>('ringkas');
	let chatPrefill = $state('');

	const jsonPreview = JSON.stringify(COACH_DATA.payloadReadByCoach, null, 2);

	const readableMetrics = [
		{
			label: 'Beban stres',
			value: `${TODAY_SUMMARY.stress.score} (${formatSigma(TODAY_SUMMARY.stress.sigma)})`,
			highlight: true
		},
		{ label: 'Skor fokus', value: `${TODAY_SUMMARY.focus.score}/100`, highlight: false },
		{ label: 'Tidur semalam', value: `${formatNumber(TODAY_SUMMARY.sleep.hours, 1)} jam`, highlight: false },
		{ label: 'Jam rawan distraksi', value: '14:00', highlight: false },
		{ label: 'Risiko 7 hari', value: `${TODAY_SUMMARY.burnoutRiskPct}%`, highlight: true }
	];
</script>

<svelte:head>
	<title>Coach AI · Mindscape</title>
</svelte:head>

<div class="space-y-6">
	<!-- 1. Header ringkas -->
	<header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<h1 class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[34px] sm:leading-[40px]">
				Coach AI &amp; <AccentText>Refleksi</AccentText>
			</h1>
			<p class="mt-1 text-sm text-ink-2">
				Berdiskusi ringan berdasarkan ringkasan angkanya saja — bukan diagnosis medis.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2 print:hidden">
			<ConfidenceBadge level={TODAY_SUMMARY.confidence} days={TODAY_SUMMARY.activeDays} />
			<Button variant="outline" shape="pill" icon={FileText} onclick={() => window.print()}>
				Cetak PDF
			</Button>
		</div>
	</header>

	{#if isLoading}
		<Card class="rounded-2xl"><Skeleton lines={2} label="Memuat konteks metrik Coach" /></Card>
		<div class="grid gap-6 lg:grid-cols-12">
			<Card class="rounded-2xl lg:col-span-7"><Skeleton lines={7} label="Memuat percakapan Coach" /></Card>
			<Card class="rounded-2xl lg:col-span-5"><Skeleton lines={6} label="Memuat saran langkah ringan" /></Card>
		</div>
	{:else}
		<!-- 2. Strip Konteks Ringkas (pengganti card hijau besar: padat, informatif, langsung tunjang chat) -->
		<Card padding="none" class="overflow-hidden rounded-2xl">
			<div class="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
				<div class="flex flex-wrap items-center gap-2">
					<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2">
						<ShieldCheck class="size-4 text-teal" aria-hidden="true" />
						Konteks hari ini:
					</span>
					<Pill tone="amber" metric>
						Stres {TODAY_SUMMARY.stress.score} ({formatSigma(TODAY_SUMMARY.stress.sigma)})
					</Pill>
					<Pill tone="ocean" metric>Fokus {TODAY_SUMMARY.focus.score}</Pill>
					<Pill tone="neutral" metric>Tidur {formatNumber(TODAY_SUMMARY.sleep.hours, 1)} jam</Pill>
					<Pill tone="amber" metric>Risiko 7h {TODAY_SUMMARY.burnoutRiskPct}%</Pill>
				</div>

				<button
					type="button"
					aria-expanded={dataOpen}
					aria-controls="coach-data-drawer"
					onclick={() => (dataOpen = !dataOpen)}
					class="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-border bg-canvas px-3.5 text-xs font-semibold text-ink-2 transition-colors duration-[var(--dur-state)] hover:border-border-strong hover:text-heading sm:self-center"
				>
					<span>Data yang dibaca Coach</span>
					<ChevronDown
						class="size-3.5 transition-transform duration-[var(--dur-drawer)] {dataOpen ? 'rotate-180' : ''}"
						aria-hidden="true"
					/>
				</button>
			</div>

			{#if isFallback}
				<div class="flex items-start gap-2.5 border-t border-amber/35 bg-amber-tint/70 px-4 py-3 text-xs text-amber-ink sm:px-5">
					<Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<p>{COACH_DATA.fallbackInsight}</p>
				</div>
			{/if}

			{#if dataOpen}
				<div
					id="coach-data-drawer"
					transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
					class="space-y-3 border-t border-border bg-subtle/50 px-4 py-4 sm:px-5"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<p class="text-xs text-ink-2">
							Hanya ringkasan angka di bawah yang dibaca AI — nama, email, dan catatan Focus Room tidak dikirim.
						</p>
						<div
							role="tablist"
							aria-label="Format data yang dibaca Coach"
							class="inline-flex items-center gap-0.5 rounded-full border border-border bg-surface p-0.5"
						>
							<button
								type="button"
								role="tab"
								aria-selected={dataFormat === 'ringkas'}
								onclick={() => (dataFormat = 'ringkas')}
								class="rounded-full px-3 py-1 text-xs font-medium transition-colors {dataFormat === 'ringkas'
									? 'bg-subtle text-ocean'
									: 'text-ink-2 hover:text-heading'}"
							>
								Ringkas
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={dataFormat === 'json'}
								onclick={() => (dataFormat = 'json')}
								class="font-metric rounded-full px-3 py-1 text-xs transition-colors {dataFormat === 'json'
									? 'bg-subtle text-ocean'
									: 'text-ink-2 hover:text-heading'}"
							>
								JSON
							</button>
						</div>
					</div>

					{#if dataFormat === 'ringkas'}
						<div class="grid gap-x-6 gap-y-2 rounded-xl border border-border bg-surface p-3.5 sm:grid-cols-2 lg:grid-cols-3">
							{#each readableMetrics as row (row.label)}
								<div class="flex items-baseline justify-between gap-2 text-xs">
									<span class="text-ink-2">{row.label}</span>
									<span class="font-metric font-semibold {row.highlight ? 'text-amber-ink' : 'text-ink'}">
										{row.value}
									</span>
								</div>
							{/each}
						</div>
					{:else}
						<pre
							class="font-metric overflow-x-auto rounded-xl border border-border bg-surface p-3.5 text-xs leading-relaxed text-ink">{jsonPreview}</pre>
					{/if}
				</div>
			{/if}
		</Card>

		<!-- 3. Fokus Utama: Chat Refleksi (Kiri) + 3 Langkah Ringan (Kanan) -->
		<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
			<div class="lg:col-span-7" use:reveal={{ delay: 0.04 }}>
				<ChatThread
					rateLimited={isRateLimit}
					prefillText={chatPrefill}
					onPrefillConsumed={() => (chatPrefill = '')}
				/>
			</div>

			<div class="flex flex-col gap-5 lg:col-span-5" use:reveal={{ delay: 0.08 }}>
				<SuggestionSteps items={COACH_DATA.suggestions} />

				<Card padding="md" class="flex items-center justify-between gap-3 rounded-2xl">
					<div class="min-w-0">
						<p class="text-xs font-semibold text-teal">Pertanyaan refleksi cepat</p>
						<p class="mt-0.5 text-sm text-ink-2">
							“Hal kecil apa yang bikin kamu paling lega kalau ditunda ke besok?”
						</p>
					</div>
					<button
						type="button"
						onclick={() => (chatPrefill = 'Hal yang ingin kutunda ke besok agar lebih lega adalah ')}
						class="press inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-border-strong bg-surface px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-subtle"
					>
						<span>Jawab</span>
						<ArrowRight class="size-3.5" aria-hidden="true" />
					</button>
				</Card>
			</div>
		</div>
	{/if}
</div>
