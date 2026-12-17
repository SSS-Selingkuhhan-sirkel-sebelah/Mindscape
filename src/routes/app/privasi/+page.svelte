<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Check, Trash2, RotateCcw, ShieldCheck, Info, RefreshCw } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import ConsentList from '#lib/components/domain/ConsentList.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import { isApiError } from '#lib/api/client.js';
	import { deleteMyData } from '#lib/api/mindscape.js';
	import { CONSENT_ITEMS, PRIVACY_MATRIX } from '#lib/mock/features.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal } from '#lib/utils/reveal.js';
	import { clearFocusLocal } from '#lib/utils/focusLocal.js';
	import type { ConsentState } from '#lib/types/domain.js';

	let confirmOpen = $state(false);
	let confirmText = $state('');
	let deleting = $state(false);
	let deleteError = $state('');
	let savingSignalKey = $state<keyof ConsentState | null>(null);
	let loadingConsents = $state(true);
	let consentSyncError = $state<string | null>(null);

	const isConfirmValid = $derived(confirmText.trim().toUpperCase() === 'HAPUS');

	const requestedSignalParam = $derived(page.url.searchParams.get('signal')?.trim() ?? '');
	const highlightedConsent = $derived(
		requestedSignalParam
			? (CONSENT_ITEMS.find(
					(item) => item.apiSignal === requestedSignalParam || item.key === requestedSignalParam
				) ?? null)
			: null
	);
	const highlightedIsEnabled = $derived(
		highlightedConsent ? consent.state[highlightedConsent.key] : false
	);

	async function loadConsents() {
		loadingConsents = true;
		consentSyncError = null;
		const synced = await consent.syncFromApi();
		if (auth.isAuthenticated && !synced) {
			consentSyncError = 'Gagal memuat izin dari server. Tampilan mungkin belum terbaru.';
		}
		loadingConsents = false;
	}

	onMount(async () => {
		await auth.hydrate();
		if (auth.isAuthenticated) {
			await loadConsents();
		} else {
			loadingConsents = false;
		}
	});

	function openDeleteModal() {
		confirmText = '';
		deleteError = '';
		confirmOpen = true;
	}

	function handleModalOpenChange(nextOpen: boolean) {
		if (!nextOpen && !deleting) {
			confirmText = '';
			deleteError = '';
		}
	}

	async function handleConsentChange(key: keyof ConsentState, next: boolean) {
		const meta = CONSENT_ITEMS.find((item) => item.key === key);
		const label = meta ? meta.label : 'Izin sinyal';

		if (auth.isAuthenticated) {
			savingSignalKey = key;
			const ok = await consent.saveKeyToApi(key, next);
			savingSignalKey = null;
			if (ok) {
				toast.push(
					next ? `${label} diaktifkan dan disimpan.` : `${label} dimatikan dan disimpan.`,
					next ? 'teal' : 'neutral'
				);
			} else {
				toast.push(
					'Gagal menyimpan perubahan izin ke server. Periksa koneksi atau status sesi masukmu, lalu coba lagi.',
					'amber'
				);
			}
			return;
		}

		consent.setKey(key, next);
		toast.push(next ? `${label} diaktifkan.` : `${label} dimatikan.`, next ? 'teal' : 'neutral');
	}

	async function confirmDeleteAll() {
		if (!isConfirmValid || deleting) return;
		deleteError = '';

		if (!auth.isAuthenticated) {
			clearFocusLocal(null);
			baselineStatus.clearAllData();
			checkin.reset();
			productiveTime.reset();
			consent.disableAll();
			safetyStore.setStatus(null);
			confirmOpen = false;
			confirmText = '';
			toast.push('Seluruh data lokal berhasil dihapus.', 'teal');
			return;
		}

		deleting = true;
		try {
			await deleteMyData(confirmText.trim());
			clearFocusLocal(auth.user?.id ?? null);
			auth.setUser(null);
			safetyStore.setStatus(null);
			baselineStatus.clearAllData();
			checkin.reset();
			consent.disableAll();
			productiveTime.reset();
			confirmOpen = false;
			confirmText = '';
			toast.push('Seluruh data akun dan lokal berhasil dihapus permanen.', 'teal');
			await goto(resolve('/'));
		} catch (err) {
			if (isApiError(err)) {
				if (err.status === 400 || err.code === 'VALIDATION_ERROR') {
					deleteError =
						err.message || 'Frasa konfirmasi belum sesuai. Ketik HAPUS untuk melanjutkan.';
				} else if (err.status === 401) {
					auth.setUser(null);
					deleteError =
						'Sesi masukmu telah berakhir. Silakan masuk kembali jika ingin menghapus data di server.';
				} else if (err.code === 'NETWORK_ERROR') {
					deleteError =
						'Tidak dapat terhubung ke server Mindscape. Periksa koneksi internetmu lalu coba lagi.';
				} else {
					deleteError = err.message || 'Gagal menghapus data di server. Coba beberapa saat lagi.';
				}
			} else {
				deleteError = 'Terjadi kendala saat menghapus data. Coba beberapa saat lagi.';
			}
			toast.push(deleteError, 'amber');
		} finally {
			deleting = false;
		}
	}

	function restoreDemoData() {
		if (auth.isPersonalAccount) return;
		baselineStatus.restoreDemo();
		consent.enableDemo();
		toast.push('Data demo 30 hari dipulihkan kembali.', 'teal');
	}
</script>

<svelte:head>
	<title>Pusat Privasi · Mindscape</title>
</svelte:head>

<div class="mx-auto max-w-[820px] space-y-7">
	<!-- 1. Editorial Header (Stitch parity) -->
	<header class="space-y-2.5">
		<Eyebrow tone="teal">Transparansi data · UU PDP No. 27/2022</Eyebrow>
		<h1
			class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[38px] sm:leading-[44px]"
		>
			Pusat Privasi &amp; <AccentText>Kontrol Data</AccentText>
		</h1>
		<p class="max-w-prose text-[15px] leading-relaxed text-ink-2 sm:text-base">
			Data kesehatan mental bersifat sensitif. Kamu menentukan sendiri sinyal apa yang boleh
			diproses dan bisa menghapus semuanya kapan saja.
		</p>
	</header>

	<!-- 2. Transparency Comparison Card (Stitch 1:1 2-column divided surface) -->
	<div use:reveal>
		<Card
			as="section"
			aria-label="Perbandingan transparansi data"
			padding="none"
			class="grid grid-cols-1 divide-y divide-border rounded-2xl md:grid-cols-2 md:divide-x md:divide-y-0"
		>
			<!-- Left Column: Yang Kami Hitung (Agregat) -->
			<div class="flex flex-col gap-4 p-6">
				<h2 class="border-l-[3px] border-teal pl-3 text-base font-semibold text-heading">
					Yang Kami Hitung (Agregat)
				</h2>
				<ul class="flex flex-col gap-3">
					{#each PRIVACY_MATRIX.collected as item (item)}
						<li class="flex items-start gap-2.5 text-sm leading-relaxed text-ink-2">
							<Check class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
							<span>{item}</span>
						</li>
					{/each}
					<li class="flex items-start gap-2.5 text-sm leading-relaxed text-ink-2">
						<Check class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
						<span>Pilihan langkah ringan yang kamu tandai di Coach AI &amp; Prediksi</span>
					</li>
				</ul>
			</div>

			<!-- Right Column: Tidak Pernah Direkam -->
			<div class="flex flex-col gap-4 p-6">
				<h2 class="text-base font-semibold text-heading">Tidak Pernah Direkam</h2>
				<ul class="flex flex-col gap-3">
					{#each PRIVACY_MATRIX.notCollected as item (item)}
						<li class="flex items-start gap-2.5 text-sm leading-relaxed text-ink-2">
							<span class="font-metric mt-0.5 shrink-0 text-ink-3" aria-hidden="true">—</span>
							<span>{item}</span>
						</li>
					{/each}
				</ul>
			</div>
		</Card>
	</div>

	<!-- 3. Granular Consent Control Card ("Izin Sinyal Perilaku") -->
	<div use:reveal={{ delay: 0.06 }}>
		<Card as="section" aria-label="Izin Sinyal Perilaku" padding="lg" class="space-y-5 rounded-2xl">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="space-y-1">
					<h2 class="font-display text-headline-md font-medium text-heading">
						Izin Sinyal Perilaku
					</h2>
					<p class="text-sm text-ink-2">
						Perubahan langsung berlaku di Focus Room, Check-in, dan Coach AI. Mematikan izin akan
						menghentikan pengumpulan sinyal terkait.
					</p>
				</div>
				{#if consent.loading}
					<span
						class="rounded-full border border-border bg-subtle px-3 py-1 text-xs font-medium text-ink-3"
					>
						Menyinkronkan…
					</span>
				{/if}
			</div>

			{#if requestedSignalParam}
				<div
					role="status"
					class="flex flex-col gap-3 rounded-xl border px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between {highlightedIsEnabled
						? 'border-teal/40 bg-teal-subtle text-ink'
						: 'border-amber/40 bg-amber-tint text-ink'}"
				>
					<div class="flex items-start gap-2.5">
						<Info
							class="mt-0.5 size-4 shrink-0 {highlightedIsEnabled ? 'text-teal' : 'text-amber-ink'}"
							aria-hidden="true"
						/>
						<div class="space-y-0.5">
							{#if highlightedConsent}
								{#if highlightedIsEnabled}
									<p class="font-semibold text-heading">
										Izin {highlightedConsent.label} sudah aktif.
									</p>
									<p class="text-xs leading-relaxed text-ink-2">
										Izin {highlightedConsent.label} kini aktif. Kamu bisa kembali ke fitur sebelumnya.
									</p>
								{:else}
									<p class="font-semibold text-heading">
										Fitur sebelumnya memerlukan izin: {highlightedConsent.label}
									</p>
									<p class="text-xs leading-relaxed text-ink-2">
										Aktifkan {highlightedConsent.label} di bawah agar fitur tersebut dapat memproses datamu.
									</p>
								{/if}
							{:else}
								<p class="font-semibold text-heading">
									Izin sinyal diperlukan (<code class="font-metric text-xs">
										{requestedSignalParam}
									</code>)
								</p>
								<p class="text-xs leading-relaxed text-ink-2">
									Pilih dan aktifkan sinyal terkait pada daftar di bawah sesuai preferensimu.
								</p>
							{/if}
						</div>
					</div>

					{#if highlightedConsent && !highlightedIsEnabled}
						<Button
							variant="support"
							shape="pill"
							loading={savingSignalKey === highlightedConsent.key}
							onclick={() => handleConsentChange(highlightedConsent.key, true)}
						>
							Aktifkan sekarang
						</Button>
					{/if}
				</div>
			{/if}

			{#if loadingConsents}
				<div class="space-y-3" aria-busy="true">
					<Skeleton lines={3} label="Memuat izin akun" />
					<Skeleton lines={3} label="Memuat izin akun" />
				</div>
			{:else}
				{#if consentSyncError}
					<div
						class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber/40 bg-amber-tint/50 px-3.5 py-2.5 text-xs text-ink-2"
					>
						<p>{consentSyncError}</p>
						<Button
							variant="outline"
							shape="pill"
							size="md"
							icon={RefreshCw}
							onclick={() => void loadConsents()}
						>
							Coba lagi
						</Button>
					</div>
				{/if}
				<ConsentList
					value={consent.state}
					onChange={handleConsentChange}
					showDetails
					disabled={Boolean(savingSignalKey)}
				/>
			{/if}

			<div
				class="flex items-start gap-2.5 rounded-xl border border-border bg-subtle px-4 py-3 text-xs leading-relaxed text-ink-2"
			>
				<ShieldCheck class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
				<p>
					Mencabut izin otomatis menghentikan penerimaan data sinyal terkait di perangkat maupun
					server (mengacu prinsip pelindungan data spesifik UU No. 27 Tahun 2022).
				</p>
			</div>
		</Card>
	</div>

	<!-- 4. Data Deletion Card ("Hapus Semua Data Permanen") -->
	<div use:reveal={{ delay: 0.1 }}>
		<Card
			as="section"
			aria-label="Hapus Semua Data Permanen"
			padding="lg"
			class="flex flex-col gap-5 rounded-2xl border-danger-border bg-danger-tint/35 sm:flex-row sm:items-center sm:justify-between"
		>
			<div class="max-w-md space-y-1.5">
				<h2 class="font-display text-headline-md font-medium text-danger-ink">
					Hapus Semua Data Permanen
				</h2>
				<p class="text-sm leading-relaxed text-ink-2">
					Menghapus permanen seluruh riwayat check-in, baseline personal, sesi Focus Room, langkah
					ringan, dan log coach dalam satu klik.
				</p>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-2.5">
				{#if baselineStatus.dataCleared && !auth.isPersonalAccount}
					<Button variant="secondary" shape="pill" icon={RotateCcw} onclick={restoreDemoData}>
						Pulihkan data demo
					</Button>
				{/if}
				<Button
					variant="destructive"
					shape="pill"
					icon={Trash2}
					disabled={baselineStatus.dataCleared}
					onclick={openDeleteModal}
				>
					{baselineStatus.dataCleared ? 'Data sudah dihapus' : 'Hapus semua data'}
				</Button>
			</div>
		</Card>
	</div>
</div>

<Modal
	bind:open={confirmOpen}
	onOpenChange={handleModalOpenChange}
	requireExplicit
	title="Hapus semua data secara permanen?"
	description="Seluruh riwayat check-in, baseline personal, sesi Focus Room, langkah ringan, dan log coach akan dihapus permanen dan tidak dapat dipulihkan."
>
	<div class="space-y-3">
		<div class="space-y-1.5">
			<label for="delete-confirm-input" class="block text-sm font-medium text-heading">
				Ketik <span class="font-metric font-semibold text-danger-ink">HAPUS</span> untuk mengonfirmasi
			</label>
			<input
				id="delete-confirm-input"
				type="text"
				bind:value={confirmText}
				disabled={deleting}
				autocomplete="off"
				autocapitalize="characters"
				placeholder="HAPUS"
				class="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-heading placeholder:text-ink-3 focus:border-danger focus:outline-none disabled:opacity-50"
			/>
		</div>

		{#if deleteError}
			<p
				role="alert"
				class="rounded-[var(--radius-control)] border border-danger-border bg-danger-tint/60 px-3.5 py-2.5 text-xs leading-relaxed text-danger-ink"
			>
				{deleteError}
			</p>
		{/if}
	</div>

	{#snippet footer()}
		<Button
			variant="secondary"
			shape="pill"
			disabled={deleting}
			onclick={() => (confirmOpen = false)}
		>
			Batal
		</Button>
		<Button
			variant="destructive"
			shape="pill"
			icon={Trash2}
			loading={deleting}
			disabled={!isConfirmValid || deleting}
			onclick={confirmDeleteAll}
		>
			Ya, hapus permanen
		</Button>
	{/snippet}
</Modal>
