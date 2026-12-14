<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { IconComponent } from '#lib/types/ui.js';

	type Props = {
		/** Wajib: dibacakan pembaca layar dan muncul sebagai tooltip. */
		label: string;
		icon: IconComponent;
		variant?: 'ghost' | 'secondary';
		class?: string;
	} & Omit<HTMLButtonAttributes, 'class' | 'children'>;

	let { label, icon: Icon, variant = 'ghost', class: className = '', type = 'button', ...rest }: Props = $props();
</script>

<button
	{type}
	aria-label={label}
	title={label}
	class="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-ink-2 transition-colors duration-[var(--dur-state)] hover:bg-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 {variant ===
	'secondary'
		? 'border border-border-strong bg-surface'
		: ''} {className}"
	{...rest}
>
	<Icon class="size-5" aria-hidden="true" />
</button>
