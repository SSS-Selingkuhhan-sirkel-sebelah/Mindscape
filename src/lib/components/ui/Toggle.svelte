<script lang="ts">
	import { Switch } from 'bits-ui';

	type Props = {
		checked?: boolean;
		label: string;
		description?: string;
		disabled?: boolean;
		onCheckedChange?: (checked: boolean) => void;
		class?: string;
	};

	let {
		checked = $bindable(false),
		label,
		description,
		disabled = false,
		onCheckedChange,
		class: className = ''
	}: Props = $props();

	const id = $props.id();
</script>

<div class="flex items-start justify-between gap-4 {className}">
	<div class="min-w-0">
		<label for="{id}-switch" class="block text-sm leading-5 font-semibold text-ink {disabled ? 'opacity-50' : ''}">
			{label}
		</label>
		{#if description}
			<p id="{id}-desc" class="mt-0.5 text-sm text-ink-2">{description}</p>
		{/if}
	</div>
	<!-- Area sentuh 44px; trek visual 24px -->
	<Switch.Root
		id="{id}-switch"
		bind:checked
		{disabled}
		{onCheckedChange}
		aria-describedby={description ? `${id}-desc` : undefined}
		class="group relative inline-flex h-11 w-12 shrink-0 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
	>
		<span
			class="flex h-6 w-11 items-center rounded-full bg-ink-3 p-0.5 transition-colors duration-[var(--dur-state)] group-data-[state=checked]:bg-ocean-action"
		>
			<Switch.Thumb
				class="block size-5 rounded-full bg-surface transition-transform duration-[var(--dur-state)] ease-out data-[state=checked]:translate-x-5"
			/>
		</span>
	</Switch.Root>
</div>
