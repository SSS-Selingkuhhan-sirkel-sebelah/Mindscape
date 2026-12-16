<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, Clock, Laptop, X } from '@lucide/svelte';
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';

	let visible = $state(false);

	onMount(() => {
		if (productiveTime.noticeDismissed) return;
		const showId = setTimeout(() => {
			visible = true;
		}, 180);
		const hideId = setTimeout(() => {
			visible = false;
			productiveTime.dismissNotice();
		}, 5500);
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
		aria-label="Pemberitahuan penghitung Jam Produktif aktif"
		in:fly={{ y: 24, x: 18, duration: 420, easing: cubicOut }}
		out:fade={{ duration: 180 }}
		class="notice-popup fixed right-3 bottom-20 z-50 w-[min(calc(100vw-1.5rem),340px)] overflow-hidden rounded-2xl border border-amber/55 bg-surface shadow-deep sm:right-6 sm:bottom-6 print:hidden"
	>
		<!-- Garis aksen atas berkilau agar langsung menarik perhatian mata -->
		<div class="notice-shimmer h-1 w-full" aria-hidden="true"></div>

		<div class="flex flex-col gap-3 p-4">
			<div class="flex items-start gap-3">
				<!-- Ikon berdenyut (radar sonar) agar refleks melirik ke popup -->
				<div class="relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber/40 bg-amber-tint text-amber-ink">
					<span class="notice-ping absolute inset-0 rounded-xl border-2 border-amber/70" aria-hidden="true"></span>
					<Laptop class="relative z-10 size-5" aria-hidden="true" />
				</div>

				<div class="min-w-0 flex-1 space-y-1">
					<div class="flex items-center justify-between gap-2">
						<span class="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-ink uppercase">
							<span class="relative flex size-2" aria-hidden="true">
								<span class="absolute inline-flex size-full animate-ping rounded-full bg-amber opacity-75 motion-reduce:animate-none"></span>
								<span class="relative inline-flex size-2 rounded-full bg-amber"></span>
							</span>
							Jam Produktif Aktif
						</span>
						<button
							type="button"
							onclick={closePopup}
							aria-label="Tutup pemberitahuan Jam Produktif"
							class="press -mt-1 -mr-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-canvas hover:text-heading"
						>
							<X class="size-4" aria-hidden="true" />
						</button>
					</div>

					<p class="font-display text-[15px] leading-snug font-semibold text-heading">
						{#if productiveTime.resumedSameDay}
							Durasi hari ini dilanjutkan otomatis
						{:else}
							Durasi pemakaian laptop mulai dihitung
						{/if}
					</p>

					<p class="text-xs leading-relaxed text-ink-2">
						{#if productiveTime.resumedSameDay}
							Sesi ke-<span class="font-metric font-semibold text-heading">{productiveTime.todaySessions}</span> hari ini dilanjutkan dari sesi sebelumnya. Jika dibuka di hari berbeda, sistem otomatis mencatat data hari baru.
						{:else}
							Dihitung sejak kamu masuk sampai tab ditutup. Dibuka lagi hari ini akan berlanjut, beda hari masuk catatan baru.
						{/if}
					</p>
				</div>
			</div>

			<!-- Baris live timer berjalan + aksi cepat -->
			<div class="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas/85 px-3 py-2">
				<div class="flex items-center gap-2 whitespace-nowrap">
					<Clock class="size-3.5 shrink-0 text-teal" aria-hidden="true" />
					<span class="font-metric text-sm font-semibold text-heading">{productiveTime.todayTimerDisplay}</span>
					<span class="font-metric text-[11px] text-ink-3">· Sesi {productiveTime.todaySessions}</span>
				</div>

				<div class="flex items-center gap-2">
					<a
						href="/app/focus-dna"
						onclick={closePopup}
						class="inline-flex items-center gap-1 text-xs font-semibold text-ocean hover:underline underline-offset-4"
					>
						<span>Detail</span>
						<ArrowRight class="size-3.5" aria-hidden="true" />
					</a>
					<button
						type="button"
						onclick={closePopup}
						class="press cursor-pointer rounded-full bg-btn-deep px-3 py-1 text-[11px] font-semibold text-on-btn-deep transition-colors hover:bg-btn-deep-hover"
					>
						Mengerti
					</button>
				</div>
			</div>
		</div>
	</aside>
{/if}

<style>
	.notice-shimmer {
		background: linear-gradient(90deg, var(--amber), var(--teal), var(--ocean), var(--amber));
		background-size: 220% 100%;
	}

	@keyframes notice-nudge {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-6px);
		}
		40% {
			transform: translateX(5px);
		}
		60% {
			transform: translateX(-3px);
		}
		80% {
			transform: translateX(2px);
		}
	}

	@keyframes notice-ping-ring {
		0% {
			transform: scale(0.95);
			opacity: 0.75;
		}
		100% {
			transform: scale(1.45);
			opacity: 0;
		}
	}

	@keyframes shimmer-slide {
		0% {
			background-position: 0% 50%;
		}
		100% {
			background-position: 220% 50%;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.notice-popup {
			animation: notice-nudge 560ms cubic-bezier(0.22, 1, 0.36, 1) 420ms 1 both;
		}
		.notice-ping {
			animation: notice-ping-ring 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
		}
		.notice-shimmer {
			animation: shimmer-slide 3.2s linear infinite;
		}
	}
</style>
