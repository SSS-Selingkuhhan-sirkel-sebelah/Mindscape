<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import {
		Phone,
		Copy,
		Check,
		ArrowLeft,
		Wind,
		Pause,
		Play,
		ExternalLink,
		ShieldCheck,
		CheckCircle2
	} from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { HELP_RESOURCES } from '#lib/mock/features.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { reveal } from '#lib/utils/reveal.js';
	import type { SafetyChannel } from '#lib/api/coach.js';

	let copied = $state(false);

	const OFFICIAL_CONTACT_KEYS = new Set(['119', '119ext8', '1500567', '112']);

	function normalizeContactKey(value: string): string {
		return value.toLowerCase().replace(/[^a-z0-9]/g, '');
	}

	function resolveChannelHref(contact: string): { href: string; external: boolean } | null {
		const trimmed = contact.trim();
		if (!trimmed) return null;
		if (/^https?:\/\//i.test(trimmed)) {
			return { href: trimmed, external: true };
		}
		if (/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(trimmed)) {
			return { href: `https://${trimmed}`, external: true };
		}
		const phoneMatch = trimmed.match(/^(\+?\d[\d\s-]{1,})/);
		if (phoneMatch) {
			const digits = phoneMatch[1].replace(/[^\d+]/g, '');
			if (digits.length >= 3) {
				return { href: `tel:${digits}`, external: false };
			}
		}
		return null;
	}

	const supplementaryChannels = $derived.by<SafetyChannel[]>(() => {
		const list = safetyStore.status?.channels ?? [];
		return list.filter((ch) => {
			const key = normalizeContactKey(ch.contact || '');
			return !key || !OFFICIAL_CONTACT_KEYS.has(key);
		});
	});

	onMount(async () => {
		await auth.hydrate();
		if (!auth.isAuthenticated) return;
		const current = await safetyStore.refresh();
		const isManualTrigger = page.url.searchParams.get('trigger') === 'manual';
		if (isManualTrigger && !current?.active) {
			await safetyStore.triggerManualHelp();
		}
	});

	async function handleAcknowledge() {
		const ok = await safetyStore.acknowledge();
		if (ok) {
			toast.push(
				'Ruang bantuan ditutup. Langkah harianmu tersedia lagi kapan pun kamu siap.',
				'teal'
			);
			workspace.invalidate();
			await goto(resolve('/app'));
		} else {
			toast.push(
				'Belum berhasil memperbarui status di server. Coba lagi sebentar atau kembali ke Ringkasan.',
				'amber'
			);
		}
	}

	// Panduan napas opsional yang sangat tenang (tidak memaksa, tertutup secara default).
	let breathOpen = $state(false);
	let breathActive = $state(false);
	let breathPhaseIdx = $state(0);
	let breathTimer: ReturnType<typeof setTimeout> | undefined;

	const BREATH_PHASES = [
		{ label: 'Tarik napas perlahan…', sub: '4 hitungan', ms: 4000, scale: 'scale-100' },
		{ label: 'Tahan sebentar…', sub: '2 hitungan', ms: 2000, scale: 'scale-100' },
		{ label: 'Hembuskan pelan…', sub: '6 hitungan', ms: 6000, scale: 'scale-75' }
	] as const;

	const currentPhase = $derived(BREATH_PHASES[breathPhaseIdx]);

	function clearBreathTimer() {
		if (breathTimer) {
			clearTimeout(breathTimer);
			breathTimer = undefined;
		}
	}

	function scheduleNextPhase() {
		clearBreathTimer();
		if (!breathActive) return;
		breathTimer = setTimeout(() => {
			breathPhaseIdx = (breathPhaseIdx + 1) % BREATH_PHASES.length;
			scheduleNextPhase();
		}, BREATH_PHASES[breathPhaseIdx].ms);
	}

	function toggleBreathPanel() {
		breathOpen = !breathOpen;
		if (breathOpen) {
			breathPhaseIdx = 0;
			breathActive = true;
			scheduleNextPhase();
		} else {
			breathActive = false;
			clearBreathTimer();
		}
	}

	function toggleBreathPause() {
		breathActive = !breathActive;
		if (breathActive) {
			scheduleNextPhase();
		} else {
			clearBreathTimer();
		}
	}

	onDestroy(clearBreathTimer);

	async function copyNumber() {
		try {
			await navigator.clipboard.writeText(HELP_RESOURCES.hotline.copyValue);
			copied = true;
			toast.push(`Nomor ${HELP_RESOURCES.hotline.copyValue} disalin.`, 'teal');
			setTimeout(() => (copied = false), 2500);
		} catch {
			toast.push(`Catat nomor: ${HELP_RESOURCES.hotline.copyValue}`, 'neutral');
		}
	}
</script>

/* eslint-disable svelte/no-navigation-without-resolve */

<svelte:head>
	<title>Layanan Bantuan · Mindscape</title>
</svelte:head>

<!-- Layar tenang non-alarmis: tanpa merah, tanpa chat AI, tanpa saran otomatis -->
<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	<!-- Minimal Top Bar (No sidebar, zero distractions) -->
	<header class="w-full border-b border-border bg-canvas">
		<div class="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
			<BrandMark href="/" />
			<a
				href={resolve('/app')}
				class="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
			>
				<ArrowLeft class="size-4" aria-hidden="true" />
				<span>Kembali ke Ringkasan</span>
			</a>
		</div>
	</header>

	<!-- Centered Calm Support Card (Stitch 1:1) -->
	<main class="flex flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-12">
		<article
			aria-label="Layar Bantuan dan Dukungan"
			class="flex w-full max-w-[640px] flex-col gap-6 rounded-[20px] border border-teal/40 bg-surface p-6 shadow-soft sm:p-10"
			use:reveal
		>
			<!-- Calm Pill + Heading + Empathetic Copy -->
			<header class="flex flex-col gap-4">
				<div>
					<Eyebrow tone="teal">Dukungan &amp; bantuan</Eyebrow>
				</div>

				<h1
					class="font-display text-display-mobile font-semibold text-heading sm:text-[34px] sm:leading-[40px]"
				>
					Kamu tidak harus menghadapi ini <AccentText class="!text-teal">sendirian.</AccentText>
				</h1>

				<p class="text-[15px] leading-relaxed text-ink-2 sm:text-base">
					{safetyStore.status?.message ||
						'Terima kasih sudah memberi tahu. Mindscape bukan alat diagnosis medis dan tidak dapat menggantikan dukungan tenaga profesional, namun bantuan yang aman selalu tersedia untukmu.'}
				</p>
			</header>

			<!-- Kartu Status Lembut Saat Safety Aktif (Quest Dijeda + Acknowledge) -->
			{#if safetyStore.active}
				<section
					aria-label="Status ruang tenang aktif"
					class="flex flex-col gap-3.5 rounded-2xl border border-teal/40 bg-teal-subtle/75 p-5"
				>
					<div class="flex items-start gap-3">
						<ShieldCheck class="mt-0.5 size-5 shrink-0 text-teal" aria-hidden="true" />
						<div class="space-y-1">
							<h2 class="text-sm font-semibold text-heading">
								{safetyStore.status?.title ||
									'Langkah harian dijeda sementara untuk memberimu ruang tenang'}
							</h2>
							<p class="text-xs leading-relaxed text-ink-2">
								Selama ruang bantuan ini aktif, semua langkah ringan dan saran otomatis dihentikan
								sementara agar kamu bisa beristirahat tanpa tekanan. Tidak ada yang perlu dikejar
								sekarang.
							</p>
						</div>
					</div>

					<div class="flex flex-wrap items-center gap-2.5 pt-0.5">
						<Button
							variant="support"
							shape="pill"
							icon={CheckCircle2}
							loading={safetyStore.acknowledging}
							onclick={handleAcknowledge}
						>
							Saya sudah membaca · Kembali ke aplikasi
						</Button>
					</div>
				</section>
			{/if}

			<!-- Primary Calm Helpline Box (Healing119 Kemenkes RI: 119 ext. 8) -->
			<div class="flex flex-col gap-3">
				<section
					aria-label="Layanan Kesehatan Jiwa Kemenkes RI"
					class="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-teal/40 bg-teal-subtle p-6"
				>
					<!-- Subtle Calm Teal Wave Contours -->
					<svg
						viewBox="0 0 260 120"
						class="pointer-events-none absolute right-0 bottom-0 h-28 w-56 opacity-90"
						aria-hidden="true"
					>
						<path
							d="M 40,95 C 95,88 145,98 200,90 C 225,86 245,84 260,84"
							fill="none"
							stroke="var(--teal)"
							stroke-opacity="0.22"
							stroke-width="1.5"
							stroke-linecap="round"
						/>
						<path
							d="M 65,108 C 115,102 165,110 215,103 C 235,100 248,98 260,98"
							fill="none"
							stroke="var(--teal)"
							stroke-opacity="0.16"
							stroke-width="1.5"
							stroke-linecap="round"
						/>
						<path
							d="M 90,82 C 135,76 180,84 225,77 C 242,74 252,73 260,73"
							fill="none"
							stroke="var(--teal)"
							stroke-opacity="0.14"
							stroke-width="1.2"
							stroke-linecap="round"
						/>
					</svg>

					<div class="relative z-10 flex flex-wrap items-center justify-between gap-2">
						<span class="text-sm font-semibold text-teal">
							{HELP_RESOURCES.hotline.name}
						</span>
						<span
							class="font-metric rounded-full border border-teal/35 bg-surface/80 px-2.5 py-0.5 text-[11px] font-medium text-teal"
						>
							{HELP_RESOURCES.hotline.hours}
						</span>
					</div>

					<div
						class="font-metric relative z-10 text-[32px] leading-tight font-semibold text-heading sm:text-[38px]"
					>
						{HELP_RESOURCES.hotline.numberDisplay}
					</div>

					<p class="relative z-10 text-sm leading-relaxed text-ink-2">
						{HELP_RESOURCES.hotline.note}
					</p>

					<div class="relative z-10 flex flex-wrap items-center gap-2.5 pt-1">
						<Button
							href={HELP_RESOURCES.hotline.telHref}
							variant="deep"
							shape="pill"
							size="lg"
							icon={Phone}
						>
							Hubungi {HELP_RESOURCES.hotline.numberDisplay}
						</Button>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a
							href={HELP_RESOURCES.hotline.webHref}
							target="_blank"
							rel="noopener noreferrer"
							class="press inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-teal/45 bg-surface px-5 text-[15px] font-semibold text-teal shadow-soft transition-colors duration-[var(--dur-state)] hover:border-teal hover:bg-canvas"
						>
							<span>Chat {HELP_RESOURCES.hotline.webLabel}</span>
							<ExternalLink class="size-4 shrink-0" aria-hidden="true" />
						</a>
						<Button
							variant="outline"
							shape="pill"
							size="lg"
							icon={copied ? Check : Copy}
							onclick={copyNumber}
						>
							{copied ? 'Tersalin' : 'Salin'}
						</Button>
					</div>
				</section>

				<!-- Hotline Kesehatan Resmi Indonesia Lainnya -->
				<div
					class="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
					aria-label="Hotline kesehatan resmi Indonesia lainnya"
				>
					{#each HELP_RESOURCES.additionalHotlines as item (item.id)}
						<a
							href={item.telHref}
							class="press group flex flex-col justify-between gap-2 rounded-xl border border-border bg-canvas p-4 transition-colors duration-[var(--dur-state)] hover:border-teal/50 hover:bg-surface"
						>
							<div class="flex items-start justify-between gap-2">
								<span class="text-xs font-semibold text-heading">{item.name}</span>
								<span class="font-metric shrink-0 text-[11px] text-ink-3">{item.hours}</span>
							</div>
							<div class="flex items-center gap-2">
								<Phone class="size-4 shrink-0 text-teal" aria-hidden="true" />
								<span class="font-metric text-lg font-semibold text-heading group-hover:text-teal">
									{item.numberDisplay}
								</span>
							</div>
							<p class="text-xs leading-relaxed text-ink-2">{item.description}</p>
						</a>
					{/each}
				</div>

				<!-- Sumber Bantuan Tambahan dari Server Mindscape (jika tersedia) -->
				{#if supplementaryChannels.length > 0}
					<section
						aria-label="Sumber bantuan tambahan"
						class="flex flex-col gap-2.5 rounded-xl border border-border bg-canvas p-4"
					>
						<h2 class="text-xs font-semibold tracking-wide text-ink-3 uppercase">
							Sumber dukungan tambahan
						</h2>
						<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
							{#each supplementaryChannels as ch, idx (`${ch.name}-${ch.contact}-${idx}`)}
								{@const link = resolveChannelHref(ch.contact)}
								{#if link}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
									<a
										href={link.href}
										target={link.external ? '_blank' : undefined}
										rel={link.external ? 'noopener noreferrer' : undefined}
										class="press group flex flex-col justify-between gap-1.5 rounded-xl border border-border bg-surface p-3.5 transition-colors duration-[var(--dur-state)] hover:border-teal/50"
									>
										<div class="flex items-start justify-between gap-2">
											<span class="text-xs font-semibold text-heading">{ch.name}</span>
											{#if link.external}
												<ExternalLink class="size-3.5 shrink-0 text-teal" aria-hidden="true" />
											{:else}
												<Phone class="size-3.5 shrink-0 text-teal" aria-hidden="true" />
											{/if}
										</div>
										{#if ch.contact}
											<span
												class="font-metric text-sm font-semibold text-teal group-hover:underline"
											>
												{ch.contact}
											</span>
										{/if}
										{#if ch.note}
											<p class="text-xs leading-relaxed text-ink-2">{ch.note}</p>
										{/if}
									</a>
								{:else}
									<div
										class="flex flex-col justify-between gap-1.5 rounded-xl border border-border bg-surface p-3.5"
									>
										<span class="text-xs font-semibold text-heading">{ch.name}</span>
										{#if ch.contact}
											<span class="font-metric text-sm font-semibold text-teal">{ch.contact}</span>
										{/if}
										{#if ch.note}
											<p class="text-xs leading-relaxed text-ink-2">{ch.note}</p>
										{/if}
									</div>
								{/if}
							{/each}
						</div>
					</section>
				{/if}
			</div>

			<!-- Panduan Napas Opsional yang Sangat Tenang -->
			<section
				aria-label="Panduan napas singkat opsional"
				class="rounded-2xl border border-border bg-canvas"
			>
				<button
					type="button"
					aria-expanded={breathOpen}
					aria-controls="calm-breathing-guide"
					onclick={toggleBreathPanel}
					class="flex min-h-12 w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[var(--dur-state)] hover:bg-subtle/60"
				>
					<span class="flex items-center gap-2.5">
						<Wind class="size-4 shrink-0 text-teal" aria-hidden="true" />
						<span class="text-sm font-semibold text-heading">
							Ingin menarik napas perlahan sejenak?
						</span>
					</span>
					<span
						class="rounded-full border border-teal/40 bg-teal-subtle px-3 py-1 text-xs font-medium text-teal"
					>
						{breathOpen ? 'Tutup' : 'Opsional'}
					</span>
				</button>

				{#if breathOpen}
					<div
						id="calm-breathing-guide"
						transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
						class="flex flex-col items-center gap-4 border-t border-border px-5 py-6 text-center"
					>
						<div class="relative flex size-32 items-center justify-center">
							<span
								class="anim-ring absolute inset-0 rounded-full border border-teal/30 bg-teal-subtle/60"
								aria-hidden="true"
							></span>
							<span
								class="flex size-24 items-center justify-center rounded-full border border-teal/50 bg-teal/15 transition-transform duration-[4000ms] ease-in-out motion-reduce:transition-none {breathActive
									? currentPhase.scale
									: 'scale-90'}"
							>
								<span class="size-10 rounded-full bg-teal/30"></span>
							</span>
						</div>

						<div class="space-y-1" aria-live="polite">
							<p class="font-display text-lg font-medium text-heading">
								{breathActive ? currentPhase.label : 'Dijeda sejenak'}
							</p>
							<p class="font-metric text-xs text-ink-3">
								{breathActive ? currentPhase.sub : 'Ikuti ritme yang paling nyaman untukmu'}
							</p>
						</div>

						<Button
							variant="support"
							shape="pill"
							icon={breathActive ? Pause : Play}
							onclick={toggleBreathPause}
						>
							{breathActive ? 'Jeda sejenak' : 'Lanjutkan napas'}
						</Button>
					</div>
				{/if}
			</section>

			<!-- Secondary Support Box (Stitch parity) -->
			<section
				aria-label="Langkah kecil yang bisa dilakukan"
				class="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5"
			>
				<h2 class="text-base font-semibold text-heading">
					Langkah kecil yang bisa kamu lakukan sekarang
				</h2>
				<ul class="flex flex-col gap-2.5">
					{#each HELP_RESOURCES.steps as step (step.title)}
						<li class="flex items-start gap-2.5 text-sm leading-relaxed text-ink-2">
							<span class="mt-2 size-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true"></span>
							<span>
								<strong class="font-semibold text-heading">{step.title}.</strong>
								{step.body}
							</span>
						</li>
					{/each}
				</ul>
			</section>

			<!-- Calm Bottom Row (Stitch parity) -->
			<footer
				class="flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between"
			>
				<p class="max-w-xs text-xs leading-relaxed text-ink-3">
					{safetyStore.active
						? 'Selama layar bantuan ini aktif, semua langkah ringan dan saran otomatis dihentikan sementara.'
						: 'Ruang bantuan selalu bisa dibuka. Langkah harian tetap berjalan normal saat tidak ada mode bantuan aktif.'}
				</p>
				<Button href={resolve('/app')} variant="outline" shape="pill">Kembali ke Ringkasan</Button>
			</footer>
		</article>
	</main>
</div>
