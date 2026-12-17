<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { HeartHandshake, ArrowRight } from '@lucide/svelte';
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

	// Focus Room berjalan imersif tanpa sidebar & bottom nav (sesuai design.md bagian 4).
	const isImmersive = $derived(
		page.url.pathname === '/app/focus' || page.url.pathname.startsWith('/app/focus/')
	);
</script>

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
			{#if safetyStore.active}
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

<QuickCalmModal />
