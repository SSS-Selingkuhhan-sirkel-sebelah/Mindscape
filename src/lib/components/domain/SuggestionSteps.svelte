<script lang="ts">
	import { Check, ShieldAlert } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { revealGroup } from '#lib/utils/reveal.js';
	import type { QuestAction, QuestItem } from '#lib/api/coach.js';

	type Props = {
		quests?: QuestItem[];
		coachAdvice?: string[];
		pausedBySafety?: boolean;
		busyLogId?: string | null;
		onRespond?: (logId: string, action: QuestAction) => Promise<void> | void;
		class?: string;
	};

	let {
		quests = [],
		coachAdvice = [],
		pausedBySafety = false,
		busyLogId = null,
		onRespond,
		class: className = ''
	}: Props = $props();

	const visibleQuests = $derived.by(() => {
		const seen = new Set<string>();
		return quests
			.filter((q) => {
				const norm = q.title.trim().toLowerCase();
				if (!norm || seen.has(norm)) return false;
				seen.add(norm);
				return true;
			})
			.slice(0, 3);
	});
	const completedCount = $derived(visibleQuests.filter((q) => q.status === 'done').length);

	function handleAction(logId: string, action: QuestAction) {
		if (busyLogId === logId) return;
		void onRespond?.(logId, action);
	}
</script>

<Card padding="lg" class="space-y-4 rounded-2xl {className}">
	<div class="flex items-start justify-between gap-2">
		<div class="space-y-0.5">
			<h2 class="font-display text-headline-md font-medium text-heading">
				{visibleQuests.length > 0 ? `${visibleQuests.length} langkah ringan hari ini` : 'Langkah ringan hari ini'}
			</h2>
			<p class="text-xs text-ink-2">Pilih satu saja dulu — tandai saat sudah dicoba.</p>
		</div>
		{#if pausedBySafety}
			<Pill tone="teal">Dijeda</Pill>
		{:else if visibleQuests.length > 0}
			<Pill tone={completedCount === visibleQuests.length ? 'teal' : 'neutral'} metric>
				{completedCount}/{visibleQuests.length} dicoba
			</Pill>
		{/if}
	</div>

	{#if pausedBySafety}
		<div
			class="flex items-start gap-2.5 rounded-xl border border-teal/40 bg-teal-subtle/70 p-3.5 text-xs leading-relaxed text-heading"
		>
			<ShieldAlert class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
			<p>
				Langkah harian dijeda sementara selama mode bantuan aktif. Fokus pada rasa amanmu terlebih dahulu.
			</p>
		</div>
	{:else if visibleQuests.length > 0}
		<ol use:revealGroup={{ gap: 0.06 }} class="flex flex-col gap-3">
			{#each visibleQuests as quest, i (quest.logId)}
				{@const isDone = quest.status === 'done'}
				{@const isBusy = busyLogId === quest.logId}
				{@const indexLabel = String(i + 1).padStart(2, '0')}
				<li
					data-item
					class="rounded-xl border transition-all duration-[var(--dur-drawer)] ease-[var(--ease-drawer)] {isDone
						? 'border-teal/40 bg-teal-subtle/60'
						: 'border-border bg-canvas hover:border-border-strong'}"
				>
					<div class="flex items-start gap-3 p-4">
						<button
							type="button"
							role="checkbox"
							aria-checked={isDone}
							aria-label={isDone
								? `Langkah sudah selesai: ${quest.title}`
								: `Tandai langkah selesai: ${quest.title}`}
							disabled={isDone || isBusy}
							onclick={() => handleAction(quest.logId, 'selesai')}
							class="font-metric mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition-all duration-[var(--dur-drawer)] disabled:cursor-default {isDone
								? 'scale-105 border-teal bg-teal text-white'
								: 'border-teal/40 bg-teal-subtle text-teal hover:border-teal hover:bg-teal hover:text-white'}"
						>
							{#if isDone}
								<Check class="size-3.5 stroke-[2.5]" />
							{:else}
								{indexLabel}
							{/if}
						</button>

						<div class="min-w-0 flex-1 space-y-2">
							<p
								class="text-sm leading-snug font-semibold transition-colors duration-[var(--dur-state)] {isDone
									? 'text-ink-3 line-through'
									: 'text-heading'}"
							>
								{quest.title}
							</p>

							<div class="flex flex-wrap items-center gap-2">
								<span
									class="font-metric inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ocean"
								>
									{quest.duration}
								</span>
								{#if isBusy}
									<span class="font-metric text-[11px] text-ink-3">Menyimpan…</span>
								{:else if isDone}
									<span class="font-metric text-[11px] font-medium text-teal">Sudah dicoba</span>
								{:else if quest.status === 'later'}
									<span class="font-metric text-[11px] text-ink-3">Dijadwalkan nanti</span>
								{/if}
							</div>

							<p class="text-xs leading-relaxed text-ink-2">
								<strong class="font-semibold text-heading">Alasan:</strong>
								{quest.reason}
							</p>
						</div>
					</div>
				</li>
			{/each}
		</ol>
	{:else if coachAdvice.length > 0}
		<ol class="flex flex-col gap-3">
			{#each coachAdvice.slice(0, 3) as advice, i (`advice-${i}`)}
				<li
					class="flex items-start gap-3 rounded-xl border border-border bg-canvas p-4 text-xs leading-relaxed text-ink-2"
				>
					<span
						class="font-metric mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-teal/40 bg-teal-subtle text-xs font-medium text-teal"
					>
						{String(i + 1).padStart(2, '0')}
					</span>
					<span class="text-sm text-heading">{advice}</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="rounded-xl border border-border bg-canvas p-4 text-xs leading-relaxed text-ink-3">
			Belum ada langkah harian hari ini. Mulai check-in atau Focus Room agar Coach menyiapkan rekomendasi ringanmu.
		</p>
	{/if}
</Card>
