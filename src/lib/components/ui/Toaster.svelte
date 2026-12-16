<script lang="ts">
	import { X, Info, CircleCheck, CircleAlert } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { flip } from 'svelte/animate';
	import { toast, type ToastTone } from '#lib/stores/toast.svelte.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	const tones: Record<ToastTone, string> = {
		neutral: 'border-border bg-surface text-ink',
		teal: 'border-teal/40 bg-teal-subtle text-ink',
		amber: 'border-amber/50 bg-amber-tint text-ink'
	};
	const icons = { neutral: Info, teal: CircleCheck, amber: CircleAlert };
	const iconColor = { neutral: 'text-ocean', teal: 'text-teal', amber: 'text-amber-ink' };
</script>

<!-- Region live selalu ada di DOM agar pengumuman terbaca -->
<div
	role="status"
	aria-live="polite"
	class="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end"
>
	{#each toast.items as t (t.id)}
		{@const Icon = icons[t.tone]}
		<div
			animate:flip={{ duration: motionSafe(DURATION.state) }}
			transition:fly={{ y: 8, duration: motionSafe(DURATION.drawer) }}
			class="pointer-events-auto flex w-full max-w-[360px] items-start gap-3 rounded-[var(--radius-card)] border p-3 pl-4 {tones[
				t.tone
			]}"
		>
			<Icon class="mt-0.5 size-5 shrink-0 {iconColor[t.tone]}" aria-hidden="true" />
			<p class="flex-1 pt-0.5 text-[13px] leading-relaxed">{t.message}</p>
			<button
				type="button"
				class="-m-1 inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-ink-2 hover:bg-subtle hover:text-ink"
				aria-label="Tutup notifikasi"
				onclick={() => toast.dismiss(t.id)}
			>
				<X class="size-4" aria-hidden="true" />
			</button>
		</div>
	{/each}
</div>
