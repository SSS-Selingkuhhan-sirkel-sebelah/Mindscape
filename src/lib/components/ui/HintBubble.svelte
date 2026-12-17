<script lang="ts">
	import { scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import type { Snippet } from 'svelte';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { HINT_AUTO_HIDE_MS } from '#lib/utils/checkinFlow.js';

	type Props = {
		text: string;
		/** Perataan bubble terhadap pembungkus; jaga bubble tetap di dalam tepi layar. */
		align?: 'start' | 'center' | 'end';
		/** Menerima id bubble saat tampil (`undefined` saat tersembunyi) untuk `aria-describedby`. */
		children: Snippet<[{ describedby: string | undefined }]>;
	};

	let { text, align = 'center', children }: Props = $props();

	const id = $props.id();
	const bubbleId = `${id}-hint`;

	let visible = $state(false);
	let hovering = false;
	let hideTimer: ReturnType<typeof setTimeout> | undefined;

	function clearHideTimer() {
		if (hideTimer !== undefined) {
			clearTimeout(hideTimer);
			hideTimer = undefined;
		}
	}

	function hide() {
		clearHideTimer();
		visible = false;
	}

	/** Tampilkan bubble; bila `autoHide`, sembunyikan otomatis setelah HINT_AUTO_HIDE_MS. */
	function show(autoHide: boolean) {
		clearHideTimer();
		visible = true;
		if (autoHide) hideTimer = setTimeout(hide, HINT_AUTO_HIDE_MS);
	}

	function onpointerenter(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		hovering = true;
		show(false);
	}

	function onpointerleave(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		hovering = false;
		hide();
	}

	function onpointerdown(e: PointerEvent) {
		if (e.pointerType === 'touch' || e.pointerType === 'pen') show(true);
	}

	function onfocusin() {
		// Saat kursor masih di atas opsi, bubble bertahan selama hover.
		show(!hovering);
	}

	function onfocusout() {
		hide();
	}

	// Escape ditangkap di window hanya selama bubble tampil, agar menutup juga saat hover tanpa fokus.
	$effect(() => {
		if (!visible) return;
		const onkeydown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') hide();
		};
		window.addEventListener('keydown', onkeydown);
		return () => window.removeEventListener('keydown', onkeydown);
	});

	$effect(() => clearHideTimer);

	const alignClass = $derived(
		align === 'start' ? 'left-0' : align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'
	);
	const tailClass = $derived(
		align === 'start' ? 'left-5' : align === 'end' ? 'right-5' : 'left-1/2 -translate-x-1/2'
	);
</script>

<!-- Pembungkus hanya mengamati event dari opsi di dalamnya; ia sendiri tidak interaktif. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
	class="relative inline-flex"
	{onpointerenter}
	{onpointerleave}
	{onpointerdown}
	{onfocusin}
	{onfocusout}
>
	{@render children({ describedby: visible ? bubbleId : undefined })}
	{#if visible}
		<span
			role="tooltip"
			id={bubbleId}
			transition:scale={{
				start: 0.94,
				opacity: 0,
				duration: motionSafe(DURATION.state),
				easing: cubicOut
			}}
			class="pointer-events-none absolute bottom-full z-30 mb-2 w-max max-w-[min(16rem,calc(100vw-2rem))] origin-bottom rounded-[var(--radius-control)] border border-deep-border bg-deep px-3 py-2 text-left text-xs leading-snug font-medium whitespace-normal text-on-deep shadow-lift {alignClass}"
		>
			{text}
			<span
				aria-hidden="true"
				class="absolute -bottom-1 size-2 rotate-45 border-r border-b border-deep-border bg-deep {tailClass}"
			></span>
		</span>
	{/if}
</span>
