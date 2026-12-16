<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { theme } from '#lib/stores/theme.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import Toaster from '#lib/components/ui/Toaster.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		theme.init();
		consent.init();
		auth.init();
	});

	// Transisi halaman cross-fade lembut (dilewati bila reduced motion / tidak didukung).
	onNavigate((navigation) => {
		if (
			!document.startViewTransition ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		)
			return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	<title>Mindscape</title>
</svelte:head>

{@render children()}
<Toaster />
