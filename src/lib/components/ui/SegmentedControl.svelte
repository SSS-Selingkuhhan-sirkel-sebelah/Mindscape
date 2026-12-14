<script lang="ts" generics="T extends string">
	import { RadioGroup } from 'bits-ui';
	import type { Option } from '#lib/types/ui.js';

	type Props = {
		value?: T;
		options: Option<T>[];
		label: string;
		/** Sembunyikan label secara visual (tetap dibaca pembaca layar). */
		hideLabel?: boolean;
		disabled?: boolean;
		onValueChange?: (value: T) => void;
		class?: string;
	};

	let {
		value = $bindable(),
		options,
		label,
		hideLabel = false,
		disabled = false,
		onValueChange,
		class: className = ''
	}: Props = $props();

	const id = $props.id();
</script>

<div class={className}>
	<span id="{id}-label" class={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-semibold text-ink'}>{label}</span>
	<RadioGroup.Root
		bind:value={value as string}
		onValueChange={(v) => onValueChange?.(v as T)}
		{disabled}
		orientation="horizontal"
		aria-labelledby="{id}-label"
		class="inline-flex max-w-full gap-1 overflow-x-auto rounded-[var(--radius-control)] border border-border bg-subtle p-1"
	>
		{#each options as opt (opt.value)}
			<RadioGroup.Item
				value={opt.value}
				disabled={opt.disabled}
				class="inline-flex min-h-9 items-center gap-1.5 rounded-[6px] px-3 text-sm font-semibold whitespace-nowrap text-ink-2 transition-colors duration-[var(--dur-state)] hover:text-ink disabled:opacity-50 data-[state=checked]:bg-surface data-[state=checked]:text-ink data-[state=checked]:shadow-[0_0_0_1px_var(--border)]"
			>
				{#if opt.icon}<opt.icon class="size-4" aria-hidden="true" />{/if}
				{opt.label}
			</RadioGroup.Item>
		{/each}
	</RadioGroup.Root>
</div>
