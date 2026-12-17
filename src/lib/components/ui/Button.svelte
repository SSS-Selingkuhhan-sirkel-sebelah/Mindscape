<script lang="ts" module>
	import { tv, type VariantProps } from '#lib/utils/tv.js';

	export const button = tv({
		base: 'press inline-flex cursor-pointer items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--dur-state)] ease-out select-none disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress',
		variants: {
			variant: {
				primary:
					'bg-ocean-action text-on-ocean-action hover:bg-[color-mix(in_srgb,var(--ocean-action)_86%,var(--ink))] active:bg-[color-mix(in_srgb,var(--ocean-action)_78%,var(--ink))]',
				secondary: 'border border-border-strong bg-surface text-ink hover:bg-subtle',
				ghost: 'text-ink-2 hover:bg-subtle hover:text-ink',
				support:
					'border border-teal bg-teal-subtle text-teal hover:bg-[color-mix(in_srgb,var(--teal)_10%,var(--surface))]',
				destructive:
					'border border-amber/60 bg-amber-tint text-amber-ink shadow-soft hover:border-amber hover:bg-[color-mix(in_srgb,var(--amber)_18%,var(--surface))] active:bg-amber-tint focus-visible:outline-amber',
				/* Gaya Stitch: navy (light) / biru muda (dark), pill penuh */
				deep: 'bg-btn-deep text-on-btn-deep shadow-btn hover:bg-btn-deep-hover',
				outline: 'border border-border-strong bg-surface text-heading shadow-soft hover:bg-canvas'
			},
			shape: {
				control: 'rounded-[var(--radius-control)]',
				pill: 'rounded-full'
			},
			size: {
				md: 'min-h-11 px-4 text-sm',
				lg: 'min-h-12 px-5 text-[15px]',
				xl: 'min-h-12 px-7 text-[15px]'
			},
			block: { true: 'w-full' }
		},
		defaultVariants: { variant: 'primary', size: 'md', shape: 'control' }
	});

	export type ButtonVariants = VariantProps<typeof button>;
</script>

<script lang="ts">
	import { LoaderCircle } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes, HTMLAnchorAttributes } from 'svelte/elements';
	import type { IconComponent } from '#lib/types/ui.js';

	type Props = ButtonVariants & {
		children: Snippet;
		icon?: IconComponent;
		loading?: boolean;
		href?: string;
		class?: string;
	} & Omit<HTMLButtonAttributes, 'class' | 'children'> &
		Omit<HTMLAnchorAttributes, 'class' | 'children'>;

	let {
		children,
		icon: Icon,
		loading = false,
		href,
		variant,
		size,
		block,
		shape,
		class: className = '',
		disabled,
		type = 'button',
		...rest
	}: Props = $props();

	const classes = $derived(`${button({ variant, size, block, shape })} ${className}`);
</script>

{#snippet content()}
	{#if loading}
		<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
	{:else if Icon}
		<Icon class="size-4" aria-hidden="true" />
	{/if}
	{@render children()}
{/snippet}

{#if href && !disabled}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a {href} class={classes} {...rest as HTMLAnchorAttributes}>{@render content()}</a>
{:else}
	<button
		{type}
		class={classes}
		disabled={disabled || loading}
		aria-busy={loading || undefined}
		{...rest as HTMLButtonAttributes}
	>
		{@render content()}
	</button>
{/if}
