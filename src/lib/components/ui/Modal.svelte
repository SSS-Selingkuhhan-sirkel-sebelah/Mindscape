<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { X } from '@lucide/svelte';
	import { fade, fly } from 'svelte/transition';
	import type { Snippet } from 'svelte';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';

	type Props = {
		open?: boolean;
		title: string;
		description?: string;
		children?: Snippet;
		footer?: Snippet;
		/** Bila true, klik di luar tidak menutup (dipakai untuk konfirmasi destruktif). */
		requireExplicit?: boolean;
		onOpenChange?: (open: boolean) => void;
	};

	let { open = $bindable(false), title, description, children, footer, requireExplicit = false, onOpenChange }: Props = $props();
</script>

<!-- bits-ui Dialog: focus trap, Esc menutup, fokus kembali ke pemicu -->
<Dialog.Root bind:open {onOpenChange}>
	<Dialog.Portal>
		<Dialog.Overlay forceMount>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div {...props} class="fixed inset-0 z-50 bg-[var(--glass-scrim)] backdrop-blur-sm" transition:fade={{ duration: motionSafe(DURATION.drawer) }}></div>
				{/if}
			{/snippet}
		</Dialog.Overlay>
		<Dialog.Content forceMount interactOutsideBehavior={requireExplicit ? 'ignore' : 'close'}>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						class="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-card)] border glass p-6"
						transition:fly={{ y: 8, duration: motionSafe(DURATION.drawer) }}
					>
						<div class="flex items-start justify-between gap-4">
							<Dialog.Title class="font-display text-headline-md font-medium text-ink">{title}</Dialog.Title>
							<Dialog.Close
								class="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-ink-2 hover:bg-subtle hover:text-ink"
								aria-label="Tutup"
							>
								<X class="size-5" aria-hidden="true" />
							</Dialog.Close>
						</div>
						{#if description}
							<Dialog.Description class="mt-2 text-[15px] text-ink-2">{description}</Dialog.Description>
						{/if}
						{#if children}<div class="mt-4">{@render children()}</div>{/if}
						{#if footer}<div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{@render footer()}</div>{/if}
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
