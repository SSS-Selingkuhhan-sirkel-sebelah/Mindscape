import type { Component } from 'svelte';

/** Komponen ikon (Lucide) yang dapat dioper sebagai prop. */
export type IconComponent = Component<{ class?: string; size?: number | string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export type Tone = 'neutral' | 'ocean' | 'teal' | 'amber';

export interface Option<T extends string = string> {
	value: T;
	label: string;
	icon?: IconComponent;
	disabled?: boolean;
}
