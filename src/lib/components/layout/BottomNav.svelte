<script lang="ts">
	import { page } from '$app/state';
	import { MOBILE_NAV, isNavActive } from './nav.js';
</script>

<nav
	aria-label="Navigasi bawah"
	class="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t border-border bg-surface px-1 sm:hidden print:hidden"
>
	{#each MOBILE_NAV as item (item.href)}
		{@const active = isNavActive(item, page.url.pathname)}
		{@const Icon = item.icon}
		<a
			href={item.href}
			aria-current={active ? 'page' : undefined}
			class="press relative flex h-full min-h-11 flex-col items-center justify-center gap-1 px-1 text-[11px] leading-none transition-colors duration-[var(--dur-state)] {active
				? 'font-semibold text-heading'
				: 'font-medium text-ink-2 hover:text-heading'}"
		>
			{#if active}
				<span aria-hidden="true" class="absolute top-0 h-0.5 w-8 rounded-full bg-ocean"></span>
			{/if}
			<Icon class="size-[19px] {active ? 'text-ocean' : 'text-ink-2'}" aria-hidden="true" />
			<span class="truncate">{item.label}</span>
		</a>
	{/each}
</nav>
