<script lang="ts">
	import { Shield, HeartHandshake, Sun, Moon, Monitor, Wind } from '@lucide/svelte';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import { calmModal } from '#lib/stores/calm.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';

	const themeCycle: ThemeChoice[] = ['light', 'dark', 'system'];
	const themeLabel: Record<ThemeChoice, string> = {
		light: 'Ganti tema (saat ini: terang)',
		dark: 'Ganti tema (saat ini: gelap)',
		system: 'Ganti tema (saat ini: sistem)'
	};

	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}

	const isPrivacy = $derived(page.url.pathname.startsWith('/app/privasi'));
</script>

<header
	class="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:hidden print:hidden"
>
	<div class="flex min-w-0 items-center gap-1.5">
		<span class="min-[420px]:hidden">
			<BrandMark href="/" compact class="min-h-11 text-heading" />
		</span>
		<span class="hidden min-[420px]:inline-flex">
			<BrandMark href="/" class="min-h-11 gap-1.5 text-heading" />
		</span>
	</div>

	<div class="flex shrink-0 items-center gap-1">
		<button
			type="button"
			onclick={() => calmModal.show(1)}
			aria-label="Buka panduan napas 1 menit"
			title="Napas 1 menit"
			class="press inline-flex size-10 items-center justify-center rounded-full text-ocean transition-colors duration-[var(--dur-state)] hover:bg-subtle"
		>
			<Wind class="size-[18px]" aria-hidden="true" />
		</button>

		<button
			type="button"
			onclick={nextTheme}
			aria-label={themeLabel[theme.choice]}
			title={themeLabel[theme.choice]}
			class="press inline-flex size-10 items-center justify-center rounded-full text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
		>
			{#if theme.choice === 'light'}
				<Sun class="size-[18px]" aria-hidden="true" />
			{:else if theme.choice === 'dark'}
				<Moon class="size-[18px]" aria-hidden="true" />
			{:else}
				<Monitor class="size-[18px]" aria-hidden="true" />
			{/if}
		</button>

		<a
			href="/app/privasi"
			aria-label="Pusat Privasi"
			aria-current={isPrivacy ? 'page' : undefined}
			class="press inline-flex min-h-10 items-center"
		>
			<span
				class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs leading-none font-medium transition-colors duration-[var(--dur-state)] {isPrivacy
					? 'border-ocean/40 bg-subtle text-ocean'
					: 'border-border bg-canvas text-ink-2 hover:bg-subtle hover:text-heading'}"
			>
				<Shield class="size-3.5 shrink-0" aria-hidden="true" />
				<span>Privasi</span>
			</span>
		</a>

		<a href="/bantuan" aria-label="Saya butuh bantuan" class="press inline-flex min-h-10 items-center">
			<span
				class="inline-flex items-center gap-1 rounded-full border border-teal/50 bg-teal-subtle px-2.5 py-1.5 text-xs leading-none font-medium text-teal transition-colors duration-[var(--dur-state)] hover:bg-[color-mix(in_srgb,var(--teal)_12%,var(--surface))]"
			>
				<HeartHandshake class="size-3.5 shrink-0" aria-hidden="true" />
				<span>Bantuan</span>
			</span>
		</a>
	</div>
</header>
