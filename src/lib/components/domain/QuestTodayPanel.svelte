<script lang="ts">
	import { Check, HeartHandshake } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import Card from '#lib/components/ui/Card.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import type { QuestItem } from '#lib/api/coach.js';

	/**
	 * Quest hari ini: bagian terpisah dari Penahan Gelombang.
	 * Status quest berasal dari server; penyelesaian ditangani induk lewat `onComplete`.
	 * Tersembunyi bila tidak ada quest. Saat `paused`, tombol dinonaktifkan dan
	 * pesan jeda dengan tautan ke /bantuan ditampilkan.
	 */
	type Props = {
		quests: QuestItem[];
		/** True bila server menjeda quest (pausedBySafety) atau respond membalas SAFETY_ACTIVE. */
		paused?: boolean;
		/** logId quest yang sedang dikirim; tombolnya menampilkan status memuat. */
		pendingId?: string | null;
		onComplete: (quest: QuestItem) => void;
		class?: string;
	};

	let {
		quests,
		paused = false,
		pendingId = null,
		onComplete,
		class: className = ''
	}: Props = $props();

	const isDone = (quest: QuestItem) => quest.status === 'done';
	const doneCount = $derived(quests.filter(isDone).length);
</script>

{#if quests.length > 0}
	<Card as="section" aria-labelledby="quest-today-title" class={className}>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex flex-col gap-1">
				<Eyebrow tone="teal">Quest hari ini</Eyebrow>
				<h2 id="quest-today-title" class="font-display text-lg text-heading">
					Langkah kecil untuk hari ini
				</h2>
			</div>
			<Pill tone={doneCount === quests.length ? 'teal' : 'neutral'} metric>
				{doneCount}/{quests.length} selesai
			</Pill>
		</div>

		{#if paused}
			<div
				class="mt-4 flex items-start gap-3 rounded-[var(--radius-control)] border border-amber/40 bg-amber-tint p-3 text-sm text-amber-ink"
				role="status"
			>
				<HeartHandshake class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<p>
					Quest dijeda dulu supaya kamu bisa fokus pada hal yang lebih penting.
					<a
						href={resolve('/bantuan')}
						class="font-semibold underline underline-offset-2 hover:no-underline"
					>
						Buka ruang bantuan
					</a>
				</p>
			</div>
		{/if}

		<ul class="mt-4 flex flex-col gap-3">
			{#each quests as quest (quest.logId)}
				{@const done = isDone(quest)}
				{@const pending = pendingId === quest.logId}
				<li
					class="flex items-start gap-3 rounded-[var(--radius-control)] border p-3 {done
						? 'border-teal/40 bg-teal-subtle'
						: 'border-border bg-subtle'}"
				>
					<span
						class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border {done
							? 'border-teal bg-teal text-on-ocean-action'
							: 'border-border-strong bg-surface text-transparent'}"
						aria-hidden="true"
					>
						<Check class="size-3.5" />
					</span>
					<div class="flex min-w-0 flex-1 flex-col gap-1">
						<p class="text-sm font-semibold text-heading {done ? 'line-through opacity-70' : ''}">
							{quest.title}
						</p>
						{#if quest.reason}
							<p class="text-sm text-ink-2">{quest.reason}</p>
						{/if}
						{#if quest.duration}
							<p class="font-metric text-xs text-ink-2">{quest.duration}</p>
						{/if}
					</div>
					{#if done}
						<Pill tone="teal">Selesai</Pill>
					{:else}
						<Button
							variant="support"
							shape="pill"
							class="shrink-0"
							disabled={paused || pendingId !== null}
							loading={pending}
							aria-label="Tandai selesai: {quest.title}"
							onclick={() => onComplete(quest)}
						>
							Selesai
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}
