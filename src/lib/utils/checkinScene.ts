/**
 * Konfigurasi pemandangan latar kartu check-in. Fungsi murni: tanpa DOM, store, atau jaringan.
 */

export type SceneVariant = 1 | 2 | 3 | 'thanks';

export interface SceneConfig {
	/** Posisi horizontal matahari, 0..100 (% lebar). Makin besar makin ke kanan. */
	sunX: number;
	/** Posisi vertikal matahari, 0..100 (% tinggi). Makin kecil makin tinggi di langit. */
	sunY: number;
	/** Kekuatan cahaya matahari, 0..1. */
	glow: number;
}

const SCENES: Record<'1' | '2' | '3' | 'thanks', SceneConfig> = {
	'1': { sunX: 18, sunY: 62, glow: 0.55 }, // pagi
	'2': { sunX: 50, sunY: 30, glow: 0.8 }, // siang
	'3': { sunX: 82, sunY: 62, glow: 0.55 }, // senja
	thanks: { sunX: 50, sunY: 46, glow: 0.7 }
};

export function getSceneConfig(v: SceneVariant): SceneConfig {
	return { ...SCENES[String(v) as keyof typeof SCENES] };
}
