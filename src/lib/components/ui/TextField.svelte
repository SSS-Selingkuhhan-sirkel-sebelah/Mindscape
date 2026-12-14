<script lang="ts">
	import { Eye, EyeOff, CircleAlert } from '@lucide/svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = {
		label: string;
		value?: string;
		hint?: string;
		error?: string;
		class?: string;
	} & Omit<HTMLInputAttributes, 'class' | 'value'>;

	let { label, value = $bindable(''), hint, error, type = 'text', class: className = '', ...rest }: Props = $props();

	const id = $props.id();
	let reveal = $state(false);
	const isPassword = $derived(type === 'password');
	const describedBy = $derived([error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined);
</script>

<div class={className}>
	<label for={id} class="mb-1.5 block text-sm font-semibold text-ink">{label}</label>
	<div class="relative">
		<input
			{id}
			bind:value
			type={isPassword && reveal ? 'text' : type}
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}
			class="min-h-11 w-full rounded-[var(--radius-control)] border bg-surface px-3.5 text-[15px] text-ink transition-colors duration-[var(--dur-state)] placeholder:text-ink-3 focus-visible:border-ocean disabled:opacity-50 {error
				? 'border-amber-ink'
				: 'border-border-strong'} {isPassword ? 'pr-12' : ''}"
			{...rest}
		/>
		{#if isPassword}
			<button
				type="button"
				class="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-ink-2 hover:text-ink"
				aria-label={reveal ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
				aria-pressed={reveal}
				onclick={() => (reveal = !reveal)}
			>
				{#if reveal}<EyeOff class="size-5" aria-hidden="true" />{:else}<Eye class="size-5" aria-hidden="true" />{/if}
			</button>
		{/if}
	</div>
	{#if error}
		<p id="{id}-err" class="mt-1.5 flex items-center gap-1.5 text-sm text-amber-ink">
			<CircleAlert class="size-4 shrink-0" aria-hidden="true" />{error}
		</p>
	{/if}
	{#if hint}<p id="{id}-hint" class="mt-1.5 text-sm text-ink-2">{hint}</p>{/if}
</div>
