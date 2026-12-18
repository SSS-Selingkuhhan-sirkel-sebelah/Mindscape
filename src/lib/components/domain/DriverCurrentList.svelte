<script lang="ts">
	import { ArrowDown, ArrowUp, Minus, Waves } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import type { DriverView } from '#lib/utils/forecast/drivers.js';

	/**
	 * Arus pendorong: faktor yang memberatkan atau meringankan proyeksi,
	 * masing-masing dalam satuan aslinya (bukan dinormalisasi bersama).
	 */
	type Props = {
		drivers: DriverView[];
		isIllustration?: boolean;
		class?: string;
	};

	let { drivers, isIllustration = false, class: className = '' }: Props = $props();

	const meterFill: Record<DriverView['tone'], string> = {
		teal: 'bg-teal',
		ocean: 'bg-ocean',
		amber: 'bg-amber'
	};

	const arrowLabel: Record<DriverView['arrow'], string> = {
		up: 'naik',
		down: 'turun',
		flat: 'stabil'
	};
</script>

<Card class="flex h-full flex-col gap-4 {className}" aria-labelledby="arus-pendorong-title">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 id="arus-pendorong-title" class="font-display text-headline-md font-medium text-ink">
			Arus pendorong
		</h2>
		{#if isIllustration}
			<Eyebrow tone="amber">Ilustrasi</Eyebrow>
		{/if}
	</div>

	{#if drivers.length === 0}
		<EmptyState
			icon={Waves}
			title="Belum ada faktor pendorong dominan"
			body="Faktor yang memengaruhi proyeksimu akan muncul di sini setelah pola datamu cukup jelas."
			class="py-6"
		/>
	{:else}
		<ul class="flex flex-col gap-4">
			{#each drivers as driver (driver.id)}
				<li class="flex flex-col gap-2">
					<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
						<div class="flex min-w-0 items-center gap-2">
							<span class="text-[15px] font-medium text-ink">{driver.label}</span>
							<Pill tone={driver.tone}>{driver.impactLabel}</Pill>
						</div>
						<div class="flex items-center gap-2">
							<span class="font-metric text-sm font-semibold text-ink">{driver.valueText}</span>
							{#if driver.deltaText}
								<span
									class="font-metric inline-flex items-center gap-0.5 text-xs text-ink-2"
									aria-label="Perubahan {arrowLabel[driver.arrow]} {driver.deltaText}"
								>
									{#if driver.arrow === 'up'}
										<ArrowUp class="size-3.5" aria-hidden="true" />
									{:else if driver.arrow === 'down'}
										<ArrowDown class="size-3.5" aria-hidden="true" />
									{:else}
										<Minus class="size-3.5" aria-hidden="true" />
									{/if}
									{driver.deltaText}
								</span>
							{/if}
						</div>
					</div>
					<div
						class="h-2 w-full overflow-hidden rounded-full bg-subtle"
						role="meter"
						aria-label="{driver.label}: {driver.valueText}"
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={Math.round(driver.meterPct)}
						aria-valuetext={driver.valueText}
					>
						<div
							class="h-full rounded-full {meterFill[
								driver.tone
							]} motion-safe:transition-[width] motion-safe:duration-700"
							style:width="{driver.meterPct}%"
						></div>
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	<p class="font-metric mt-auto pt-1 text-xs text-ink-3">
		Asosiasi data pribadi · Bukan sebab-akibat medis
	</p>
</Card>
