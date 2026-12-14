<script lang="ts">
	import { Send, Clock, ChevronDown, MessageCircle } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import { checkSafetyText } from '#lib/safety.js';
	import { COACH_DATA, type CoachMessage } from '#lib/mock/features.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	type Props = {
		rateLimited?: boolean;
		prefillText?: string;
		onPrefillConsumed?: () => void;
		class?: string;
	};

	let { rateLimited = false, prefillText = '', onPrefillConsumed, class: className = '' }: Props = $props();

	const MAX_CHARS = 280;
	const MAX_TURNS = 5;

	const QUICK_PROMPTS = [
		{
			label: 'Bagaimana atur jadwal besok?',
			reply:
				'Besok simpan 1 tugas berat di jam emasmu (09:00–11:30) dalam blok 50 menit, lalu alihkan tugas ringan seperti membalas pesan ke pukul 14:00–15:30 agar tidak memaksa konsentrasi saat energi turun.'
		},
		{
			label: 'Kenapa stresku naik?',
			reply:
				'Dari ringkasan angkanya, dua pemicu terbesar adalah tidur 5,5 jam selama 3 malam (di bawah baseline 7,0 jam) dan pindah tab yang naik ke 12 kali per 5 menit di siang hari. Kombinasi ini membuat skor stres naik ke 72 (+1,8σ).'
		},
		{
			label: 'Bantu pilih 1 tugas dulu',
			reply:
				'Dengan skor fokus 61 sore ini, pilih bagian paling ringkas yang bisa tuntas dalam 20–25 menit — misalnya merapikan kerangka atau daftar pustaka — lalu beri jeda mata sebelum lanjut.'
		}
	] as const;

	let messages = $state<CoachMessage[]>(COACH_DATA.initialMessages.map((m) => ({ ...m })));
	let draft = $state('');
	let replying = $state(false);
	let userTurns = $state(0);
	let whyOpen = $state(false);
	let inputEl: HTMLInputElement | undefined = $state();
	let streamEl: HTMLElement | undefined = $state();

	const isLimitReached = $derived(rateLimited || userTurns >= MAX_TURNS);
	const remainingChars = $derived(MAX_CHARS - draft.length);

	$effect(() => {
		if (prefillText) {
			draft = prefillText.slice(0, MAX_CHARS);
			onPrefillConsumed?.();
			requestAnimationFrame(() => inputEl?.focus());
		}
	});

	function scrollToBottom() {
		requestAnimationFrame(() => {
			if (streamEl) streamEl.scrollTop = streamEl.scrollHeight;
		});
	}

	function sendText(rawText: string, customReply?: string) {
		const text = rawText.trim();
		if (!text || replying || isLimitReached) return;

		// Aturan safety net: deteksi deterministik sebelum balasan coach, tanpa LLM.
		if (checkSafetyText(text).triggered) {
			goto('/bantuan?from=coach');
			return;
		}

		const now = new Date();
		const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

		messages = [...messages, { id: `u-${Date.now()}`, sender: 'user', text, time }];
		draft = '';
		replying = true;
		scrollToBottom();

		const replyText = customReply ?? COACH_DATA.cannedReplies[userTurns % COACH_DATA.cannedReplies.length];
		userTurns += 1;

		setTimeout(() => {
			messages = [...messages, { id: `c-${Date.now()}`, sender: 'coach', text: replyText, time }];
			replying = false;
			scrollToBottom();
		}, 750);
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		sendText(draft);
	}
</script>

<Card padding="none" class="flex flex-col overflow-hidden rounded-2xl {className}">
	<!-- Header Strip (Stitch editorial style) -->
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
		<div class="flex items-center gap-2.5">
			<h2 class="font-display text-headline-md font-medium text-heading">Coach Mindscape</h2>
		</div>
		<span class="font-metric rounded-full border border-border bg-canvas px-3 py-1 text-xs text-ink-2">
			{userTurns}/{MAX_TURNS} giliran
		</span>
	</div>

	<!-- Honest Inline Privacy Banner -->
	<div class="flex items-start gap-2.5 border-b border-border bg-teal-subtle px-5 py-2.5 sm:px-6">
		<span class="mt-1.5 size-2 shrink-0 rounded-full bg-teal" aria-hidden="true"></span>
		<p class="text-[13px] leading-[18px] font-medium text-teal">
			Data pelacakan dikirim sebagai angka. Pesan yang kamu tulis di sini juga dibaca AI.
		</p>
	</div>

	<!-- Editorial Message Flow (No robot avatars) -->
	<div
		bind:this={streamEl}
		class="flex max-h-[460px] flex-col gap-5 overflow-y-auto p-5 sm:p-6"
		aria-live="polite"
	>
		<!-- Pesan pembuka editorial khas Stitch + disclosure "Kenapa saya bilang ini?" -->
		<article class="flex max-w-[96%] flex-col gap-3">
			<p class="font-display text-[20px] leading-[26px] font-medium text-heading sm:text-headline-md">
				Ritmemu dua hari terakhir terasa <AccentText>lebih padat</AccentText> dari biasanya.
			</p>
			<p class="text-[15px] leading-relaxed text-ink-2">
				Skor stresmu hari ini di
				<span class="font-metric font-medium text-heading">72 (+1,8σ)</span>
				dengan tidur rata-rata
				<span class="font-metric font-medium text-heading">5,5 jam</span>
				dan fokus mulai turun sekitar pukul
				<span class="font-metric font-medium text-heading">14:00</span>. Mau kita coba ringankan beban sore ini?
			</p>

			<div class="flex flex-col gap-2">
				<button
					type="button"
					aria-expanded={whyOpen}
					aria-controls="coach-why-box"
					onclick={() => (whyOpen = !whyOpen)}
					class="inline-flex min-h-10 items-center gap-1.5 self-start rounded-full border border-border bg-canvas px-3.5 py-1.5 text-xs font-semibold text-ocean transition-colors duration-[var(--dur-state)] hover:bg-subtle"
				>
					<span>Kenapa saya bilang ini?</span>
					<ChevronDown
						class="size-3.5 transition-transform duration-[var(--dur-drawer)] {whyOpen ? 'rotate-180' : ''}"
						aria-hidden="true"
					/>
				</button>

				{#if whyOpen}
					<div
						id="coach-why-box"
						transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
						class="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs"
					>
						<span class="font-metric text-ink-2">Baseline stres: 54</span>
						<span class="text-border-strong" aria-hidden="true">·</span>
						<span class="font-metric font-medium text-amber-ink">Saat ini: 72 (+1,8σ)</span>
						<span class="text-border-strong" aria-hidden="true">·</span>
						<span class="font-metric text-ink-2">Pindah tab: +140%</span>
					</div>
				{/if}
			</div>
		</article>

		<!-- Alur pesan lanjutan -->
		{#each messages as msg (msg.id)}
			<div class="anim-fade-up flex flex-col {msg.sender === 'user' ? 'items-end' : 'items-start'}">
				{#if msg.sender === 'user'}
					<div class="max-w-[85%] rounded-2xl border border-border bg-subtle px-4 py-3 text-[15px] leading-relaxed text-ink">
						<p>{msg.text}</p>
					</div>
				{:else}
					<div class="max-w-[92%] rounded-2xl border border-border bg-canvas px-4 py-3.5 text-[15px] leading-relaxed text-ink-2">
						<p>{msg.text}</p>
					</div>
				{/if}
				<span class="font-metric mt-1.5 px-1 text-[11px] text-ink-3">
					{msg.sender === 'coach' ? 'Coach' : 'Kamu'} · {msg.time}
				</span>
			</div>
		{/each}

		<!-- Indikator mengetik titik-titik lembut -->
		{#if replying}
			<div
				role="status"
				aria-label="Coach sedang menyusun tanggapan"
				class="inline-flex items-center gap-2.5 self-start rounded-2xl border border-border bg-canvas px-4 py-3"
			>
				<span class="inline-flex items-center gap-1.5" aria-hidden="true">
					<span class="size-2 animate-pulse rounded-full bg-ocean motion-reduce:animate-none"></span>
					<span
						class="size-2 animate-pulse rounded-full bg-teal motion-reduce:animate-none"
						style="animation-delay: 200ms"
					></span>
					<span
						class="size-2 animate-pulse rounded-full bg-ocean/60 motion-reduce:animate-none"
						style="animation-delay: 400ms"
					></span>
				</span>
				<span class="text-xs text-ink-3">Coach sedang menyusun tanggapan…</span>
			</div>
		{/if}
	</div>

	<!-- Bottom Composer Area -->
	<div class="flex flex-col gap-3 border-t border-border bg-surface p-4 sm:p-6">
		{#if isLimitReached}
			<div
				class="flex items-start gap-2.5 rounded-xl border border-amber/40 bg-amber-tint p-3.5 text-sm text-amber-ink"
			>
				<Clock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<p>
					Batas percakapan singkat sesi ini sudah tercapai agar refleksi tetap ringan. Coba ambil satu langkah ringan di
					samping, lalu kembali lagi nanti.
				</p>
			</div>
		{:else}
			<!-- Prompt chip cepat yang bisa diklik -->
			<div class="flex flex-wrap items-center gap-2" aria-label="Saran pertanyaan cepat">
				{#each QUICK_PROMPTS as chip (chip.label)}
					<button
						type="button"
						disabled={replying}
						onclick={() => sendText(chip.label, chip.reply)}
						class="press inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink-2 transition-colors duration-[var(--dur-state)] hover:border-ocean/40 hover:bg-subtle hover:text-heading disabled:opacity-50"
					>
						<MessageCircle class="size-3 shrink-0 text-ocean" aria-hidden="true" />
						<span>{chip.label}</span>
					</button>
				{/each}
			</div>

			<form onsubmit={handleSubmit} class="flex flex-col gap-2">
				<div class="flex items-center gap-2">
					<label for="coach-input" class="sr-only">Tulis refleksi singkatmu</label>
					<input
						bind:this={inputEl}
						id="coach-input"
						type="text"
						bind:value={draft}
						maxlength={MAX_CHARS}
						placeholder="Tulis refleksi singkatmu (maks. 280 karakter)…"
						class="min-h-11 min-w-0 flex-1 rounded-full border border-border-strong bg-canvas px-4 py-2.5 text-[15px] text-ink placeholder:text-ink-3 focus-visible:border-ocean"
					/>
					<Button
						type="submit"
						variant="deep"
						shape="pill"
						icon={Send}
						loading={replying}
						disabled={!draft.trim()}
						class="shrink-0 px-5"
					>
						Kirim
					</Button>
				</div>

				<div class="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
					<p class="text-ink-3">
						Bukan layanan terapi/medis · Jika sedang berat, hubungi
						<a href="/bantuan" class="font-medium text-teal hover:underline">Layanan Kemenkes 119 ext. 8</a>.
					</p>
					<span class="font-metric shrink-0 {remainingChars < 30 ? 'text-amber-ink' : 'text-ink-3'}">
						Sisa {remainingChars} karakter
					</span>
				</div>
			</form>
		{/if}
	</div>
</Card>
