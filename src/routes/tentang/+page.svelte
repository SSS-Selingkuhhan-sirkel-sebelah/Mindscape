<script lang="ts">
	import { ArrowLeft, HeartHandshake, Lock, ShieldCheck } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import BrandMark from '#lib/components/domain/BrandMark.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import { NON_DIAGNOSIS_DISCLAIMER } from '#lib/config/safety.js';
	import { TEAM } from '#lib/config/site.js';
</script>

<svelte:head>
	<title>Tentang · Mindscape</title>
	<meta
		name="description"
		content="Mindscape dibuat oleh SSS (Selingkuhan Sirkel Sebalah) untuk membantu memahami ritme kerja tanpa mengintip isi hidupmu."
	/>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	<header class="w-full border-b border-border bg-canvas">
		<div class="mx-auto flex h-16 max-w-[1000px] items-center justify-between gap-4 px-4 sm:px-8">
			<BrandMark href={resolve('/')} />
			<a
				href={resolve('/')}
				class="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-heading"
			>
				<ArrowLeft class="size-4" aria-hidden="true" />
				<span>Kembali ke beranda</span>
			</a>
		</div>
	</header>

	<main
		class="mx-auto flex w-full max-w-[880px] flex-1 flex-col gap-10 px-4 py-10 sm:px-8 sm:py-14"
	>
		<header class="flex flex-col gap-4">
			<div>
				<Eyebrow tone="teal">Tentang Mindscape</Eyebrow>
			</div>
			<h1
				class="font-display text-display-mobile font-semibold text-heading sm:text-[34px] sm:leading-[40px]"
			>
				Ritme kerja yang lebih jujur, tanpa <AccentText>mengintip hidupmu.</AccentText>
			</h1>
			<p class="max-w-[680px] text-[15px] leading-relaxed text-ink-2 sm:text-base">
				Mindscape membantu kamu melihat perubahan ritme kerja sejak dini: kapan fokus mulai menipis,
				kapan jeda dibutuhkan, dan sinyal apa yang perlu diperhatikan. Semua tanpa merekam isi
				ketikan atau isi layar.
			</p>
		</header>

		<Card
			tone="support"
			padding="lg"
			as="section"
			aria-label="Tim di balik Mindscape"
			class="flex flex-col gap-3"
		>
			<div class="flex items-center gap-3">
				<span
					class="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-teal/35 bg-surface text-teal"
				>
					<HeartHandshake class="size-5" aria-hidden="true" />
				</span>
				<p class="text-xs font-semibold tracking-wider text-teal uppercase">
					Tim di balik Mindscape
				</p>
			</div>
			<h2 class="font-display text-headline-md font-medium text-heading">{TEAM.displayName}</h2>
			<p class="max-w-[680px] text-[15px] leading-relaxed text-ink-2">
				Kami membangun Mindscape sebagai ruang yang tenang untuk memahami diri, bukan alat
				penilaian. Fokus kami sederhana: membuat pola yang sulit terlihat jadi lebih mudah dipahami,
				dengan privasi sebagai fondasi.
			</p>
		</Card>

		<section aria-labelledby="prinsip-judul" class="flex flex-col gap-4">
			<h2 id="prinsip-judul" class="font-display text-headline-md font-medium text-heading">
				Prinsip yang kami pegang
			</h2>
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<Card padding="md" as="article" class="flex h-full flex-col gap-3">
					<Lock class="size-5 text-teal" aria-hidden="true" />
					<h3 class="text-base font-semibold text-heading">Privasi by design</h3>
					<p class="text-sm leading-relaxed text-ink-2">
						Data perilaku diolah lokal untuk memahami baseline pribadi, bukan untuk mengintip isi
						aktivitas.
					</p>
				</Card>
				<Card padding="md" as="article" class="flex h-full flex-col gap-3">
					<ShieldCheck class="size-5 text-ocean" aria-hidden="true" />
					<h3 class="text-base font-semibold text-heading">Bukan diagnosis</h3>
					<p class="text-sm leading-relaxed text-ink-2">
						Mindscape memberi sinyal dan konteks, bukan label medis. Keputusan tetap milikmu dan
						tenaga profesional.
					</p>
				</Card>
				<Card padding="md" as="article" class="flex h-full flex-col gap-3">
					<HeartHandshake class="size-5 text-amber-ink" aria-hidden="true" />
					<h3 class="text-base font-semibold text-heading">Alasan yang terbuka</h3>
					<p class="text-sm leading-relaxed text-ink-2">
						Setiap rekomendasi disertai angka pemicu dan tingkat keyakinan data, supaya kamu bisa
						menilainya sendiri.
					</p>
				</Card>
			</div>
		</section>
	</main>

	<footer class="border-t border-border">
		<div
			class="mx-auto flex max-w-[880px] flex-col gap-2 px-4 py-6 text-xs leading-5 text-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-8"
		>
			<p>{NON_DIAGNOSIS_DISCLAIMER}</p>
			<p>
				© <span class="font-metric">{new Date().getFullYear()}</span> Mindscape · {TEAM.displayName}
			</p>
		</div>
	</footer>
</div>
