<script lang="ts">
	import { Volume2, VolumeX, CloudRain, Waves, Radio, Check } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { ambient, AMBIENT_PRESETS, type AmbientPreset } from '#lib/stores/ambient.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	type Props = {
		class?: string;
	};

	let { class: className = '' }: Props = $props();

	let open = $state(false);
	let rootEl: HTMLDivElement | undefined = $state();

	const icons: Record<AmbientPreset, typeof Waves> = {
		rain: CloudRain,
		ocean: Waves,
		brown: Radio
	};

	const activeLabel = $derived(
		AMBIENT_PRESETS.find((p) => p.id === ambient.preset)?.label ?? 'Suara tenang'
	);

	function handleWindowClick(e: MouseEvent) {
		if (open && rootEl && !rootEl.contains(e.target as Node)) {
			open = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) open = false;
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div bind:this={rootEl} class="relative {className}">
	<button
		type="button"
		aria-expanded={open}
		aria-haspopup="dialog"
		onclick={() => (open = !open)}
		class="press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors duration-[var(--dur-state)] sm:px-3.5 {ambient.playing
			? 'border-teal/50 bg-teal-subtle text-teal'
			: 'border-border-strong bg-surface text-ink-2 hover:bg-canvas hover:text-heading'}"
	>
		{#if ambient.playing}
			<Volume2 class="size-3.5 shrink-0" aria-hidden="true" />
		{:else}
			<VolumeX class="size-3.5 shrink-0" aria-hidden="true" />
		{/if}
		<span class="hidden sm:inline">{ambient.playing ? activeLabel : 'Suara ambient'}</span>
		<span class="sm:hidden">{ambient.playing ? 'Aktif' : 'Suara'}</span>
	</button>

	{#if open}
		<div
			role="dialog"
			aria-label="Pengaturan suara ambient"
			transition:fly={{ y: 6, duration: motionSafe(DURATION.drawer) }}
			class="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-border bg-surface p-4 shadow-lift"
		>
			<div class="mb-3 flex items-center justify-between gap-2">
				<div>
					<p class="text-sm font-semibold text-heading">Suara tenang</p>
					<p class="text-[11px] text-ink-3">Sintetis lokal · tanpa unduhan</p>
				</div>
				<button
					type="button"
					onclick={() => ambient.toggle()}
					class="press rounded-full border px-3 py-1 text-xs font-semibold transition-colors {ambient.playing
						? 'border-teal/50 bg-teal-subtle text-teal'
						: 'border-border-strong bg-canvas text-ink-2 hover:text-heading'}"
				>
					{ambient.playing ? 'Matikan' : 'Putar'}
				</button>
			</div>

			<div class="space-y-1.5">
				{#each AMBIENT_PRESETS as item (item.id)}
					{@const Icon = icons[item.id]}
					{@const selected = ambient.preset === item.id && ambient.playing}
					<button
						type="button"
						onclick={() => ambient.selectPreset(item.id)}
						aria-pressed={selected}
						class="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors duration-[var(--dur-state)] {selected
							? 'border-teal/45 bg-teal-subtle text-teal'
							: 'border-transparent bg-canvas/70 text-ink-2 hover:border-border hover:text-heading'}"
					>
						<Icon class="size-4 shrink-0" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block text-xs font-semibold">{item.label}</span>
							<span class="block text-[11px] opacity-80">{item.desc}</span>
						</span>
						{#if selected}
							<Check class="size-3.5 shrink-0" aria-hidden="true" />
						{/if}
					</button>
				{/each}
			</div>

			<div class="mt-3.5 border-t border-border pt-3">
				<div class="mb-1.5 flex items-center justify-between text-xs">
					<label for="ambient-volume" class="font-medium text-ink-2">Volume lembut</label>
					<span class="font-metric text-ink-3">{Math.round(ambient.volume * 100)}%</span>
				</div>
				<input
					id="ambient-volume"
					type="range"
					min="0.05"
					max="1"
					step="0.05"
					value={ambient.volume}
					oninput={(e) => ambient.setVolume(Number((e.currentTarget as HTMLInputElement).value))}
					class="w-full accent-[var(--teal)]"
				/>
			</div>
		</div>
	{/if}
</div>
