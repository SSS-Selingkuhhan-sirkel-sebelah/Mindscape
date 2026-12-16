<script lang="ts">
	import { ArrowLeft, Home, RefreshCw } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';

	const is404 = $derived(page.status === 404);
	const isServerError = $derived(page.status >= 500);
	const title = $derived(
		is404
			? 'Halaman tidak ditemukan'
			: isServerError
				? 'Layanan sedang bermasalah'
				: 'Terjadi kendala'
	);
	const message = $derived(
		is404
			? 'Tautan yang kamu buka mungkin sudah berpindah atau salah ketik. Tenang, datamu aman.'
			: isServerError
				? 'Server Mindscape belum bisa dihubungi saat ini. Coba lagi beberapa saat lagi.'
				: page.error?.message || 'Halaman gagal dimuat saat ini. Coba kembali ke Ringkasan.'
	);

	function reloadPage() {
		window.location.reload();
	}
</script>

<svelte:head>
	<title>{title} · Mindscape</title>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	<header class="border-b border-border bg-surface">
		<div class="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
			<BrandMark href={resolve('/')} />
			<a href={resolve('/bantuan')} class="text-sm font-medium text-teal hover:underline">
				Layanan Bantuan
			</a>
		</div>
	</header>

	<main class="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
		<Card padding="lg" class="space-y-4 text-center">
			<p class="font-metric text-sm font-semibold text-ocean">{page.status}</p>
			<h1 class="font-display text-headline-lg font-medium text-ink">{title}</h1>
			<p class="text-sm leading-relaxed text-ink-2">{message}</p>
			<div class="flex flex-wrap justify-center gap-3 pt-2">
				<Button href={resolve('/app')} icon={ArrowLeft}>Ke Ringkasan</Button>
				<Button href={resolve('/')} variant="secondary" icon={Home}>Beranda</Button>
				<Button onclick={reloadPage} variant="outline" icon={RefreshCw}>Coba lagi</Button>
			</div>
		</Card>
	</main>
</div>
