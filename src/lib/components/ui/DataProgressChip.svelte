<script lang="ts">
	import { ChevronDown } from '@lucide/svelte';
	import Button from '#lib/components/ui/Button.svelte';

	type Props = {
		current: number;
		target: number;
		label?: string;
		ctaHref: string;
		ctaLabel?: string;
		detail?: string;
		preview?: boolean;
		class?: string;
	};

	let {
		current,
		target,
		label = 'Data',
		ctaHref,
		ctaLabel = 'Isi Check-in',
		detail = '',
		preview = true,
		class: className = ''
	}: Props = $props();

	const id = $props.id();
	let root: HTMLDivElement | undefined = $state();
	let open = $state(false);

	function handleWindowClick(event: MouseEvent) {
		if (!open || !root) return;
		if (!root.contains(event.target as Node)) open = false;
	}

	function handleWindowKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') open = false;
	}
	const pct = $derived(
		Math.min(100, Math.max(0, Math.round((current / Math.max(1, target)) * 100)))
	);
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div bind:this={root} class="relative {className}">
	<button
		type="button"
		aria-expanded={open}
		aria-controls="{id}-panel"
		onclick={() => (open = !open)}
		class="press inline-flex min-h-8 items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-medium text-ink-2 transition-colors duration-[var(--dur-state)] hover:border-border-strong hover:text-heading"
	>
		<span class="h-1.5 w-10 overflow-hidden rounded-full bg-border" aria-hidden="true">
			<span
				class="block h-full rounded-full bg-ocean transition-[width] duration-500"
				style:width="{pct}%"
			></span>
		</span>
		<span class="font-metric whitespace-nowrap">{label} {current}/{target}</span>
		{#if preview}
			<span class="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] text-ocean">Pratinjau</span>
		{/if}
		<ChevronDown
			class="size-3.5 transition-transform {open ? 'rotate-180' : ''}"
			aria-hidden="true"
		/>
	</button>

	{#if open}
		<div
			class="anim-fade-up absolute top-full right-0 z-20 mt-2 w-[min(80vw,280px)] rounded-xl border border-border bg-surface p-3 text-left shadow-deep"
		>
			<p class="text-xs leading-relaxed text-ink-2">
				{detail ||
					`Check-in singkat setiap hari. Proyeksi personal aktif setelah ${target} hari data terkumpul.`}
			</p>
			<Button href={ctaHref} variant="deep" shape="pill" class="mt-2.5 w-full">{ctaLabel}</Button>
		</div>
	{/if}
</div>
