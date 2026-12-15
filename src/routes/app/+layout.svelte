<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Sidebar from '#lib/components/layout/Sidebar.svelte';
	import TopBar from '#lib/components/layout/TopBar.svelte';
	import BottomNav from '#lib/components/layout/BottomNav.svelte';
	import DisclaimerFooter from '#lib/components/domain/DisclaimerFooter.svelte';
	import QuickCalmModal from '#lib/components/domain/QuickCalmModal.svelte';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Mulai hitung durasi Jam Produktif saat pengguna masuk area /app sampai tab ditutup.
	onMount(() => {
		productiveTime.startTracking();
		return () => productiveTime.stopTracking();
	});

	// Focus Room berjalan imersif tanpa sidebar & bottom nav (sesuai design.md bagian 4).
	const isImmersive = $derived(page.url.pathname === '/app/focus' || page.url.pathname.startsWith('/app/focus/'));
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
			{@render children()}
			<DisclaimerFooter />
		</main>
	</div>
</div>

{#if !isImmersive}
	<BottomNav />
{/if}

<QuickCalmModal />
