<script lang="ts">
	import { Sun, Moon, Monitor, LogOut, LogIn } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import HelpButton from '#lib/components/domain/HelpButton.svelte';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { DESKTOP_NAV, isNavActive } from './nav.js';

	let loggingOut = $state(false);

	async function handleLogout() {
		if (loggingOut) return;
		loggingOut = true;
		try {
			await auth.logout();
			toast.push('Kamu sudah keluar dari sesi.', 'neutral');
			await goto(resolve('/masuk'));
		} catch {
			toast.push('Gagal keluar dari sesi. Coba lagi sebentar.', 'amber');
		} finally {
			loggingOut = false;
		}
	}

	const themeOptions: { id: ThemeChoice; label: string }[] = [
		{ id: 'light', label: 'Terang' },
		{ id: 'dark', label: 'Gelap' },
		{ id: 'system', label: 'Sistem' }
	];

	const themeCycle: ThemeChoice[] = ['light', 'dark', 'system'];
	const themeLabel: Record<ThemeChoice, string> = {
		light: 'Tema: Terang',
		dark: 'Tema: Gelap',
		system: 'Tema: Sistem'
	};

	function nextTheme() {
		const idx = themeCycle.indexOf(theme.choice);
		theme.set(themeCycle[(idx + 1) % themeCycle.length]);
	}
</script>

<aside
	aria-label="Navigasi samping"
	class="sticky top-0 hidden h-dvh shrink-0 flex-col justify-between border-r border-border bg-surface sm:flex sm:w-[72px] sm:items-center sm:px-2 sm:py-5 lg:w-[230px] lg:items-stretch lg:p-6 print:hidden"
>
	<div class="flex flex-col gap-6">
		<div class="flex flex-col gap-2.5 sm:items-center lg:items-start lg:px-1 lg:py-1">
			<BrandMark href="/" class="hidden text-heading lg:inline-flex" />
			<BrandMark href="/" compact class="text-heading lg:hidden" />
			{#if auth.isResolving}
				<span class="hidden lg:block" aria-busy="true">
					<Skeleton class="h-6 w-28 rounded-full" />
				</span>
			{:else if auth.isAuthenticated && auth.user}
				<div class="hidden w-full flex-wrap items-center gap-1.5 lg:flex">
					<span
						class="font-metric inline-flex max-w-full items-center truncate rounded-full border border-border bg-subtle/75 px-2.5 py-1 text-[12px] leading-4 text-ink-2"
						title={auth.user.email ?? auth.user.displayName}
					>
						{#if auth.user.isDemo}
							Mode Demo · {baselineStatus.activeDays} Hari
						{:else}
							{auth.user.displayName}
						{/if}
					</span>
					{#if !auth.user.isDemo}
						<span
							class="pointer-events-none inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border border-teal/30 bg-teal-subtle/70 px-2 py-1 text-[11px] leading-4 font-medium text-teal select-none"
						>
							<span class="size-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true"></span>
							<span>Akun pribadi</span>
						</span>
					{/if}
				</div>
			{:else}
				<a
					href={resolve('/masuk')}
					class="font-metric hidden items-center gap-1.5 rounded-full border border-border bg-subtle/75 px-2.5 py-1 text-[12px] leading-4 text-ocean transition-colors hover:border-ocean/40 lg:inline-flex"
				>
					<LogIn class="size-3" aria-hidden="true" />
					<span>Masuk / Demo</span>
				</a>
			{/if}
		</div>

		<nav aria-label="Navigasi utama" class="flex flex-col gap-1">
			{#each DESKTOP_NAV as item (item.href)}
				{@const active = isNavActive(item, page.url.pathname)}
				{@const Icon = item.icon}
				<a
					href={resolve(item.href)}
					aria-current={active ? 'page' : undefined}
					title={item.label}
					class="press flex min-h-11 items-center rounded-xl text-sm font-semibold transition-colors duration-[var(--dur-state)] sm:justify-center sm:px-0 lg:justify-start lg:px-4 {active
						? 'bg-subtle text-ocean'
						: 'text-ink-2 hover:bg-subtle/70 hover:text-heading'}"
				>
					<Icon
						class="size-[18px] shrink-0 lg:hidden {active ? 'text-ocean' : 'text-ink-3'}"
						aria-hidden="true"
					/>
					<span class="hidden truncate lg:inline">{item.label}</span>
				</a>
			{/each}
		</nav>
	</div>

	<div class="flex flex-col gap-3 border-t border-border pt-4 sm:items-center lg:items-stretch">
		<!-- Tablet icon-rail theme toggle -->
		<button
			type="button"
			onclick={nextTheme}
			aria-label={themeLabel[theme.choice]}
			title={themeLabel[theme.choice]}
			class="press inline-flex size-11 items-center justify-center rounded-xl text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading lg:hidden"
		>
			{#if theme.choice === 'light'}
				<Sun class="size-[18px] shrink-0" aria-hidden="true" />
			{:else if theme.choice === 'dark'}
				<Moon class="size-[18px] shrink-0" aria-hidden="true" />
			{:else}
				<Monitor class="size-[18px] shrink-0" aria-hidden="true" />
			{/if}
		</button>

		<!-- Desktop subtle 3-way theme toggle -->
		<div
			role="group"
			aria-label="Pilih tema tampilan"
			class="hidden grid-cols-3 rounded-full border border-border bg-canvas p-0.5 lg:grid"
		>
			{#each themeOptions as opt (opt.id)}
				{@const selected = theme.choice === opt.id}
				<button
					type="button"
					onclick={() => theme.set(opt.id)}
					aria-pressed={selected}
					class="press flex min-h-9 items-center justify-center rounded-full px-1.5 text-[11px] font-medium transition-colors duration-[var(--dur-state)] {selected
						? 'bg-surface text-heading shadow-soft'
						: 'text-ink-3 hover:text-heading'}"
				>
					{opt.label}
				</button>
			{/each}
		</div>

		<div class="hidden lg:block">
			<HelpButton block class="text-xs font-medium" />
		</div>
		<div class="lg:hidden">
			<HelpButton compact />
		</div>

		{#if auth.isAuthenticated}
			<button
				type="button"
				disabled={loggingOut}
				onclick={handleLogout}
				aria-label="Keluar dari sesi"
				title="Keluar"
				class="press inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading disabled:opacity-50 sm:size-11 sm:px-0 lg:h-10 lg:w-full lg:px-3"
			>
				<LogOut class="size-4 shrink-0" aria-hidden="true" />
				<span class="hidden lg:inline">{loggingOut ? 'Keluar…' : 'Keluar sesi'}</span>
			</button>
		{/if}
	</div>
</aside>
