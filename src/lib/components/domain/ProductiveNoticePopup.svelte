<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, Clock, X } from '@lucide/svelte';
	import { fade } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';

	let visible = $state(false);

	onMount(() => {
		if (productiveTime.noticeDismissed) return;
		const showId = setTimeout(() => (visible = true), 350);
		const hideId = setTimeout(() => {
			visible = false;
			productiveTime.dismissNotice();
		}, 9000);
		return () => {
			clearTimeout(showId);
			clearTimeout(hideId);
		};
	});

	function closePopup() {
		visible = false;
		productiveTime.dismissNotice();
	}
</script>

{#if visible && !productiveTime.noticeDismissed}
	<aside
		role="status"
		aria-live="polite"
		aria-label="Jam Produktif aktif"
		out:fade={{ duration: 160 }}
		class="fixed right-3 bottom-20 z-50 w-[min(calc(100vw-1.5rem),320px)] rounded-xl border border-border bg-surface p-3.5 shadow-soft sm:right-6 sm:bottom-6 print:hidden"
	>
		<div class="flex items-start gap-2.5">
			<span
				class="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-subtle text-teal"
			>
				<Clock class="size-4" aria-hidden="true" />
			</span>
			<div class="min-w-0 flex-1 space-y-1">
				<div class="flex items-center justify-between gap-2">
					<p class="text-xs font-semibold text-heading">Jam Produktif aktif</p>
					<button
						type="button"
						onclick={closePopup}
						aria-label="Tutup pemberitahuan Jam Produktif"
						class="press -mt-1 -mr-1 inline-flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-canvas hover:text-heading"
					>
						<X class="size-4" aria-hidden="true" />
					</button>
				</div>
				<p class="text-[11px] leading-relaxed text-ink-2">
					Timer berjalan {productiveTime.todayTimerDisplay}. Waktu tetap dihitung sampai tab
					ditutup.
				</p>
				<a
					href={resolve('/app/focus-dna')}
					onclick={closePopup}
					class="inline-flex items-center gap-1 text-[11px] font-semibold text-ocean hover:underline"
				>
					Lihat detail
					<ArrowRight class="size-3" aria-hidden="true" />
				</a>
			</div>
		</div>
	</aside>
{/if}
