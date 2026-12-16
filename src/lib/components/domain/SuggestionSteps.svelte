<script lang="ts">
	import { Check, ShieldAlert, Play, Clock, FastForward } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import { revealGroup } from '#lib/utils/reveal.js';
	import type { QuestAction, QuestItem, QuestStatus } from '#lib/api/coach.js';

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

	const visibleQuests = $derived(quests.slice(0, 3));
	const completedCount = $derived(visibleQuests.filter((q) => q.status === 'done').length);

	const STATUS_LABELS: Record<QuestStatus, string> = {
		offered: 'Siap dicoba',
		shown: 'Siap dicoba',
		pending: 'Siap dicoba',
		started: 'Sedang berjalan',
		later: 'Ditunda',
		skipped: 'Dilewati',
		done: 'Selesai'
	};

	function handleAction(logId: string, action: QuestAction) {
		if (busyLogId === logId) return;
		void onRespond?.(logId, action);
	}
</script>

<Card padding="md" class="space-y-3.5 rounded-2xl {className}">
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-semibold text-heading">Langkah hari ini</h2>
		{#if pausedBySafety}
			<Pill tone="teal">Dijeda</Pill>
		{:else if visibleQuests.length > 0}
			<Pill tone={completedCount === visibleQuests.length ? 'teal' : 'neutral'} metric>
				{completedCount}/{visibleQuests.length}
			</Pill>
		{/if}
	</div>

	{#if pausedBySafety}
		<div
			class="flex items-start gap-2.5 rounded-xl border border-teal/40 bg-teal-subtle/70 p-3.5 text-xs leading-relaxed text-heading"
		>
			<ShieldAlert class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
			<p>
				Recharge Quest dijeda sementara selama mode bantuan aktif. Fokus pada rasa amanmu terlebih
				dahulu.
			</p>
		</div>
	{:else if visibleQuests.length > 0}
		<ol use:revealGroup={{ gap: 0.06 }} class="flex flex-col gap-2.5">
			{#each visibleQuests as quest, i (quest.logId)}
				{@const isDone = quest.status === 'done'}
				{@const isBusy = busyLogId === quest.logId}
				{@const indexLabel = String(i + 1).padStart(2, '0')}
				<li
					data-item
					class="rounded-xl border transition-all duration-[var(--dur-drawer)] ease-[var(--ease-drawer)] {isDone
						? 'border-teal/40 bg-teal-subtle/60'
						: quest.status === 'started'
							? 'border-ocean/45 bg-subtle/40'
							: 'border-border bg-canvas hover:border-border-strong'}"
				>
					<div class="flex items-start gap-3 p-3">
						<button
							type="button"
							role="checkbox"
							aria-checked={isDone}
							aria-label={isDone
								? `Langkah sudah selesai: ${quest.title}`
								: `Tandai langkah selesai: ${quest.title}`}
							disabled={isDone || isBusy}
							onclick={() => handleAction(quest.logId, 'selesai')}
							class="font-metric mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium transition-all duration-[var(--dur-drawer)] disabled:cursor-default {isDone
								? 'scale-105 border-teal bg-teal text-white'
								: 'border-border-strong bg-surface text-ink-2 hover:border-teal hover:text-teal'}"
						>
							{#if isDone}
								<Check class="size-3.5 stroke-[2.5]" />
							{:else}
								{indexLabel}
							{/if}
						</button>

						<div class="min-w-0 flex-1 space-y-1.5">
							<div class="flex items-start justify-between gap-2">
								<p
									class="text-[13px] leading-snug font-semibold transition-colors duration-[var(--dur-state)] {isDone
										? 'text-ink-3 line-through'
										: 'text-heading'}"
								>
									{quest.title}
								</p>
								<span class="font-metric shrink-0 text-[11px] text-ink-3">{quest.duration}</span>
							</div>

							<p class="text-xs leading-relaxed text-ink-3">{quest.reason}</p>

							<div class="flex flex-wrap items-center justify-between gap-2 pt-1">
								<span
									class="font-metric rounded-full border px-2 py-0.5 text-[10px] {isDone
										? 'border-teal/40 bg-surface text-teal'
										: quest.status === 'started'
											? 'border-ocean/40 bg-surface text-ocean'
											: 'border-border bg-surface text-ink-3'}"
								>
									{isBusy ? 'Menyimpan…' : STATUS_LABELS[quest.status]}
								</span>

								{#if !isDone}
									<div class="flex flex-wrap items-center gap-1 print:hidden">
										{#if quest.status !== 'started'}
											<button
												type="button"
												disabled={isBusy}
												onclick={() => handleAction(quest.logId, 'mulai')}
												class="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-2 transition-colors hover:border-ocean/40 hover:text-ocean disabled:opacity-50"
											>
												<Play class="size-2.5" aria-hidden="true" />
												Mulai
											</button>
										{/if}
										<button
											type="button"
											disabled={isBusy}
											onclick={() => handleAction(quest.logId, 'selesai')}
											class="inline-flex items-center gap-1 rounded-full border border-teal/40 bg-surface px-2.5 py-1 text-[11px] font-semibold text-teal transition-colors hover:bg-teal-subtle disabled:opacity-50"
										>
											<Check class="size-2.5" aria-hidden="true" />
											Selesai
										</button>
										{#if quest.status !== 'later'}
											<button
												type="button"
												disabled={isBusy}
												onclick={() => handleAction(quest.logId, 'nanti')}
												class="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-1 text-[11px] text-ink-3 transition-colors hover:border-border-strong hover:text-heading disabled:opacity-50"
											>
												<Clock class="size-2.5" aria-hidden="true" />
												Nanti
											</button>
										{/if}
										{#if quest.status !== 'skipped'}
											<button
												type="button"
												disabled={isBusy}
												onclick={() => handleAction(quest.logId, 'lewati')}
												class="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-1 text-[11px] text-ink-3 transition-colors hover:border-border-strong hover:text-heading disabled:opacity-50"
											>
												<FastForward class="size-2.5" aria-hidden="true" />
												Lewati
											</button>
										{/if}
									</div>
								{/if}
							</div>
						</div>
					</div>
				</li>
			{/each}
		</ol>
	{:else if coachAdvice.length > 0}
		<ol class="flex flex-col gap-2">
			{#each coachAdvice.slice(0, 3) as advice, i (`advice-${i}`)}
				<li
					class="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3 text-xs leading-relaxed text-ink-2"
				>
					<span
						class="font-metric mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-[10px] font-medium text-ink-2"
					>
						{String(i + 1).padStart(2, '0')}
					</span>
					<span>{advice}</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="rounded-xl border border-border bg-canvas p-3.5 text-xs text-ink-3">
			Belum ada langkah pemulihan untuk hari ini. Lengkapi check-in atau sesi fokus agar rekomendasi
			personal muncul.
		</p>
	{/if}
</Card>
