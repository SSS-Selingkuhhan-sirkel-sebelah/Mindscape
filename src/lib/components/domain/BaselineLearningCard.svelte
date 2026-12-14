<script lang="ts">
	import { Sprout, ArrowRight } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import ConfidenceBadge from './ConfidenceBadge.svelte';

	type Props = {
		currentDays: number;
		requiredDays?: number;
		class?: string;
	};

	let { currentDays, requiredDays = 7, class: className = '' }: Props = $props();

	const clamped = $derived(Math.max(0, Math.min(requiredDays, currentDays)));
	const remaining = $derived(Math.max(0, requiredDays - clamped));
	const pct = $derived(Math.round((clamped / requiredDays) * 100));
</script>

<Card tone="subtle" padding="lg" class="space-y-5 {className}">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<Pill tone="ocean" icon={Sprout}>Belajar baseline · Hari {clamped} dari {requiredDays}</Pill>
		<ConfidenceBadge level="rendah" days={clamped} />
	</div>

	<div class="space-y-2">
		<h2 class="font-display text-headline-md font-medium text-ink">
			Mindscape sedang mempelajari ritme normalmu.
		</h2>
		<p class="max-w-2xl text-[15px] text-ink-2">
			{#if remaining > 0}
				Selesaikan check-in harian dan sesi di Focus Room selama <strong class="font-metric text-ink">{remaining}</strong>
				hari lagi agar baseline personalmu terbentuk akurat. Sementara ini, data mentah harianmu tetap tampil di bawah.
			{:else}
				Baseline personalmu sudah siap digunakan.
			{/if}
		</p>
	</div>

	<div>
		<div
			class="h-2.5 w-full overflow-hidden rounded-full bg-surface"
			role="progressbar"
			aria-label="Progres pembentukan baseline"
			aria-valuenow={clamped}
			aria-valuemin={0}
			aria-valuemax={requiredDays}
		>
			<div class="h-full rounded-full bg-ocean transition-all duration-[var(--dur-drawer)]" style:width="{pct}%"></div>
		</div>
		<div class="mt-2 flex justify-between text-xs text-ink-2">
			<span class="font-metric">Hari 1</span>
			<span class="font-metric">Hari {requiredDays} · Baseline siap</span>
		</div>
	</div>

	<div class="flex flex-wrap gap-3">
		<Button href="/app/checkin" icon={ArrowRight}>Isi check-in hari ini</Button>
		<Button href="/app/focus" variant="secondary">Buka Focus Room</Button>
	</div>
</Card>
