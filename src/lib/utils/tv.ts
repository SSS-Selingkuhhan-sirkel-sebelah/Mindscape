import { createTV } from 'tailwind-variants';

/** tailwind-variants tanpa tailwind-merge (tidak dipasang); class tambahan hanya untuk layout. */
export const tv = createTV({ twMerge: false });
export type { VariantProps } from 'tailwind-variants';
