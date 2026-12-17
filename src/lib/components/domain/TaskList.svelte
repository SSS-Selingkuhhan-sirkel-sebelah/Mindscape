<script lang="ts">
	import { ArrowDown, ArrowUp, Check, Plus, Trash2, X } from '@lucide/svelte';
	import { flip } from 'svelte/animate';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { tick } from 'svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import type { FocusTask } from '#lib/types/domain.js';

	type Props = {
		tasks?: FocusTask[];
		class?: string;
	};

	let { tasks = $bindable([]), class: className = '' }: Props = $props();

	let adding = $state(false);
	let draft = $state('');
	let category = $state<'berat' | 'ringan'>('berat');
	let inputEl = $state<HTMLInputElement | null>(null);

	const doneCount = $derived(tasks.filter((t) => t.done).length);
	const firstActiveId = $derived(tasks.find((t) => !t.done)?.id ?? null);

	async function openComposer() {
		adding = true;
		await tick();
		inputEl?.focus();
	}

	function closeComposer() {
		adding = false;
		draft = '';
	}

	function addTask(e: SubmitEvent) {
		e.preventDefault();
		const title = draft.trim();
		if (!title) return;
		tasks = [{ id: `t-${Date.now()}`, title, category, done: false }, ...tasks];
		draft = '';
		adding = false;
	}

	function toggle(id: string) {
		tasks = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
	}

	function move(index: number, delta: -1 | 1) {
		const target = index + delta;
		if (target < 0 || target >= tasks.length) return;
		const next = [...tasks];
		const [item] = next.splice(index, 1);
		next.splice(target, 0, item);
		tasks = next;
	}

	function remove(id: string) {
		const task = tasks.find((t) => t.id === id);
		if (!task) return;
		if (!window.confirm(`Hapus tugas "${task.title}"?`)) return;
		tasks = tasks.filter((t) => t.id !== id);
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') closeComposer();
	}
</script>

<section
	aria-label="Daftar tugas sesi ini"
	class="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 {className}"
>
	<div class="flex items-center justify-between gap-2 border-b border-border pb-3">
		<h2 class="font-display text-[20px] leading-[26px] font-medium text-heading">
			Daftar tugas sesi ini
		</h2>
		<span class="font-metric text-xs text-ink-2">{doneCount}/{tasks.length}</span>
	</div>

	{#if tasks.length === 0}
		<EmptyState
			title="Belum ada tugas"
			body="Tambahkan satu tugas kecil agar fokusmu tetap terarah."
		/>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each tasks as task, i (task.id)}
				{@const isCurrent = task.id === firstActiveId}
				<li
					animate:flip={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
					class="group flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors duration-[var(--dur-state)] {isCurrent
						? 'border-border bg-subtle/75'
						: 'border-border bg-surface hover:border-border-strong'}"
				>
					<div class="flex min-w-0 flex-1 items-center gap-2.5">
						<button
							type="button"
							role="checkbox"
							aria-checked={task.done}
							aria-label="Tandai selesai: {task.title}"
							onclick={() => toggle(task.id)}
							class="press inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-all duration-[var(--dur-state)] {task.done
								? 'border-ocean bg-ocean text-white'
								: 'border-border-strong bg-surface hover:border-ocean'}"
						>
							{#if task.done}
								<Check class="size-3 stroke-[2.75]" aria-hidden="true" />
							{/if}
						</button>

						<button
							type="button"
							onclick={() => toggle(task.id)}
							class="min-w-0 flex-1 text-left text-[14.5px] leading-snug transition-colors duration-[var(--dur-state)] {task.done
								? 'text-ink-3 line-through'
								: 'text-heading'}"
						>
							{task.title}
						</button>
					</div>

					<div class="flex shrink-0 items-center gap-1">
						<!-- Kontrol reorder & hapus muncul tenang saat hover/fokus -->
						<div
							class="flex items-center gap-0.5 opacity-80 transition-opacity duration-[var(--dur-state)] sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
						>
							<button
								type="button"
								disabled={i === 0}
								onclick={() => move(i, -1)}
								aria-label="Naikkan urutan: {task.title}"
								title="Naikkan"
								class="inline-flex size-7 items-center justify-center rounded-md text-ink-3 hover:bg-canvas hover:text-heading disabled:cursor-not-allowed disabled:opacity-30"
							>
								<ArrowUp class="size-3.5" aria-hidden="true" />
							</button>
							<button
								type="button"
								disabled={i === tasks.length - 1}
								onclick={() => move(i, 1)}
								aria-label="Turunkan urutan: {task.title}"
								title="Turunkan"
								class="inline-flex size-7 items-center justify-center rounded-md text-ink-3 hover:bg-canvas hover:text-heading disabled:cursor-not-allowed disabled:opacity-30"
							>
								<ArrowDown class="size-3.5" aria-hidden="true" />
							</button>
							<button
								type="button"
								onclick={() => remove(task.id)}
								aria-label="Hapus tugas: {task.title}"
								title="Hapus"
								class="inline-flex size-7 items-center justify-center rounded-md text-ink-3 hover:bg-amber-tint hover:text-amber-ink"
							>
								<Trash2 class="size-3.5" aria-hidden="true" />
							</button>
						</div>

						<span
							class="rounded-full border px-2.5 py-0.5 text-xs font-medium {task.category ===
							'berat'
								? 'border-border bg-subtle text-ocean'
								: 'border-border bg-canvas text-ink-2'}"
						>
							{task.category === 'berat' ? 'Berat' : 'Ringan'}
						</span>
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	<!-- Tambah tugas: tombol bersih bergaya Stitch yang membuka input inline mulus -->
	{#if !adding}
		<button
			type="button"
			onclick={openComposer}
			class="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border bg-canvas px-4 py-2.5 text-left text-sm font-medium text-ink-3 transition-colors duration-[var(--dur-state)] hover:border-border-strong hover:text-heading"
		>
			<Plus class="size-4" aria-hidden="true" />
			<span>Tambah tugas</span>
		</button>
	{:else}
		<form
			onsubmit={addTask}
			transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
			class="flex flex-col gap-2.5 rounded-xl border border-ocean/50 bg-canvas p-3"
		>
			<label for="new-task-input" class="sr-only">Judul tugas baru</label>
			<input
				id="new-task-input"
				bind:this={inputEl}
				type="text"
				bind:value={draft}
				onkeydown={handleKeydown}
				placeholder="Tulis satu tugas untuk sesi ini..."
				class="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:border-ocean focus:outline-none"
			/>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div
					class="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-0.5"
					role="group"
					aria-label="Beban tugas"
				>
					<button
						type="button"
						aria-pressed={category === 'berat'}
						onclick={() => (category = 'berat')}
						class="rounded-full px-3 py-1 text-xs font-medium transition-colors duration-[var(--dur-state)] {category ===
						'berat'
							? 'bg-subtle text-ocean'
							: 'text-ink-3 hover:text-ink'}"
					>
						Berat
					</button>
					<button
						type="button"
						aria-pressed={category === 'ringan'}
						onclick={() => (category = 'ringan')}
						class="rounded-full px-3 py-1 text-xs font-medium transition-colors duration-[var(--dur-state)] {category ===
						'ringan'
							? 'bg-subtle text-heading'
							: 'text-ink-3 hover:text-ink'}"
					>
						Ringan
					</button>
				</div>

				<div class="flex items-center gap-1.5">
					<button
						type="button"
						onclick={closeComposer}
						aria-label="Batal tambah tugas"
						class="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-ink-2 hover:bg-surface hover:text-heading"
					>
						<X class="size-3.5" aria-hidden="true" />
						Batal
					</button>
					<Button
						type="submit"
						variant="deep"
						shape="pill"
						disabled={!draft.trim()}
						class="!min-h-9 !px-4 !text-xs"
					>
						Tambah
					</Button>
				</div>
			</div>
		</form>
	{/if}
</section>
