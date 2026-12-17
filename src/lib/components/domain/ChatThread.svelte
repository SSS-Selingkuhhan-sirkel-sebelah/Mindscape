<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		ArrowUp,
		Clock,
		ChevronDown,
		RotateCcw,
		CircleAlert,
		Sparkles,
		Phone,
		ShieldAlert,
		Info,
		X
	} from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Card from '#lib/components/ui/Card.svelte';
	import { SAFETY_HOTLINE } from '#lib/config/safety.js';
	import { checkSafetyText } from '#lib/safety.js';
	import { isApiError } from '#lib/api/client.js';
	import type {
		CoachChatData,
		CoachScope,
		SafetyChannel,
		SafetyStatusData
	} from '#lib/api/coach.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	interface ChatBubble {
		id: string;
		sender: 'coach' | 'user';
		text: string;
		time: string;
		saran?: string[];
		scope?: CoachScope | null;
		fallbackUsed?: boolean;
		isSafety?: boolean;
		safetyTitle?: string | null;
		notSaved?: boolean;
		safetyChannels?: SafetyChannel[];
	}

	type Props = {
		openingInsight?: string | null;
		openingSuggestions?: string[];
		explainerItems?: string[];
		disclaimer?: string | null;
		baselineReady?: boolean | null;
		dataDays?: number | null;
		rateLimited?: boolean;
		disabled?: boolean;
		disabledNotice?: string | null;
		prefillText?: string;
		onPrefillConsumed?: () => void;
		onSendMessage: (message: string, threadId: string | null) => Promise<CoachChatData>;
		onSafetyTriggered?: (safety: SafetyStatusData) => void;
		onInputSummaryUpdated?: (summary: Record<string, unknown>) => void;
		onConsentRequired?: (signal?: string) => void;
		class?: string;
	};

	let {
		openingInsight = null,
		openingSuggestions = [],
		explainerItems = [],
		disclaimer = null,
		baselineReady = null,
		dataDays = null,
		rateLimited = false,
		disabled = false,
		disabledNotice = null,
		prefillText = '',
		onPrefillConsumed,
		onSendMessage,
		onSafetyTriggered,
		onInputSummaryUpdated,
		onConsentRequired,
		class: className = ''
	}: Props = $props();

	const MAX_CHARS = 1000;

	const QUICK_PROMPTS = [
		{ label: 'Fokus menurun', prompt: 'Aku merasa fokusku menurun akhir-akhir ini.' },
		{
			label: 'Kebiasaan kecil',
			prompt: 'Apa satu kebiasaan kecil yang bisa aku coba hari ini?'
		},
		{ label: 'Privasi dataku', prompt: 'Bagaimana Mindscape menjaga privasi dataku?' }
	] as const;

	// Bubble berwarna lembut untuk saran singkat Coach (maks 3 item), bisa diklik untuk lanjut ngobrol.
	const SARAN_BUBBLE_TONES = [
		'border-teal/35 bg-teal-subtle text-teal hover:border-teal/60',
		'border-ocean/30 bg-ocean/10 text-ocean hover:border-ocean/55',
		'border-amber/35 bg-amber-tint/75 text-amber-ink hover:border-amber/60'
	] as const;

	let messages = $state<ChatBubble[]>([]);
	let threadId = $state<string | null>(null);
	let draft = $state('');
	let replying = $state(false);
	let slowReply = $state(false);
	let serverRateLimited = $state(false);
	let chatError = $state<string | null>(null);
	let latestDisclaimer = $state<string | null>(null);
	let whyOpen = $state(false);
	let infoOpen = $state(false);
	let inputEl: HTMLInputElement | undefined = $state();
	let streamEl: HTMLElement | undefined = $state();
	let slowTimer: ReturnType<typeof setTimeout> | undefined;

	const isLimitReached = $derived(rateLimited || serverRateLimited);
	const remainingChars = $derived(MAX_CHARS - draft.length);
	const activeDisclaimer = $derived(latestDisclaimer ?? disclaimer);
	const visibleOpeningSuggestions = $derived(openingSuggestions.slice(0, 3));
	const visibleExplainers = $derived(explainerItems.slice(0, 5));
	const isLearningBaseline = $derived(
		baselineReady === false || (dataDays !== null && dataDays < 7)
	);

	function clearSlowTimer() {
		if (slowTimer) {
			clearTimeout(slowTimer);
			slowTimer = undefined;
		}
		slowReply = false;
	}

	onDestroy(clearSlowTimer);

	$effect(() => {
		if (prefillText) {
			draft = prefillText.slice(0, MAX_CHARS);
			onPrefillConsumed?.();
			requestAnimationFrame(() => inputEl?.focus());
		}
	});

	function formatTimeNow(): string {
		const now = new Date();
		return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
	}

	function scrollToBottom() {
		requestAnimationFrame(() => {
			if (streamEl) streamEl.scrollTop = streamEl.scrollHeight;
		});
	}

	function resetThread() {
		if (!window.confirm('Mulai percakapan baru? Riwayat chat saat ini akan dihapus.')) return;
		messages = [];
		threadId = null;
		chatError = null;
		serverRateLimited = false;
		whyOpen = false;
	}

	function useSuggestionAsPrompt(saranText: string) {
		if (replying || disabled || isLimitReached) return;
		draft = `Bantu aku mulai langkah ini: ${saranText}`.slice(0, MAX_CHARS);
		requestAnimationFrame(() => inputEl?.focus());
	}

	async function sendText(rawText: string) {
		const text = rawText.trim().slice(0, MAX_CHARS);
		if (!text || replying || isLimitReached || disabled) return;

		chatError = null;
		const time = formatTimeNow();
		const userMsgId = `u-${Date.now()}`;

		messages = [...messages, { id: userMsgId, sender: 'user', text, time }];
		draft = '';
		replying = true;
		clearSlowTimer();
		slowTimer = setTimeout(() => {
			slowReply = true;
		}, 4000);
		scrollToBottom();

		try {
			const res = await onSendMessage(text, threadId);
			const triggeredSafety = Boolean(res.safety && (res.safety.active || res.safety.eventId));

			// Jangan menimpa threadId saat crisis bypass karena backend mengembalikan UUID sementara
			// yang tidak disimpan ke DB (agar pesan normal berikutnya tidak terkena 404).
			if (!triggeredSafety && res.threadId) {
				threadId = res.threadId;
			}
			if (!triggeredSafety && Object.keys(res.inputSummary).length > 0) {
				onInputSummaryUpdated?.(res.inputSummary);
			}
			if (res.disclaimer) {
				latestDisclaimer = res.disclaimer;
			}

			// Crisis bypass: pesan user tetap tampil sementara dengan catatan "tidak disimpan ke riwayat".
			if (triggeredSafety) {
				messages = messages.map((m) => (m.id === userMsgId ? { ...m, notSaved: true } : m));
			}

			messages = [
				...messages,
				{
					id: `c-${Date.now()}`,
					sender: 'coach',
					text: res.reply,
					time: formatTimeNow(),
					saran: res.saran.slice(0, 3),
					scope: res.scope,
					fallbackUsed: res.fallbackUsed,
					isSafety: triggeredSafety,
					safetyTitle: res.safety?.title ?? null,
					notSaved: triggeredSafety,
					safetyChannels: res.safety?.channels ?? []
				}
			];

			if (triggeredSafety && res.safety) {
				onSafetyTriggered?.(res.safety);
			}
		} catch (err) {
			if (isApiError(err)) {
				if (err.status === 429) {
					serverRateLimited = true;
					chatError = 'Batas 12 pesan/menit tercapai. Tunggu sebentar lalu coba lagi.';
				} else if (err.status === 403 && err.code === 'CONSENT_REQUIRED') {
					chatError = 'Izin Coach AI belum aktif. Aktifkan izin terlebih dahulu.';
					onConsentRequired?.(err.details?.signal);
				} else if (err.status === 0 && checkSafetyText(text).triggered) {
					void goto(resolve('/bantuan'));
					return;
				} else {
					chatError = err.message;
				}
			} else if (checkSafetyText(text).triggered) {
				void goto(resolve('/bantuan'));
				return;
			} else {
				chatError = 'Gagal mengirim pesan. Coba lagi sebentar.';
			}
			draft = text;
		} finally {
			clearSlowTimer();
			replying = false;
			scrollToBottom();
		}
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		void sendText(draft);
	}
</script>

<Card padding="none" class="flex flex-col overflow-hidden rounded-3xl {className}">
	<!-- Minimalist Chatbot Header with Signature Living Coach Orb -->
	<div
		class="flex items-center justify-between gap-3 border-b border-border/80 bg-surface px-5 py-3.5"
	>
		<div class="flex min-w-0 items-center gap-3">
			<!-- Signature UI Hook: Living Mindscape Coach Orb -->
			<div
				class="coach-orb-wrap relative flex size-9 shrink-0 items-center justify-center"
				aria-hidden="true"
			>
				<span class="coach-orb-halo {replying ? 'is-thinking' : ''}"></span>
				<span class="coach-orb-core {replying ? 'is-thinking' : ''}">
					<Sparkles class="size-4 text-white/95" />
				</span>
			</div>

			<div class="min-w-0">
				<h2 class="truncate text-[15px] font-semibold text-heading">Coach Mindscape</h2>
				<p class="flex items-center gap-1.5 truncate text-[11px] text-ink-3">
					<span
						class="inline-block size-1.5 shrink-0 rounded-full {replying
							? 'animate-pulse bg-ocean'
							: isLearningBaseline
								? 'bg-amber'
								: 'bg-teal'}"
						aria-hidden="true"
					></span>
					{#if replying}
						<span class="text-ocean">Mengetik…</span>
					{:else if isLearningBaseline}
						<span>Belajar baseline{dataDays !== null ? ` · ${dataDays}/7 hari` : ''}</span>
					{:else}
						<span>Siap menemani refleksi</span>
					{/if}
				</p>
			</div>
		</div>

		<div class="flex items-center gap-1">
			{#if messages.length > 0}
				<button
					type="button"
					onclick={resetThread}
					disabled={replying}
					title="Mulai percakapan baru"
					aria-label="Mulai percakapan baru"
					class="inline-flex size-8 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-subtle hover:text-heading disabled:opacity-40"
				>
					<RotateCcw class="size-4" aria-hidden="true" />
				</button>
			{/if}
			<button
				type="button"
				onclick={() => (infoOpen = !infoOpen)}
				aria-expanded={infoOpen}
				aria-controls="coach-info-popover"
				title="Info privasi & cakupan Coach"
				aria-label="Info privasi dan cakupan Coach"
				class="inline-flex size-8 items-center justify-center rounded-full transition-colors {infoOpen
					? 'bg-subtle text-ocean'
					: 'text-ink-3 hover:bg-subtle hover:text-heading'}"
			>
				{#if infoOpen}
					<X class="size-4" aria-hidden="true" />
				{:else}
					<Info class="size-4" aria-hidden="true" />
				{/if}
			</button>
		</div>
	</div>

	<!-- Collapsible Transparency Drawer (tersembunyi secara default agar chat bersih) -->
	{#if infoOpen}
		<div
			id="coach-info-popover"
			transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
			class="border-b border-border/80 bg-subtle/60 px-5 py-3 text-xs leading-relaxed text-ink-2"
		>
			<div class="flex flex-wrap gap-x-4 gap-y-1">
				<span>
					<strong class="font-semibold text-heading">Memori:</strong> 6 pesan terakhir sesi ini (tanpa
					memori permanen)
				</span>
				<span>
					<strong class="font-semibold text-heading">Batas:</strong> 12 pesan/menit · maks 1000 karakter
				</span>
			</div>
			<p class="mt-1 text-[11px] text-ink-3">
				{activeDisclaimer ??
					'Coach hanya membaca ringkasan angka (tanpa nama, email, atau catatan). Membahas stres, fokus, tidur, mood, kebiasaan, refleksi, dan fitur Mindscape — bukan diagnosis medis.'}
			</p>
		</div>
	{/if}

	<!-- Breathable Conversational Stream -->
	<div
		bind:this={streamEl}
		class="coach-stream flex max-h-[540px] min-h-[370px] flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-5"
		aria-live="polite"
	>
		<!-- Pesan Pembuka Coach sebagai Chat Bubble Pertama (GET /coach/insight) -->
		<div class="flex items-end gap-2.5">
			<span class="coach-mini-orb mb-1 shrink-0" aria-hidden="true"></span>
			<div class="flex max-w-[88%] flex-col gap-2">
				<div
					class="rounded-2xl rounded-bl-md border border-border/80 bg-surface px-4 py-3 text-[14.5px] leading-relaxed text-ink shadow-soft"
				>
					<p>
						{openingInsight ??
							'Halo! Ada hal dari ritme atau beban hari ini yang ingin kita obrolkan?'}
					</p>

					<!-- Bubble Saran Berwarna (maks 3, bisa diklik untuk lanjut ngobrol) -->
					{#if visibleOpeningSuggestions.length > 0}
						<div class="mt-3 flex flex-wrap gap-1.5" aria-label="Saran singkat hari ini">
							{#each visibleOpeningSuggestions as saranItem, idx (`open-saran-${idx}`)}
								<button
									type="button"
									disabled={replying || disabled}
									onclick={() => useSuggestionAsPrompt(saranItem)}
									class="press rounded-2xl border px-3 py-1.5 text-left text-xs leading-snug font-medium transition-colors disabled:opacity-50 {SARAN_BUBBLE_TONES[
										idx % SARAN_BUBBLE_TONES.length
									]}"
								>
									{saranItem}
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<!-- Toggle "Kenapa?" super ringkas di bawah bubble pembuka -->
				{#if visibleExplainers.length > 0}
					<div class="flex flex-col gap-1.5 pl-1">
						<button
							type="button"
							aria-expanded={whyOpen}
							aria-controls="coach-why-box"
							onclick={() => (whyOpen = !whyOpen)}
							class="inline-flex items-center gap-1 self-start text-[11px] font-medium text-ink-3 transition-colors hover:text-ocean"
						>
							<span>Kenapa Coach bilang ini?</span>
							<ChevronDown
								class="size-3 transition-transform duration-[var(--dur-drawer)] {whyOpen
									? 'rotate-180'
									: ''}"
								aria-hidden="true"
							/>
						</button>

						{#if whyOpen}
							<div
								id="coach-why-box"
								transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
								class="flex flex-col gap-1 rounded-xl border border-border/80 bg-surface/90 px-3 py-2 text-[11px] leading-relaxed text-ink-2"
							>
								{#each visibleExplainers as item, idx (`${idx}-${item}`)}
									<p>• {item}</p>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>

		<!-- Alur Percakapan User & Coach -->
		{#each messages as msg (msg.id)}
			{#if msg.sender === 'user'}
				<div class="anim-fade-up flex flex-col items-end">
					<div
						class="max-w-[82%] rounded-2xl rounded-br-md px-4 py-2.5 text-[14.5px] leading-relaxed shadow-soft {msg.notSaved
							? 'border border-teal/40 bg-teal-subtle text-heading'
							: 'bg-ocean-action text-on-ocean-action'}"
					>
						<p class="whitespace-pre-line">{msg.text}</p>
					</div>
					<span class="font-metric mt-1 flex items-center gap-1.5 px-1 text-[10px] text-ink-3">
						<span>{msg.time}</span>
						{#if msg.notSaved}
							<span class="rounded-full border border-teal/35 bg-teal-subtle px-2 py-0.5 text-teal">
								tidak disimpan ke riwayat
							</span>
						{/if}
					</span>
				</div>
			{:else if msg.isSafety}
				<!-- Kartu Bantuan Crisis Bypass -->
				<div class="anim-fade-up flex items-end gap-2.5">
					<span class="coach-mini-orb is-calm mb-5 shrink-0" aria-hidden="true"></span>
					<div class="flex max-w-[90%] flex-col">
						<div
							class="flex flex-col gap-3 rounded-2xl rounded-bl-md border border-teal/45 bg-teal-subtle p-4 text-heading shadow-soft"
						>
							<div class="flex items-start gap-2">
								<ShieldAlert class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
								<div class="space-y-1">
									{#if msg.safetyTitle}
										<p class="text-xs font-semibold text-teal">{msg.safetyTitle}</p>
									{/if}
									<p class="text-[14.5px] leading-relaxed whitespace-pre-line">{msg.text}</p>
								</div>
							</div>

							<div class="flex flex-wrap gap-1.5">
								{#if msg.safetyChannels && msg.safetyChannels.length > 0}
									{#each msg.safetyChannels as ch (`${ch.name}-${ch.contact}`)}
										{@const telDigits = ch.contact.replace(/[^0-9+]/g, '')}
										{#if telDigits}
											<a
												href={`tel:${telDigits}`}
												title={ch.note ?? ch.name}
												class="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-surface px-3 py-1.5 text-xs font-semibold text-teal transition-colors hover:bg-canvas"
											>
												<Phone class="size-3" aria-hidden="true" />
												<span>{ch.name} · {ch.contact}</span>
											</a>
										{:else}
											<span
												title={ch.note ?? ch.name}
												class="inline-flex items-center rounded-full border border-teal/35 bg-surface/80 px-3 py-1.5 text-xs text-heading"
											>
												{ch.name}{ch.contact ? ` · ${ch.contact}` : ''}
											</span>
										{/if}
									{/each}
								{:else}
									<a
										href="tel:119"
										class="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-surface px-3 py-1.5 text-xs font-semibold text-teal transition-colors hover:bg-canvas"
									>
										<Phone class="size-3" aria-hidden="true" />
										<span>Healing119 · 119 ext. 8</span>
									</a>
									<a
										href="tel:112"
										class="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-surface px-3 py-1.5 text-xs font-semibold text-teal transition-colors hover:bg-canvas"
									>
										<Phone class="size-3" aria-hidden="true" />
										<span>Darurat · 112</span>
									</a>
								{/if}
							</div>

							<div
								class="flex flex-wrap items-center justify-between gap-2 border-t border-teal/25 pt-2 text-[11px] text-ink-2"
							>
								<span>Tidak dikirim ke AI · tidak disimpan ke riwayat</span>
								<a
									href={resolve('/bantuan')}
									class="font-semibold text-teal underline underline-offset-4"
								>
									Bantuan lengkap
								</a>
							</div>
						</div>
						<span class="font-metric mt-1 px-1 text-[10px] text-ink-3">{msg.time}</span>
					</div>
				</div>
			{:else}
				<div class="anim-fade-up flex items-end gap-2.5">
					<span class="coach-mini-orb mb-5 shrink-0" aria-hidden="true"></span>
					<div class="flex max-w-[88%] flex-col">
						<div
							class="flex flex-col gap-2.5 rounded-2xl rounded-bl-md border border-border/80 bg-surface px-4 py-3 text-[14.5px] leading-relaxed text-ink shadow-soft"
						>
							{#if msg.scope === 'off_topic'}
								<span
									class="inline-flex items-center gap-1 self-start rounded-full border border-amber/35 bg-amber-tint/70 px-2 py-0.5 text-[10px] font-medium text-amber-ink"
								>
									Di luar cakupan
								</span>
							{:else if msg.scope === 'app_info'}
								<span
									class="inline-flex items-center gap-1 self-start rounded-full border border-ocean/30 bg-ocean/10 px-2 py-0.5 text-[10px] font-medium text-ocean"
								>
									Info Mindscape
								</span>
							{/if}

							<p class="whitespace-pre-line">{msg.text}</p>

							<!-- Bubble Saran Berwarna (maks 3, klik untuk lanjutkan) -->
							{#if msg.saran && msg.saran.length > 0}
								<div class="flex flex-wrap gap-1.5 pt-0.5" aria-label="Saran singkat dari Coach">
									{#each msg.saran as item, idx (`${msg.id}-saran-${idx}`)}
										<button
											type="button"
											disabled={replying || disabled}
											onclick={() => useSuggestionAsPrompt(item)}
											class="press rounded-2xl border px-3 py-1.5 text-left text-xs leading-snug font-medium transition-colors disabled:opacity-50 {SARAN_BUBBLE_TONES[
												idx % SARAN_BUBBLE_TONES.length
											]}"
										>
											{item}
										</button>
									{/each}
								</div>
							{/if}
						</div>

						<span class="font-metric mt-1 flex items-center gap-1.5 px-1 text-[10px] text-ink-3">
							<span>{msg.time}</span>
							{#if msg.fallbackUsed}
								<span>· lokal</span>
							{/if}
						</span>
					</div>
				</div>
			{/if}
		{/each}

		<!-- Indikator Mengetik Khas Chatbot -->
		{#if replying}
			<div
				class="anim-fade-up flex items-end gap-2.5"
				role="status"
				aria-label="Coach sedang mengetik"
			>
				<span class="coach-mini-orb is-thinking mb-1 shrink-0" aria-hidden="true"></span>
				<div
					class="inline-flex items-center gap-2.5 rounded-2xl rounded-bl-md border border-border/80 bg-surface px-4 py-3 shadow-soft"
				>
					<span class="coach-typing-dots" aria-hidden="true">
						<span></span>
						<span></span>
						<span></span>
					</span>
					{#if slowReply}
						<span class="text-[11px] text-ink-3">Sebentar lagi…</span>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<!-- Sleek Floating-Style Pill Composer -->
	<div class="flex flex-col gap-2.5 border-t border-border/80 bg-surface px-4 py-3.5 sm:px-5">
		{#if chatError}
			<div
				role="alert"
				class="flex items-center justify-between gap-2 rounded-2xl border border-amber/40 bg-amber-tint/80 px-3.5 py-2 text-xs text-amber-ink"
			>
				<div class="flex items-center gap-2">
					<CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
					<p>{chatError}</p>
				</div>
				{#if serverRateLimited}
					<button
						type="button"
						onclick={() => {
							serverRateLimited = false;
							chatError = null;
						}}
						class="shrink-0 font-semibold underline"
					>
						Coba lagi
					</button>
				{/if}
			</div>
		{/if}

		{#if disabled}
			<p
				class="rounded-2xl border border-border bg-canvas px-4 py-3 text-center text-xs text-ink-2"
			>
				{disabledNotice ?? 'Aktifkan izin Coach AI untuk mulai mengobrol.'}
			</p>
		{:else if isLimitReached}
			<div
				class="flex items-center justify-between gap-2 rounded-2xl border border-amber/40 bg-amber-tint/80 px-4 py-2.5 text-xs text-amber-ink"
			>
				<span class="flex items-center gap-2">
					<Clock class="size-3.5 shrink-0" aria-hidden="true" />
					Batas 12 pesan/menit tercapai. Istirahat sejenak ya.
				</span>
				{#if serverRateLimited}
					<button
						type="button"
						onclick={() => {
							serverRateLimited = false;
							chatError = null;
						}}
						class="shrink-0 font-semibold underline"
					>
						Coba lagi
					</button>
				{/if}
			</div>
		{:else}
			<!-- Prompt cepat super ringkas — otomatis tersembunyi setelah chat dimulai -->
			{#if messages.length === 0}
				<div
					transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
					class="flex flex-wrap items-center gap-1.5"
					aria-label="Mulai cepat"
				>
					{#each QUICK_PROMPTS as chip (chip.label)}
						<button
							type="button"
							disabled={replying}
							onclick={() => void sendText(chip.prompt)}
							class="press rounded-full border border-border bg-canvas px-3 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-ocean/45 hover:bg-subtle hover:text-heading disabled:opacity-50"
						>
							{chip.label}
						</button>
					{/each}
				</div>
			{/if}

			<form onsubmit={handleSubmit} class="flex flex-col gap-1.5">
				<div
					class="flex items-center gap-2 rounded-full border border-border-strong bg-canvas p-1.5 pl-4 transition-all focus-within:border-ocean focus-within:bg-surface focus-within:ring-2 focus-within:ring-ocean/15"
				>
					<label for="coach-input" class="sr-only">Tulis pesan untuk Coach</label>
					<input
						bind:this={inputEl}
						id="coach-input"
						type="text"
						bind:value={draft}
						maxlength={MAX_CHARS}
						placeholder="Ceritakan yang kamu rasakan hari ini…"
						class="min-w-0 flex-1 bg-transparent py-1.5 text-[14.5px] text-ink outline-none placeholder:text-ink-3"
					/>
					<button
						type="submit"
						disabled={replying || !draft.trim()}
						aria-label="Kirim pesan"
						class="press inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ocean-action text-on-ocean-action transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
					>
						<ArrowUp class="size-4 stroke-[2.4]" aria-hidden="true" />
					</button>
				</div>

				<div class="flex items-center justify-between gap-2 px-2 text-[10.5px] text-ink-3">
					<span>
						Bukan diagnosis medis ·
						<a href={resolve('/bantuan')} class="font-medium text-teal hover:underline">
							{SAFETY_HOTLINE.shortName}
							{SAFETY_HOTLINE.numberDisplay}
						</a>
					</span>
					{#if draft.length > 0}
						<span
							class="font-metric shrink-0 {remainingChars < 80 ? 'text-amber-ink' : 'text-ink-3'}"
						>
							{draft.length}/{MAX_CHARS}
						</span>
					{/if}
				</div>
			</form>
		{/if}
	</div>
</Card>

<style>
	/* Atmospheric subtle canvas for chat stream */
	.coach-stream {
		background:
			radial-gradient(circle at 12% 8%, var(--ambient-teal), transparent 46%),
			radial-gradient(circle at 88% 92%, var(--ambient-ocean), transparent 44%),
			color-mix(in srgb, var(--canvas) 62%, var(--surface));
	}

	/* Signature UI Hook: Living Mindscape Coach Orb */
	.coach-orb-halo {
		position: absolute;
		inset: -3px;
		border-radius: 9999px;
		background: radial-gradient(
			circle,
			color-mix(in srgb, var(--teal) 36%, transparent),
			transparent 72%
		);
		animation: coach-breathe 4.2s ease-in-out infinite;
	}

	.coach-orb-halo.is-thinking {
		background: radial-gradient(
			circle,
			color-mix(in srgb, var(--ocean) 48%, transparent),
			transparent 72%
		);
		animation: coach-breathe 1.3s ease-in-out infinite;
	}

	.coach-orb-core {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
		border-radius: 9999px;
		background: linear-gradient(135deg, var(--ocean) 0%, var(--teal) 100%);
		box-shadow:
			0 6px 14px -4px color-mix(in srgb, var(--ocean) 45%, transparent),
			inset 0 1px 1px rgba(255, 255, 255, 0.35);
	}

	.coach-mini-orb {
		width: 24px;
		height: 24px;
		border-radius: 9999px;
		background: linear-gradient(135deg, var(--ocean) 0%, var(--teal) 100%);
		box-shadow:
			0 4px 10px -4px color-mix(in srgb, var(--ocean) 45%, transparent),
			inset 0 1px 1px rgba(255, 255, 255, 0.35);
	}

	.coach-mini-orb.is-calm {
		background: linear-gradient(135deg, var(--teal) 0%, #14b8a6 100%);
	}

	.coach-mini-orb.is-thinking {
		animation: coach-breathe 1.3s ease-in-out infinite;
	}

	/* Bouncing 3-dot chatbot typing indicator */
	.coach-typing-dots {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.coach-typing-dots span {
		width: 6px;
		height: 6px;
		border-radius: 9999px;
		background: var(--ocean);
		opacity: 0.45;
		animation: coach-dot-bounce 1.2s ease-in-out infinite;
	}

	.coach-typing-dots span:nth-child(2) {
		background: var(--teal);
		animation-delay: 0.16s;
	}

	.coach-typing-dots span:nth-child(3) {
		animation-delay: 0.32s;
	}

	@keyframes coach-breathe {
		0%,
		100% {
			transform: scale(0.95);
			opacity: 0.65;
		}
		50% {
			transform: scale(1.12);
			opacity: 1;
		}
	}

	@keyframes coach-dot-bounce {
		0%,
		80%,
		100% {
			transform: translateY(0);
			opacity: 0.4;
		}
		40% {
			transform: translateY(-4px);
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.coach-orb-halo,
		.coach-mini-orb.is-thinking,
		.coach-typing-dots span {
			animation: none;
		}
	}
</style>
