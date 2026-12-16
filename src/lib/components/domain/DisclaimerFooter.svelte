<script lang="ts">
	import { ShieldCheck } from '@lucide/svelte';

	type Props = {
		class?: string;
	};

	let { class: className = '' }: Props = $props();
</script>

<footer
	class="mt-12 border-t border-border pt-6 pb-8 text-xs leading-5 text-ink-2 print:mt-6 print:pb-0 {className}"
>
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<p class="flex items-start gap-2">
			<ShieldCheck class="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
			<span>
				Mindscape bukan alat diagnosis medis atau pengganti tenaga profesional. Data perilaku diolah berdasarkan
				baseline pribadimu.
			</span>
		</p>
		<div class="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-0 print:hidden">
			<a
				href="/app/privasi"
				class="inline-flex min-h-11 items-center font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
			>
				Pusat Privasi
			</a>
			<a
				href="/bantuan"
				class="inline-flex min-h-11 items-center font-medium text-teal underline-offset-4 hover:underline"
			>
				Layanan Bantuan
			</a>
		</div>
	</div>
</footer>
