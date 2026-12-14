<script lang="ts">
	import { ArrowLeft, Home } from '@lucide/svelte';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';

	const is404 = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{is404 ? 'Halaman tidak ditemukan' : 'Terjadi kendala'} · Mindscape</title>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	<header class="border-b border-border bg-surface">
		<div class="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
			<BrandMark href="/" />
			<a href="/bantuan" class="text-sm font-medium text-teal hover:underline">Layanan Bantuan</a>
		</div>
	</header>

	<main class="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
		<Card padding="lg" class="space-y-4 text-center">
			<p class="font-metric text-sm font-semibold text-ocean">{page.status}</p>
			<h1 class="font-display text-headline-lg font-medium text-ink">
				{is404 ? 'Halaman ini tidak ditemukan' : 'Ada kendala sementara'}
			</h1>
			<p class="text-sm leading-relaxed text-ink-2">
				{is404
					? 'Tautan yang kamu buka mungkin sudah berpindah atau salah ketik. Tenang, datamu aman.'
					: page.error?.message || 'Halaman gagal dimuat saat ini. Coba kembali ke Ringkasan.'}
			</p>
			<div class="flex flex-wrap justify-center gap-3 pt-2">
				<Button href="/app" icon={ArrowLeft}>Ke Ringkasan</Button>
				<Button href="/" variant="secondary" icon={Home}>Beranda</Button>
			</div>
		</Card>
	</main>
</div>
