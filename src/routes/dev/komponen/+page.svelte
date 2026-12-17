<script lang="ts">
	import {
		ArrowRight,
		BookOpen,
		Download,
		HeartHandshake,
		Inbox,
		Moon,
		Sun,
		Monitor,
		Trash2,
		Settings,
		ShieldCheck,
		TriangleAlert
	} from '@lucide/svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Pill from '#lib/components/ui/Pill.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import Stepper from '#lib/components/ui/Stepper.svelte';
	import SegmentedControl from '#lib/components/ui/SegmentedControl.svelte';
	import MoodSelector from '#lib/components/ui/MoodSelector.svelte';
	import TagChip from '#lib/components/ui/TagChip.svelte';
	import TextField from '#lib/components/ui/TextField.svelte';
	import Tabs from '#lib/components/ui/Tabs.svelte';
	import Disclosure from '#lib/components/ui/Disclosure.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { theme, type ThemeChoice } from '#lib/stores/theme.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { formatSigma } from '#lib/utils/format.js';

	// Nilai contoh khusus halaman QA (bukan data aplikasi).
	const sample = { stress: 72, sigma: 1.8, screenTime: '8,2 jam', golden: '09:00–11:30' };

	let themeChoice = $derived<ThemeChoice>(theme.choice);
	let loading = $state(false);
	let consentTyping = $state(false);
	let consentTab = $state(true);
	let sleep = $state(5.5);
	let stress = $state(3);
	let mood = $state<number>();
	let range = $state<'7' | '14' | '30'>('14');
	let tab = $state<'dna' | 'prediksi'>('dna');
	let tagA = $state(true);
	let tagB = $state(false);
	let email = $state('');
	let password = $state('');
	let modalOpen = $state(false);
	let disclosureOpen = $state(false);

	const emailError = $derived(
		email && !email.includes('@') ? 'Format email belum benar, contoh: rani@mail.com' : undefined
	);

	function fakeLoad() {
		loading = true;
		setTimeout(() => (loading = false), 1200);
	}

	const swatches = [
		['canvas', 'bg-canvas'],
		['surface', 'bg-surface'],
		['subtle', 'bg-subtle'],
		['ocean', 'bg-ocean'],
		['ocean-action', 'bg-ocean-action'],
		['teal', 'bg-teal'],
		['amber', 'bg-amber'],
		['amber-tint', 'bg-amber-tint']
	] as const;
</script>

<svelte:head>
	<title>Komponen · Mindscape QA</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet heading(no: string, title: string, desc: string)}
	<div class="mb-5">
		<p class="font-metric text-xs text-ink-3">{no}</p>
		<h2 class="mt-1 font-display text-headline-lg font-medium">{title}</h2>
		<p class="mt-1 text-ink-2">{desc}</p>
	</div>
{/snippet}

<div class="mx-auto max-w-[1280px] px-4 py-10 sm:px-10">
	<header
		class="mb-12 flex flex-col gap-6 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between"
	>
		<div>
			<p class="text-sm font-semibold text-ocean">QA internal</p>
			<h1 class="mt-1 font-display text-display-mobile font-semibold sm:text-display">
				Komponen Mindscape
			</h1>
			<p class="mt-2 max-w-xl text-ink-2">
				Semua komponen UI beserta state-nya. Uji dengan keyboard (Tab, panah, Esc) di light dan
				dark.
			</p>
		</div>
		<SegmentedControl
			label="Tema"
			bind:value={themeChoice}
			onValueChange={(v) => theme.set(v as ThemeChoice)}
			options={[
				{ value: 'light', label: 'Terang', icon: Sun },
				{ value: 'dark', label: 'Gelap', icon: Moon },
				{ value: 'system', label: 'Sistem', icon: Monitor }
			]}
		/>
	</header>

	<div class="flex flex-col gap-16">
		<section>
			{@render heading(
				'00',
				'Token dan tipografi',
				'Warna dari tokens.css, angka selalu JetBrains Mono.'
			)}
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
				{#each swatches as [name, cls] (name)}
					<div>
						<div class="h-14 rounded-[var(--radius-control)] border border-border {cls}"></div>
						<p class="mt-1.5 text-xs text-ink-2">{name}</p>
					</div>
				{/each}
			</div>
			<Card class="mt-6 space-y-3">
				<p class="font-display text-display-mobile font-semibold sm:text-display">
					Selamat pagi, Rani.
				</p>
				<p class="font-display text-headline-lg font-medium">
					Ritme fokus dan istirahat minggu ini
				</p>
				<p class="font-display text-headline-md font-medium">
					“Jeda 10 menit sebelum lanjut bisa membantu.”
				</p>
				<p class="text-base text-ink-2">
					Mindscape membandingkan polamu dengan baseline pribadimu, bukan dengan orang lain.
				</p>
				<div class="flex flex-wrap gap-2">
					<Pill metric>{sample.stress}/100</Pill>
					<Pill metric tone="amber">{formatSigma(sample.sigma)}</Pill>
					<Pill metric tone="ocean">{sample.screenTime}</Pill>
					<Pill metric tone="teal">{sample.golden}</Pill>
				</div>
			</Card>
		</section>

		<section>
			{@render heading('01', 'Tombol', 'Radius 8px, target 44px. Destruktif tanpa merah.')}
			<div class="flex flex-wrap items-center gap-3">
				<Button icon={ArrowRight}>Mulai refleksi</Button>
				<Button variant="secondary">Lihat riwayat</Button>
				<Button variant="ghost">Lewati dulu</Button>
				<Button variant="support" icon={HeartHandshake}>Saya butuh bantuan</Button>
				<Button variant="destructive" icon={Trash2}>Hapus semua data</Button>
			</div>
			<div class="mt-4 flex flex-wrap items-center gap-3">
				<Button {loading} onclick={fakeLoad}>
					{loading ? 'Menyimpan…' : 'Simpan (uji loading)'}
				</Button>
				<Button disabled>Nonaktif</Button>
				<Button variant="secondary" disabled>Nonaktif</Button>
				<Button size="lg" href="#tombol">Tautan berbentuk tombol</Button>
				<IconButton label="Pengaturan" icon={Settings} />
				<IconButton label="Unduh laporan" icon={Download} variant="secondary" />
				<IconButton label="Nonaktif" icon={Settings} disabled />
			</div>
		</section>

		<section>
			{@render heading('02', 'Kartu dan pill', 'Datar, hairline 1px, tanpa bayangan.')}
			<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
				<Card>
					<p class="font-semibold">Default</p>
					<p class="mt-1 text-sm text-ink-2">Surface + border.</p>
				</Card>
				<Card tone="subtle">
					<p class="font-semibold">Subtle</p>
					<p class="mt-1 text-sm text-ink-2">Inset.</p>
				</Card>
				<Card tone="support">
					<p class="font-semibold text-teal">Support</p>
					<p class="mt-1 text-sm text-ink-2">Bantuan dan pulih.</p>
				</Card>
				<Card tone="caution">
					<p class="font-semibold text-amber-ink">Caution</p>
					<p class="mt-1 text-sm text-ink-2">Penyimpangan lembut.</p>
				</Card>
			</div>
			<div class="mt-4 flex flex-wrap gap-2">
				<Pill>Netral</Pill>
				<Pill tone="ocean" icon={BookOpen}>Ocean</Pill>
				<Pill tone="teal" icon={ShieldCheck}>Isi ketikan tidak direkam</Pill>
				<Pill tone="amber" icon={TriangleAlert}>Di atas baseline</Pill>
			</div>
		</section>

		<section>
			{@render heading(
				'03',
				'Input',
				'Toggle role=switch, grup pilihan radiogroup, stepper spinbutton.'
			)}
			<div class="grid gap-6 lg:grid-cols-2">
				<Card class="space-y-4">
					<Toggle
						bind:checked={consentTyping}
						label="Waktu di Mindscape dan jeda"
						description="Hanya durasi aplikasi dan jeda, bukan isi ketikan."
					/>
					<Toggle
						bind:checked={consentTab}
						label="Pindah tab"
						description="Hanya jumlah, tanpa nama situs."
					/>
					<Toggle label="Idle (nonaktif)" description="Contoh state disabled." disabled />
				</Card>
				<Card class="space-y-6">
					<div class="flex flex-wrap gap-6">
						<Stepper bind:value={sleep} label="Jam tidur" min={0} max={14} step={0.5} unit="jam" />
						<Stepper bind:value={stress} label="Stres (1–5)" min={1} max={5} />
						<Stepper value={30} label="Contoh error" error="Nilai di luar rentang." />
					</div>
					<SegmentedControl
						label="Rentang"
						bind:value={range}
						options={[
							{ value: '7', label: '7 hari' },
							{ value: '14', label: '14 hari' },
							{ value: '30', label: '30 hari' }
						]}
					/>
				</Card>
				<Card class="lg:col-span-2">
					<MoodSelector bind:value={mood} />
					<p class="mt-2 text-sm text-ink-2">
						Dipilih: <span class="font-metric">{mood ?? '–'}</span>
					</p>
					<div class="mt-5 flex flex-wrap gap-2">
						<TagChip bind:selected={tagA}>Tugas kuliah</TagChip>
						<TagChip bind:selected={tagB}>Kurang tidur</TagChip>
						<TagChip>Olahraga</TagChip>
						<TagChip disabled>Nonaktif</TagChip>
					</div>
				</Card>
				<Card class="space-y-4">
					<TextField
						label="Email"
						type="email"
						bind:value={email}
						placeholder="rani@mail.com"
						error={emailError}
						autocomplete="email"
					/>
					<TextField
						label="Kata sandi"
						type="password"
						bind:value={password}
						hint="Minimal 8 karakter."
						autocomplete="new-password"
					/>
					<TextField label="Nonaktif" disabled value="Tidak bisa diubah" />
				</Card>
			</div>
		</section>

		<section>
			{@render heading('04', 'Navigasi isi', 'Tabs dengan panah keyboard; disclosure 220ms.')}
			<div class="grid gap-6 lg:grid-cols-2">
				<Card>
					<Tabs
						label="Analitik"
						bind:value={tab}
						items={[
							{ value: 'dna', label: 'Focus DNA' },
							{ value: 'prediksi', label: 'Prediksi 7 hari' }
						]}
					>
						{#snippet panel(v)}
							<p class="text-ink-2">
								Panel aktif: <strong class="text-ink">
									{v === 'dna' ? 'Focus DNA' : 'Prediksi 7 hari'}
								</strong>
							</p>
						{/snippet}
					</Tabs>
				</Card>
				<Card>
					<Disclosure title="Kenapa saya bilang ini?" bind:open={disclosureOpen}>
						<p class="text-sm text-ink-2">
							Skor stres <span class="font-metric text-ink">{sample.stress}</span> berada
							<span class="font-metric text-ink">{formatSigma(sample.sigma)}</span> di atas baseline pribadimu.
						</p>
					</Disclosure>
				</Card>
			</div>
		</section>

		<section>
			{@render heading(
				'05',
				'Umpan balik',
				'Modal dengan focus trap, toast aria-live, skeleton, empty state.'
			)}
			<div class="flex flex-wrap gap-3">
				<Button variant="destructive" icon={Trash2} onclick={() => (modalOpen = true)}>
					Buka modal hapus data
				</Button>
				<Button variant="secondary" onclick={() => toast.push('Check-in tersimpan.', 'teal')}>
					Toast sukses
				</Button>
				<Button
					variant="secondary"
					onclick={() => toast.push('Coach sedang sibuk, coba lagi sebentar.', 'amber')}
				>
					Toast waspada
				</Button>
				<Button variant="ghost" onclick={() => toast.push('Mode demo aktif.')}>Toast netral</Button>
			</div>
			<div class="mt-6 grid gap-6 lg:grid-cols-2">
				<Card><Skeleton lines={4} label="Memuat insight coach" /></Card>
				<Card padding="none">
					<EmptyState
						icon={Inbox}
						title="Belum ada tugas"
						body="Tambahkan satu tugas untuk memulai sesi fokus."
					>
						{#snippet action()}<Button variant="secondary">Tambah tugas</Button>{/snippet}
					</EmptyState>
				</Card>
			</div>
		</section>
	</div>
</div>

<Modal
	bind:open={modalOpen}
	requireExplicit
	title="Hapus semua data secara permanen?"
	description="Riwayat check-in, baseline personal, sesi Focus Room, langkah ringan, dan log coach akan dihapus dan tidak dapat dipulihkan."
>
	{#snippet footer()}
		<Button variant="secondary" onclick={() => (modalOpen = false)}>Batal</Button>
		<Button
			variant="destructive"
			icon={Trash2}
			onclick={() => {
				modalOpen = false;
				toast.push('Semua data dihapus.', 'teal');
			}}
		>
			Ya, hapus permanen
		</Button>
	{/snippet}
</Modal>
