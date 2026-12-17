<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, CheckCircle2, ShieldCheck } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import ConsentList from '#lib/components/domain/ConsentList.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal } from '#lib/utils/reveal.js';
	import { safeNextPath } from '#lib/utils/navigation.js';
	import type { ConsentState } from '#lib/types/domain.js';

	const ALL_OFF: ConsentState = {
		typing: false,
		tabSwitch: false,
		idle: false,
		scroll: false,
		checkin: false,
		coachLlm: false,
		focusNotes: false
	};

	const totalConsents = Object.keys(ALL_OFF).length;

	// Privacy-by-default: semua toggle mati di awal pada Onboarding.
	let draft = $state<ConsentState>({ ...ALL_OFF });

	const enabledCount = $derived(Object.values(draft).filter(Boolean).length);
	const allEnabled = $derived(enabledCount === totalConsents);
	const nextPath = $derived(safeNextPath(page.url.searchParams.get('next')));

	onMount(() => {
		void (async () => {
			try {
				await auth.hydrate();
				if (auth.isAuthenticated) {
					const synced = await consent.syncFromApi();
					if (synced) draft = { ...synced };
				}
			} finally {
				sessionReady = true;
			}
		})();
	});

	function handleChange(key: keyof ConsentState, next: boolean) {
		draft = { ...draft, [key]: next };
	}

	function toggleAll() {
		const next = !allEnabled;
		draft = {
			typing: next,
			tabSwitch: next,
			idle: next,
			scroll: next,
			checkin: next,
			coachLlm: next,
			focusNotes: next
		};
	}

	let sessionReady = $state(false);
	let savingAction = $state<'save' | 'skip' | null>(null);
	const isSaving = $derived(savingAction !== null);

	async function persistConsents(next: ConsentState): Promise<boolean> {
		if (auth.isAuthenticated) {
			return consent.saveAllToApi(next);
		}
		consent.setAll(next);
		return true;
	}

	async function saveAndContinue() {
		if (isSaving) return;
		if (auth.isResolving) await auth.hydrate();
		savingAction = 'save';
		const snapshot: ConsentState = { ...draft };
		const synced = await persistConsents(snapshot);
		savingAction = null;
		if (!synced) {
			toast.push(
				'Pilihan disimpan sementara di perangkat ini. Kamu bisa menyinkronkannya kembali di Pusat Privasi.',
				'amber'
			);
		} else {
			toast.push(
				enabledCount > 0
					? `${enabledCount} dari ${totalConsents} izin sinyal diaktifkan.`
					: 'Semua izin dimatikan. Kamu bisa mengubahnya kapan saja.',
				'teal'
			);
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(nextPath);
	}

	async function skipAll() {
		if (isSaving) return;
		if (auth.isResolving) await auth.hydrate();
		savingAction = 'skip';
		const synced = await persistConsents({ ...ALL_OFF });
		savingAction = null;
		toast.push(
			synced
				? 'Semua izin dimatikan untuk saat ini.'
				: 'Semua izin dimatikan di perangkat ini. Kamu bisa menyesuaikannya lagi di Pusat Privasi.',
			synced ? 'neutral' : 'amber'
		);
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(nextPath);
	}
</script>

<svelte:head>
	<title>Izin Privasi · Mindscape</title>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	<!-- Minimal Top Bar -->
	<header class="w-full border-b border-border bg-surface">
		<div class="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
			<BrandMark href="/" />
			<a
				href={resolve('/bantuan')}
				class="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-teal hover:bg-teal-subtle"
			>
				Saya butuh bantuan
			</a>
		</div>
	</header>

	<!-- Centered Editorial Card (Stitch 1:1) -->
	<main class="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
		<div use:reveal class="w-full max-w-[660px]">
			<Card
				as="article"
				aria-label="Pengaturan izin privasi awal"
				padding="none"
				class="relative w-full overflow-hidden rounded-[20px] p-6 sm:p-10"
			>
				<!-- 3px Top Ocean-Teal Accent Bar -->
				<div
					class="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0B3547] via-ocean to-teal"
					aria-hidden="true"
				></div>

				<div class="flex flex-col gap-6">
					<!-- Heading & Intro -->
					<header class="space-y-2">
						<h1
							class="font-display text-display-mobile font-medium text-heading sm:text-headline-lg"
						>
							Kamu memegang penuh <AccentText>kendali</AccentText> atas datamu.
						</h1>
						<p class="text-[15px] leading-relaxed text-ink-2">
							Pilih sinyal perilaku ringan yang boleh dihitung saat kamu berada di Focus Room. Semua
							izin dimulai dalam keadaan <strong class="font-semibold text-heading">mati</strong> dan
							bisa diubah atau dihapus kapan saja.
						</p>
					</header>

					<!-- Clean 2-Pill Assurance Bar -->
					<div
						class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-subtle px-4 py-3 text-[13px] font-medium text-teal"
					>
						<span class="inline-flex items-center gap-1.5">
							<CheckCircle2 class="size-4 shrink-0 text-teal" aria-hidden="true" />
							<span>Hanya hitung statistik waktu</span>
						</span>
						<span class="hidden text-border-strong sm:inline" aria-hidden="true">·</span>
						<span class="inline-flex items-center gap-1.5">
							<ShieldCheck class="size-4 shrink-0 text-teal" aria-hidden="true" />
							<span>Isi ketikan &amp; URL tidak pernah disimpan</span>
						</span>
					</div>

					<!-- Toggle List Header + 6 Granular Consent Rows -->
					<div class="space-y-3">
						<div class="flex flex-wrap items-center justify-between gap-3">
							<h2 class="text-base font-semibold text-heading">Pilih sinyal yang diizinkan</h2>
							<button
								type="button"
								disabled={isSaving}
								onclick={toggleAll}
								class="press inline-flex min-h-9 items-center justify-center rounded-full border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-semibold text-heading transition-colors duration-[var(--dur-state)] hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
							>
								{allEnabled ? 'Nonaktifkan semua' : 'Aktifkan semua'}
							</button>
						</div>

						<div class="border-y border-border py-2">
							<ConsentList
								value={draft}
								onChange={handleChange}
								showDetails
								disabled={!sessionReady}
							/>
						</div>
					</div>

					<!-- Subtle Note Box -->
					<div class="rounded-xl border border-border bg-canvas px-4 py-3 text-xs text-ink-3">
						Kamu bisa mengubah atau mencabut izin ini kapan saja di Pusat Privasi. Mindscape bukan
						alat diagnosis medis.
					</div>

					<!-- Action Footer -->
					<footer
						class="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
					>
						<Button
							variant="ghost"
							shape="pill"
							loading={savingAction === 'skip'}
							disabled={!sessionReady || (isSaving && savingAction !== 'skip')}
							onclick={skipAll}
						>
							Lewati dulu (semua sinyal mati)
						</Button>
						<Button
							variant="deep"
							shape="pill"
							size="lg"
							icon={ArrowRight}
							loading={savingAction === 'save'}
							disabled={!sessionReady || (isSaving && savingAction !== 'save')}
							onclick={saveAndContinue}
						>
							Simpan pilihan ({enabledCount}/{totalConsents} aktif)
						</Button>
					</footer>
				</div>
			</Card>
		</div>
	</main>
</div>
