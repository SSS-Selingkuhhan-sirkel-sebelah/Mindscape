<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowLeft, Home, RefreshCw, HeartHandshake } from '@lucide/svelte';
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
			? 'Tautan yang kamu buka mungkin sudah berpindah atau salah ketik. Datamu tetap aman.'
			: isServerError
				? 'Server Mindscape belum bisa dihubungi saat ini. Coba lagi beberapa saat lagi.'
				: page.error?.message || 'Halaman gagal dimuat saat ini. Coba kembali ke Ringkasan.'
	);

	let heading: HTMLHeadingElement | undefined = $state();

	onMount(() => heading?.focus());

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
			<a
				href={resolve('/bantuan')}
				class="inline-flex items-center gap-1.5 text-sm font-medium text-teal hover:underline"
			>
				<HeartHandshake class="size-4" aria-hidden="true" />
				Bantuan
			</a>
		</div>
	</header>

	<main class="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
		<Card padding="lg" class="space-y-4 text-center" role="alert" aria-live="polite">
			<p class="font-metric text-sm font-semibold text-ocean">{page.status}</p>
			<h1
				bind:this={heading}
				tabindex="-1"
				class="font-display text-headline-lg font-medium text-ink outline-none"
			>
				{title}
			</h1>
			<p class="text-sm leading-relaxed text-ink-2">{message}</p>
			<div class="flex flex-wrap justify-center gap-3 pt-2">
				{#if is404}
					<Button href={resolve('/')} icon={Home}>Beranda</Button>
					<Button href={resolve('/app')} variant="secondary" icon={ArrowLeft}>Ke Ringkasan</Button>
				{:else}
					<Button onclick={reloadPage} icon={RefreshCw}>Coba lagi</Button>
					<Button href={resolve('/')} variant="secondary" icon={Home}>Beranda</Button>
				{/if}
				<Button href={resolve('/bantuan')} variant="outline" icon={HeartHandshake}>Bantuan</Button>
			</div>
		</Card>
	</main>
</div>
