<script lang="ts">
	import {
		Shield,
		HeartHandshake,
		Sun,
		Moon,
		Monitor,
		ChevronDown,
		ArrowLeft,
		LogOut
	} from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { logoutSession } from './nav.js';

	let menuOpen = $state(false);
	let loggingOut = $state(false);
	let menuRoot: HTMLDivElement | undefined = $state();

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

	function handleWindowClick(e: MouseEvent) {
		if (menuOpen && menuRoot && !menuRoot.contains(e.target as Node)) {
			menuOpen = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && menuOpen) {
			menuOpen = false;
		}
	}

	async function handleLogout() {
		if (loggingOut) return;
		loggingOut = true;
		try {
			const ok = await logoutSession();
			if (ok) menuOpen = false;
		} finally {
			loggingOut = false;
		}
	}

	const isPrivacy = $derived(page.url.pathname.startsWith('/app/privasi'));
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<header
	class="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b glass px-3 sm:hidden print:hidden"
>
	<div bind:this={menuRoot} class="relative flex min-w-0 items-center">
		<button
			type="button"
			onclick={() => (menuOpen = !menuOpen)}
			aria-expanded={menuOpen}
			aria-haspopup="menu"
			aria-controls="mobile-topbar-brand-menu"
			aria-label="Menu navigasi Mindscape"
			class="press inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-control)] pr-1.5 transition-colors duration-[var(--dur-state)] hover:bg-subtle/70"
		>
			<span class="min-[420px]:hidden">
				<BrandMark href={null} compact class="text-heading" />
			</span>
			<span class="hidden min-[420px]:inline-flex">
				<BrandMark href={null} class="gap-1.5 text-heading" />
			</span>
			<ChevronDown
				class="size-3.5 shrink-0 text-ink-3 transition-transform duration-[var(--dur-state)] {menuOpen
					? 'rotate-180'
					: ''}"
				aria-hidden="true"
			/>
		</button>

		{#if menuOpen}
			<div
				id="mobile-topbar-brand-menu"
				role="menu"
				aria-label="Pilihan navigasi akun"
				transition:fly={{ y: 6, duration: motionSafe(DURATION.drawer) }}
				class="absolute top-full left-0 z-40 mt-2 w-56 rounded-2xl border border-border bg-surface p-1.5 shadow-lift"
			>
				<a
					href={resolve('/')}
					role="menuitem"
					onclick={() => (menuOpen = false)}
					class="press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
				>
					<ArrowLeft class="size-4 shrink-0 text-ink-3" aria-hidden="true" />
					<span class="min-w-0 flex-1">
						<span class="block leading-tight font-semibold text-heading">Kembali</span>
						<span class="block text-[11px] leading-tight text-ink-3">Ke halaman utama</span>
					</span>
				</a>

				{#if auth.isAuthenticated}
					<div class="my-1 border-t border-border" role="separator"></div>
					<button
						type="button"
						role="menuitem"
						disabled={loggingOut}
						onclick={handleLogout}
						class="press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading disabled:opacity-50"
					>
						<LogOut class="size-4 shrink-0 text-ink-3" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block leading-tight font-semibold text-heading">
								{loggingOut ? 'Keluar…' : 'Keluar sesi'}
							</span>
							<span class="block text-[11px] leading-tight text-ink-3">Logout dari akun ini</span>
						</span>
					</button>
				{/if}
			</div>
		{/if}
	</div>

	<div class="flex shrink-0 items-center gap-1">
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

		<a
			href="/bantuan"
			aria-label="Saya butuh bantuan"
			class="press inline-flex min-h-10 items-center"
		>
			<span
				class="inline-flex items-center gap-1 rounded-full border border-teal/50 bg-teal-subtle px-2.5 py-1.5 text-xs leading-none font-medium text-teal transition-colors duration-[var(--dur-state)] hover:bg-[color-mix(in_srgb,var(--teal)_12%,var(--surface))]"
			>
				<HeartHandshake class="size-3.5 shrink-0" aria-hidden="true" />
				<span>Bantuan</span>
			</span>
		</a>
	</div>
</header>
