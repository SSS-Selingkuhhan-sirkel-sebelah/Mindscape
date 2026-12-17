<script lang="ts">
	import { HeartHandshake } from '@lucide/svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import CheckinScenery from './CheckinScenery.svelte';

	type Props = { onupdate: () => void };
	let { onupdate }: Props = $props();
</script>

<!--
	Ripple (.anim-water-ripple) dan animasi masuk (.anim-fade-up) hanya aktif di dalam
	@media (prefers-reduced-motion: no-preference) pada app.css. Elemen ripple juga
	disembunyikan dengan motion-reduce:hidden supaya tidak tampil sebagai cincin statis.
-->
<section
	class="glass anim-fade-up relative rounded-[var(--radius-card)] border px-5 py-10 sm:px-8 sm:py-12"
>
	<CheckinScenery variant="thanks" />

	<div class="relative z-10 flex flex-col items-center text-center">
		<div class="relative flex size-20 items-center justify-center">
			<span
				aria-hidden="true"
				class="anim-water-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-teal/40 motion-reduce:hidden"
			></span>
			<span
				aria-hidden="true"
				class="anim-water-ripple-2 pointer-events-none absolute inset-0 rounded-full border-2 border-teal/30 motion-reduce:hidden"
			></span>
			<span
				class="relative flex size-20 items-center justify-center rounded-full border border-teal/40 bg-teal-subtle shadow-soft"
			>
				<HeartHandshake class="size-9 text-teal" aria-hidden="true" />
			</span>
		</div>

		<h2
			class="font-display mt-6 text-[24px] leading-[30px] font-semibold tracking-[-0.02em] text-balance text-heading sm:text-[28px] sm:leading-[34px]"
		>
			Terima kasih sudah <AccentText>check-in</AccentText> hari ini
		</h2>
		<p class="mt-3 max-w-md text-sm leading-6 text-pretty text-ink-2 sm:text-[15px]">
			Catatanmu sudah tersimpan. Meluangkan waktu sejenak untuk mengenali kondisimu adalah langkah
			kecil yang berarti.
		</p>

		<div aria-hidden="true" class="my-7 h-px w-full max-w-xs bg-border"></div>

		<p class="text-sm text-ink-2">Mau mengganti data check-in hari ini?</p>
		<Button variant="outline" shape="pill" class="mt-3" onclick={onupdate}>Klik di sini →</Button>
	</div>
</section>
