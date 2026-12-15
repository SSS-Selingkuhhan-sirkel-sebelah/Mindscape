<script lang="ts">
	import { Check, Trash2, RotateCcw, ShieldCheck } from '@lucide/svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import ConsentList from '#lib/components/domain/ConsentList.svelte';
	import { PRIVACY_MATRIX } from '#lib/mock/features.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { reveal } from '#lib/utils/reveal.js';
	import type { ConsentState } from '#lib/types/domain.js';

	let confirmOpen = $state(false);

	function handleConsentChange(key: keyof ConsentState, next: boolean) {
		consent.setKey(key, next);
		toast.push(next ? 'Izin sinyal diaktifkan.' : 'Izin sinyal dimatikan.', 'neutral');
	}

	function confirmDeleteAll() {
		baselineStatus.clearAllData();
		checkin.reset();
		productiveTime.reset();
		consent.disableAll();
		confirmOpen = false;
		toast.push('Seluruh data lokal berhasil dihapus.', 'teal');
	}

	function restoreDemoData() {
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
		<h1 class="font-display text-display-mobile font-semibold tracking-[-0.02em] text-heading sm:text-[38px] sm:leading-[44px]">
			Pusat Privasi &amp; <AccentText>Kontrol Data</AccentText>
		</h1>
		<p class="max-w-prose text-[15px] leading-relaxed text-ink-2 sm:text-base">
			Data kesehatan mental bersifat sensitif. Kamu menentukan sendiri sinyal apa yang boleh diproses dan bisa menghapus
			semuanya kapan saja.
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
		<div class="space-y-1">
			<h2 class="font-display text-headline-md font-medium text-heading">Izin Sinyal Perilaku</h2>
			<p class="text-sm text-ink-2">
				Perubahan langsung berlaku di Focus Room. Mematikan izin akan menghentikan pengumpulan sinyal terkait.
			</p>
		</div>

		<ConsentList value={consent.state} onChange={handleConsentChange} showDetails />

		<div class="flex items-start gap-2.5 rounded-xl border border-border bg-subtle px-4 py-3 text-xs leading-relaxed text-ink-2">
			<ShieldCheck class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
			<p>
				Mencabut izin otomatis menghentikan penerimaan data sinyal terkait di perangkat maupun server (mengacu prinsip
				pelindungan data spesifik UU No. 27 Tahun 2022).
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
			<h2 class="font-display text-headline-md font-medium text-danger-ink">Hapus Semua Data Permanen</h2>
			<p class="text-sm leading-relaxed text-ink-2">
				Menghapus permanen seluruh riwayat check-in, baseline personal, sesi Focus Room, langkah ringan, dan log coach
				dalam satu klik.
			</p>
		</div>

		<div class="flex shrink-0 flex-wrap items-center gap-2.5">
			{#if baselineStatus.dataCleared}
				<Button variant="secondary" shape="pill" icon={RotateCcw} onclick={restoreDemoData}>
					Pulihkan data demo
				</Button>
			{/if}
			<Button
				variant="destructive"
				shape="pill"
				icon={Trash2}
				disabled={baselineStatus.dataCleared}
				onclick={() => (confirmOpen = true)}
			>
				{baselineStatus.dataCleared ? 'Data sudah dihapus' : 'Hapus semua data'}
			</Button>
		</div>
		</Card>
	</div>
</div>

<Modal
	bind:open={confirmOpen}
	requireExplicit
	title="Hapus semua data secara permanen?"
	description="Seluruh riwayat check-in, baseline personal, sesi Focus Room, langkah ringan, dan log coach akan dihapus dan tidak dapat dipulihkan."
>
	{#snippet footer()}
		<Button variant="secondary" shape="pill" onclick={() => (confirmOpen = false)}>Batal</Button>
		<Button variant="destructive" shape="pill" icon={Trash2} onclick={confirmDeleteAll}>Ya, hapus permanen</Button>
	{/snippet}
</Modal>
