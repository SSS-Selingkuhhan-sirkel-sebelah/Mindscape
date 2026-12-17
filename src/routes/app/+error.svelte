<script lang="ts">
	import { RefreshCw, Home } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';

	const is404 = $derived(page.status === 404);
	const message = $derived(
		is404
			? 'Halaman di dalam aplikasi ini tidak ditemukan.'
			: page.status >= 500
				? 'Server Mindscape sedang bermasalah. Coba lagi beberapa saat lagi.'
				: page.error?.message || 'Bagian ini gagal dimuat. Coba lagi atau kembali ke Ringkasan.'
	);
</script>

<svelte:head>
	<title>{is404 ? 'Halaman tidak ditemukan' : 'Kendala aplikasi'} · Mindscape</title>
</svelte:head>

<Card class="mx-auto max-w-xl rounded-2xl" role="alert" aria-live="polite">
	<div class="space-y-3 text-center">
		<p class="font-metric text-xs font-semibold text-ocean">{page.status}</p>
		<h1 class="font-display text-headline-md font-medium text-heading">
			{is404 ? 'Halaman tidak ditemukan' : 'Bagian ini belum bisa dimuat'}
		</h1>
		<p class="text-sm leading-relaxed text-ink-2">{message}</p>
		<div class="flex flex-wrap justify-center gap-2.5 pt-1">
			{#if !is404}
				<Button
					onclick={() => window.location.reload()}
					variant="deep"
					shape="pill"
					icon={RefreshCw}
				>
					Coba lagi
				</Button>
			{/if}
			<Button href={resolve('/app')} variant="outline" shape="pill" icon={Home}>
				Ke Ringkasan
			</Button>
			<Button href={resolve('/')} variant="ghost" shape="pill">Beranda</Button>
		</div>
	</div>
</Card>
