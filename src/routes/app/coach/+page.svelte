<script lang="ts">
	import { Info, FileText, ArrowRight, ShieldCheck } from '@lucide/svelte';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import SuggestionSteps from '#lib/components/domain/SuggestionSteps.svelte';
	import ChatThread from '#lib/components/domain/ChatThread.svelte';
	import { TODAY_SUMMARY } from '#lib/mock/demo.js';
	import { COACH_DATA } from '#lib/mock/features.js';
	import { reveal } from '#lib/utils/reveal.js';
	import { formatNumber, formatSigma } from '#lib/utils/format.js';

	const qaState = $derived(page.url.searchParams.get('state'));
	const isLoading = $derived(qaState === 'loading');
	const isFallback = $derived(qaState === 'fallback');
	const isRateLimit = $derived(qaState === 'ratelimit');

	let dataFormat = $state<'ringkas' | 'json'>('ringkas');
	let chatPrefill = $state('');

	const jsonPreview = JSON.stringify(COACH_DATA.payloadReadByCoach, null, 2);

	const contextTiles = [
		{
			label: 'Stres',
			value: String(TODAY_SUMMARY.stress.score),
			sub: formatSigma(TODAY_SUMMARY.stress.sigma),
			tone: 'text-amber-ink'
		},
		{
			label: 'Fokus',
			value: String(TODAY_SUMMARY.focus.score),
			sub: '/ 100',
			tone: 'text-ocean'
		},
		{
			label: 'Tidur',
			value: `${formatNumber(TODAY_SUMMARY.sleep.hours, 1)} jam`,
			sub: `normal ${formatNumber(TODAY_SUMMARY.sleep.baseline, 1)}`,
			tone: 'text-heading'
		},
		{
			label: 'Risiko 7 hari',
			value: `${TODAY_SUMMARY.burnoutRiskPct}%`,
			sub: 'meningkat',
			tone: 'text-amber-ink'
		}
	];
</script>

<svelte:head>
	<title>Coach AI · Mindscape</title>
</svelte:head>

<div class="space-y-5">
	<!-- 1. Header ringkas -->
	<header class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[32px] sm:leading-[38px]">
			Coach AI &amp; <AccentText>Refleksi</AccentText>
		</h1>

		<Button variant="outline" shape="pill" icon={FileText} onclick={() => window.print()} class="print:hidden">
			Cetak PDF
		</Button>
	</header>

	{#if isLoading}
		<div class="grid gap-6 lg:grid-cols-12">
			<Card class="rounded-2xl lg:col-span-7"><Skeleton lines={8} label="Memuat percakapan Coach" /></Card>
			<div class="space-y-5 lg:col-span-5">
				<Card class="rounded-2xl"><Skeleton lines={4} label="Memuat konteks Coach" /></Card>
				<Card class="rounded-2xl"><Skeleton lines={5} label="Memuat saran langkah ringan" /></Card>
			</div>
		</div>
	{:else}
		{#if isFallback}
			<div class="flex items-start gap-2.5 rounded-2xl border border-amber/40 bg-amber-tint/70 px-4 py-3 text-xs text-amber-ink">
				<Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<p>{COACH_DATA.fallbackInsight}</p>
			</div>
		{/if}

		<!-- 2. Workspace Utama: Chat (Kiri) + Konteks & Langkah Ringan (Kanan) -->
		<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
			<div class="flex flex-col gap-4 lg:col-span-7" use:reveal={{ delay: 0.04 }}>
				<ChatThread
					rateLimited={isRateLimit}
					prefillText={chatPrefill}
					onPrefillConsumed={() => (chatPrefill = '')}
				/>

				<button
					type="button"
					onclick={() => (chatPrefill = 'Hal yang ingin kutunda ke besok agar lebih lega adalah ')}
					class="press group flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-5 py-3.5 text-left shadow-soft transition-colors hover:border-ocean/40 hover:bg-subtle/40"
				>
					<span class="text-sm text-ink-2">
						“Satu hal apa yang wajar ditunda ke besok?”
					</span>
					<span class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ocean group-hover:underline">
						Jawab
						<ArrowRight class="size-3.5" aria-hidden="true" />
					</span>
				</button>
			</div>

			<aside class="flex flex-col gap-5 lg:col-span-5" use:reveal={{ delay: 0.08 }}>
				<!-- Panel Konteks Coach (netral & padat, menggantikan card hijau besar) -->
				<Card padding="md" class="space-y-3.5 rounded-2xl">
					<div class="flex items-center justify-between gap-2">
						<div class="flex items-center gap-2">
							<ShieldCheck class="size-4 text-teal" aria-hidden="true" />
							<h2 class="text-sm font-semibold text-heading">Konteks hari ini</h2>
						</div>

						<div
							role="tablist"
							aria-label="Format data yang dibaca Coach"
							class="inline-flex items-center gap-0.5 rounded-full border border-border bg-canvas p-0.5"
						>
							<button
								type="button"
								role="tab"
								aria-selected={dataFormat === 'ringkas'}
								onclick={() => (dataFormat = 'ringkas')}
								class="rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors {dataFormat === 'ringkas'
									? 'bg-surface text-heading shadow-soft'
									: 'text-ink-3 hover:text-heading'}"
							>
								Ringkas
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={dataFormat === 'json'}
								onclick={() => (dataFormat = 'json')}
								class="font-metric rounded-full px-2.5 py-1 text-[11px] transition-colors {dataFormat === 'json'
									? 'bg-surface text-heading shadow-soft'
									: 'text-ink-3 hover:text-heading'}"
							>
								JSON
							</button>
						</div>
					</div>

					{#if dataFormat === 'ringkas'}
						<div class="grid grid-cols-2 gap-2">
							{#each contextTiles as tile (tile.label)}
								<div class="rounded-xl border border-border bg-canvas px-3 py-2.5">
									<p class="text-[11px] text-ink-3">{tile.label}</p>
									<p class="mt-0.5 flex items-baseline gap-1.5">
										<span class="font-metric text-[15px] font-semibold {tile.tone}">{tile.value}</span>
										<span class="font-metric text-[11px] text-ink-3">{tile.sub}</span>
									</p>
								</div>
							{/each}
						</div>
					{:else}
						<pre
							class="font-metric overflow-x-auto rounded-xl border border-border bg-canvas p-3 text-[11px] leading-relaxed text-ink">{jsonPreview}</pre>
					{/if}

					<p class="text-[11px] text-ink-3">
						Hanya angka di atas yang dibaca AI · Keyakinan {TODAY_SUMMARY.confidence} ({TODAY_SUMMARY.activeDays} hari).
					</p>
				</Card>

				<SuggestionSteps items={COACH_DATA.suggestions} />
			</aside>
		</div>
	{/if}
</div>
