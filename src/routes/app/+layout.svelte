<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { HeartHandshake, ArrowRight, X } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import Sidebar from '#lib/components/layout/Sidebar.svelte';
	import TopBar from '#lib/components/layout/TopBar.svelte';
	import BottomNav from '#lib/components/layout/BottomNav.svelte';
	import DisclaimerFooter from '#lib/components/domain/DisclaimerFooter.svelte';
	import QuickCalmModal from '#lib/components/domain/QuickCalmModal.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Mulai hitung durasi Jam Produktif, pulihkan sesi (`GET /me`), lalu muat cache workspace secara paralel.
	onMount(() => {
		void (async () => {
			await auth.hydrate();
			if (auth.isAuthenticated && auth.user) {
				void workspace.loadCore(auth.user.id);
				void safetyStore.refresh();
				void consent.syncFromApi();
				return;
			}
			if (auth.isGuest) redirectToLogin();
		})();
		productiveTime.startTracking();
		return () => productiveTime.stopTracking();
	});

	let redirecting = $state(false);
	function redirectToLogin() {
		if (redirecting) return;
		redirecting = true;
		const next = `${page.url.pathname}${page.url.search}`;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${resolve('/masuk')}?next=${encodeURIComponent(next)}`);
	}

	// Sesi bisa berakhir saat halaman sudah terbuka (401 dari API). Jangan biarkan UI akun.
	$effect(() => {
		if (auth.isGuest) redirectToLogin();
	});

	const FLOATING_SAFETY_PREFIXES = [
		'/app/focus',
		'/app/checkin',
		'/app/focus-dna',
		'/app/prediksi'
	] as const;

	// Focus Room berjalan imersif tanpa sidebar & bottom nav (sesuai design.md bagian 4).
	const isImmersive = $derived(
		page.url.pathname === '/app/focus' || page.url.pathname.startsWith('/app/focus/')
	);
	const isSummaryPage = $derived(page.url.pathname === '/app');
	const useFloatingSafety = $derived(
		FLOATING_SAFETY_PREFIXES.some(
			(prefix) => page.url.pathname === prefix || page.url.pathname.startsWith(`${prefix}/`)
		)
	);

	// Popover ruang bantuan mengambang khusus di Focus Room, Check-in, Focus DNA, & Prediksi 7 Hari.
	let safetyHoverOpen = $state(false);
	let safetyClickOpen = $state(false);
	let safetyFabRoot: HTMLDivElement | undefined = $state();
	const safetyPopoverOpen = $derived(safetyHoverOpen || safetyClickOpen);

	function closeSafetyPopover() {
		safetyHoverOpen = false;
		safetyClickOpen = false;
	}

	function toggleSafetyPopover() {
		if (safetyClickOpen) {
			closeSafetyPopover();
		} else {
			safetyClickOpen = true;
		}
	}

	function handleWindowClick(e: MouseEvent) {
		if (safetyPopoverOpen && safetyFabRoot && !safetyFabRoot.contains(e.target as Node)) {
			closeSafetyPopover();
		}
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && safetyPopoverOpen) {
			closeSafetyPopover();
		}
	}

	$effect(() => {
		if (!useFloatingSafety || !safetyStore.active) {
			closeSafetyPopover();
		}
	});
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<a
	href="#konten-utama"
	class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-ocean-action focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-ocean-action"
>
	Lewati ke konten utama
</a>

<div class="flex min-h-dvh bg-canvas text-ink">
	{#if !isImmersive}
		<Sidebar />
	{/if}

	<div class="flex min-w-0 flex-1 flex-col">
		{#if !isImmersive}
			<TopBar />
		{/if}

		<main
			id="konten-utama"
			class="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10 {isImmersive
				? ''
				: 'pb-24 sm:pb-10'}"
		>
			{#if safetyStore.active && !useFloatingSafety && !isSummaryPage}
				<aside
					aria-label="Ruang bantuan aktif"
					class="mb-6 flex flex-col gap-3 rounded-2xl border border-teal/40 bg-teal-subtle px-5 py-4 text-ink sm:flex-row sm:items-center sm:justify-between"
				>
					<div class="flex items-start gap-3">
						<HeartHandshake class="mt-0.5 size-5 shrink-0 text-teal" aria-hidden="true" />
						<div class="space-y-0.5">
							<p class="text-sm font-semibold text-heading">
								{safetyStore.status?.title || 'Ruang bantuan sedang aktif'}
							</p>
							<p class="text-xs leading-relaxed text-ink-2">
								Langkah harian dijeda sementara untuk memberimu ruang tenang. Kamu bisa melihat
								kontak bantuan atau menutupnya kapan pun kamu siap.
							</p>
						</div>
					</div>
					<Button href="/bantuan" variant="support" shape="pill" icon={ArrowRight} class="shrink-0">
						Buka Ruang Bantuan
					</Button>
				</aside>
			{/if}

			{#if auth.hydrateError}
				<div
					class="flex max-w-lg flex-col gap-3 rounded-2xl border border-amber/40 bg-subtle px-5 py-4"
				>
					<p class="text-sm font-semibold text-heading">Sesi belum bisa dipulihkan</p>
					<p class="text-xs leading-relaxed text-ink-2">{auth.hydrateError}</p>
					<div>
						<Button
							variant="outline"
							shape="pill"
							size="md"
							onclick={() => void auth.hydrate(true)}
						>
							Coba lagi
						</Button>
					</div>
				</div>
			{:else if auth.isResolving}
				<div class="space-y-5" aria-busy="true" aria-label="Memulihkan sesi akun">
					<Skeleton class="h-9 w-2/3 max-w-md" />
					<Skeleton class="h-4 w-1/2 max-w-sm" />
					<div class="grid gap-4 sm:grid-cols-2">
						<Skeleton class="h-40 rounded-2xl" />
						<Skeleton class="h-40 rounded-2xl" />
					</div>
				</div>
			{:else if redirecting}
				<div class="space-y-5" aria-busy="true" aria-label="Mengalihkan ke halaman masuk">
					<Skeleton class="h-9 w-2/3 max-w-md" />
					<Skeleton class="h-40 rounded-2xl" />
				</div>
			{:else}
				{@render children()}
			{/if}
			<DisclaimerFooter />
		</main>
	</div>
</div>

{#if !isImmersive}
	<BottomNav />
{/if}

{#if safetyStore.active && useFloatingSafety}
	<div
		bind:this={safetyFabRoot}
		role="group"
		aria-label="Pintasan ruang bantuan aktif"
		onpointerenter={(e) => {
			if (e.pointerType === 'mouse') safetyHoverOpen = true;
		}}
		onpointerleave={(e) => {
			if (e.pointerType === 'mouse') safetyHoverOpen = false;
		}}
		class="fixed right-4 z-40 sm:right-6 sm:bottom-6 print:hidden {isImmersive
			? 'bottom-4'
			: 'bottom-20'}"
	>
		{#if safetyPopoverOpen}
			<div class="absolute right-0 bottom-full pb-2.5">
				<aside
					id="floating-safety-popover"
					aria-label="Ringkasan ruang bantuan aktif"
					transition:fly={{ y: 6, duration: motionSafe(DURATION.drawer) }}
					class="w-[min(calc(100vw-2rem),272px)] rounded-2xl border border-teal/40 bg-surface p-3.5 shadow-lift"
				>
					<div class="flex items-start justify-between gap-2">
						<div class="flex items-center gap-1.5 text-teal">
							<HeartHandshake class="size-4 shrink-0" aria-hidden="true" />
							<p class="text-xs font-semibold text-heading">
								{safetyStore.status?.title || 'Ruang bantuan aktif'}
							</p>
						</div>
						<button
							type="button"
							onclick={closeSafetyPopover}
							aria-label="Tutup pesan ruang bantuan"
							class="press -mt-1 -mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-heading"
						>
							<X class="size-3.5" aria-hidden="true" />
						</button>
					</div>
					<p class="mt-1.5 text-[11px] leading-relaxed text-ink-2">
						Langkah harian dijeda sementara. Buka ruang bantuan kapan pun kamu siap.
					</p>
					<div class="mt-2.5">
						<a
							href={resolve('/bantuan')}
							onclick={closeSafetyPopover}
							class="press inline-flex items-center gap-1.5 rounded-full border border-teal/45 bg-teal-subtle px-3 py-1.5 text-[11px] font-semibold text-teal transition-colors hover:border-teal"
						>
							<span>Buka Ruang Bantuan</span>
							<ArrowRight class="size-3 shrink-0" aria-hidden="true" />
						</a>
					</div>
				</aside>
			</div>
		{/if}

		<button
			type="button"
			onclick={toggleSafetyPopover}
			aria-expanded={safetyPopoverOpen}
			aria-controls="floating-safety-popover"
			aria-label="Status ruang bantuan aktif"
			class="press relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-teal/50 bg-teal-subtle text-teal shadow-lift transition-colors duration-[var(--dur-state)] hover:bg-[color-mix(in_srgb,var(--teal)_14%,var(--surface))]"
		>
			<HeartHandshake class="size-5" aria-hidden="true" />
			<span
				class="absolute top-2 right-2 size-2 rounded-full bg-teal ring-2 ring-teal-subtle"
				aria-hidden="true"
			></span>
		</button>
	</div>
{/if}

<QuickCalmModal />
