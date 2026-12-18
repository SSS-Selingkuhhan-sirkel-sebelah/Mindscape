<script lang="ts">
	import { Check, Flag, ShieldCheck } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import type { ApiForecastPreventionStep } from '#lib/api/mindscape.js';

	/**
	 * Penahan gelombang: maksimal 3 langkah pencegahan dari server sebagai timeline
	 * bernomor yang berakhir pada hari puncak. Komponen presentasi murni: status centang
	 * dikelola halaman (localStorage) dan dikabarkan lewat `onToggle`.
	 */
	type Props = {
		steps: ApiForecastPreventionStep[];
		doneIds: string[];
		/** Label tanggal puncak, mis. "Kam, 12 Jun"; `null` bila tidak ada. */
		peakDateLabel?: string | null;
		onToggle: (id: string) => void;
		isIllustration?: boolean;
		class?: string;
	};

	let {
		steps,
		doneIds,
		peakDateLabel = null,
		onToggle,
		isIllustration = false,
		class: className = ''
	}: Props = $props();

	const MAX_STEPS = 3;

	const visibleSteps = $derived(steps.slice(0, MAX_STEPS));
	const doneSet = $derived(new Set(doneIds));
	const doneCount = $derived(visibleSteps.filter((step) => doneSet.has(step.id)).length);
</script>

<Card class="flex h-full flex-col gap-4 {className}" aria-labelledby="penahan-gelombang-title">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<h2 id="penahan-gelombang-title" class="font-display text-headline-md font-medium text-ink">
				Penahan gelombang
			</h2>
			{#if isIllustration}
				<Eyebrow tone="amber">Ilustrasi</Eyebrow>
			{/if}
		</div>
		{#if visibleSteps.length > 0}
			<Pill tone={doneCount === visibleSteps.length ? 'teal' : 'neutral'} metric>
				<span aria-label="{doneCount} dari {visibleSteps.length} langkah selesai">
					{doneCount}/{visibleSteps.length}
				</span>
			</Pill>
		{/if}
	</div>

	{#if visibleSteps.length === 0}
		<EmptyState
			icon={ShieldCheck}
			title="Belum ada langkah pencegahan"
			body="Langkah pencegahan muncul setelah data ritme dan check-in-mu cukup."
			class="py-6"
		/>
	{:else}
		<ol class="flex flex-col">
			{#each visibleSteps as step, index (step.id)}
				{@const done = doneSet.has(step.id)}
				<li class="relative flex gap-3 pb-4">
					<!-- Garis penghubung ke simpul berikutnya -->
					<span
						class="absolute top-8 bottom-0 left-4 w-px -translate-x-1/2 bg-border"
						aria-hidden="true"
					></span>
					<button
						type="button"
						role="checkbox"
						aria-checked={done}
						aria-label="Langkah {index + 1}: {step.title}"
						class="group flex w-full items-start gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ocean"
						onclick={() => onToggle(step.id)}
					>
						<span
							class="font-metric relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold motion-safe:transition-colors {done
								? 'border-teal bg-teal text-on-ocean-action'
								: 'border-border bg-surface text-ink-2 group-hover:border-ocean'}"
							aria-hidden="true"
						>
							{#if done}
								<Check class="size-4" />
							{:else}
								{index + 1}
							{/if}
						</span>
						<span class="flex min-w-0 flex-col gap-0.5 pt-1">
							<span class="text-[15px] font-medium {done ? 'text-ink-2 line-through' : 'text-ink'}">
								{step.title}
							</span>
							{#if step.reason}
								<span class="text-sm text-ink-2">{step.reason}</span>
							{/if}
						</span>
					</button>
				</li>
			{/each}
			<li class="flex items-center gap-3">
				<span
					class="relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-amber/50 bg-amber-tint text-amber-ink"
					aria-hidden="true"
				>
					<Flag class="size-4" />
				</span>
				<span class="font-metric text-sm font-medium text-ink">
					Hari puncak{#if peakDateLabel}&nbsp;· {peakDateLabel}{/if}
				</span>
			</li>
		</ol>
	{/if}
</Card>
