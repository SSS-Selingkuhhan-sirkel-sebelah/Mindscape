<script lang="ts">
	import { RadioGroup } from 'bits-ui';
	import { Frown, Annoyed, Meh, Smile, Laugh } from '@lucide/svelte';
	import type { IconComponent } from '#lib/types/ui.js';

	type Props = {
		/** 1–5, atau undefined bila belum dipilih. */
		value?: number;
		label?: string;
		/** Label skala 1→5; default selaras Stitch. */
		levels?: string[];
		error?: string;
		class?: string;
	};

	let {
		value = $bindable(),
		label = 'Mood hari ini',
		levels = ['Berat', 'Kurang', 'Biasa', 'Cukup', 'Baik'],
		error,
		class: className = ''
	}: Props = $props();

	const icons: IconComponent[] = [Frown, Annoyed, Meh, Smile, Laugh];
	const iconTones = ['text-amber', 'text-ocean', 'text-ink-3', 'text-ink-2', 'text-teal'];
	const id = $props.id();
</script>

<div class={className}>
	<span id="{id}-label" class="mb-2.5 block text-base font-semibold text-heading">{label}</span>
	<RadioGroup.Root
		value={value ? String(value) : ''}
		onValueChange={(v) => (value = Number(v))}
		orientation="horizontal"
		aria-labelledby="{id}-label"
		aria-describedby={error ? `${id}-err` : undefined}
		class="flex flex-wrap gap-2 sm:grid sm:grid-cols-5"
	>
		{#each levels as text, i (text)}
			{@const Icon = icons[i] ?? Meh}
			{@const toneClass = iconTones[i] ?? 'text-ink-2'}
			<RadioGroup.Item
				value={String(i + 1)}
				class="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-3.5 py-2 text-sm font-semibold text-ink-2 transition-all duration-[var(--dur-state)] ease-out hover:border-border-strong hover:bg-subtle hover:text-heading data-[state=checked]:scale-[1.03] data-[state=checked]:border-ocean data-[state=checked]:bg-subtle data-[state=checked]:text-heading data-[state=checked]:shadow-soft"
			>
				<Icon class="size-4 shrink-0 {toneClass}" aria-hidden="true" />
				<span>{text}</span>
			</RadioGroup.Item>
		{/each}
	</RadioGroup.Root>
	{#if error}<p id="{id}-err" class="mt-2 text-sm text-amber-ink">{error}</p>{/if}
</div>
