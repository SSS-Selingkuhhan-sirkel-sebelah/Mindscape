/**
 * Konfigurasi terpusat untuk Safety Net & hotline resmi kesehatan Indonesia (Kemenkes RI).
 * Satu sumber kebenaran agar seluruh tautan panggilan dan informasi selalu konsisten.
 */

export const SAFETY_HOTLINE = {
	name: 'Healing119 · Layanan Kesehatan Jiwa Kemenkes RI',
	shortName: 'Healing119 Kemenkes',
	numberDisplay: '119 ext. 8',
	telHref: 'tel:119',
	webHref: 'https://www.healing119.id',
	webLabel: 'healing119.id',
	copyValue: '119 ext. 8',
	hours: '24 jam · Gratis & rahasia',
	note: 'Pertolongan pertama psikologis resmi Kemenkes RI melalui panggilan 119 ekstensi 8 atau chat WhatsApp di situs healing119.id.'
} as const;

export interface IndonesiaHotlineItem {
	id: string;
	name: string;
	numberDisplay: string;
	telHref: string;
	hours: string;
	description: string;
}

export const INDONESIA_HOTLINES: IndonesiaHotlineItem[] = [
	{
		id: 'halo-kemenkes',
		name: 'Halo Kemenkes RI',
		numberDisplay: '1500-567',
		telHref: 'tel:1500567',
		hours: '24 jam',
		description: 'Informasi layanan & rujukan fasilitas kesehatan jiwa (Puskesmas / RSUD).'
	},
	{
		id: 'darurat-112',
		name: 'Layanan Darurat Nasional',
		numberDisplay: '112',
		telHref: 'tel:112',
		hours: 'Bebas pulsa · 24 jam',
		description: 'Hubungi segera untuk kondisi darurat medis atau keselamatan fisik langsung.'
	}
];

export const NON_DIAGNOSIS_DISCLAIMER =
	'Mindscape bukan alat diagnosis dan tidak menggantikan tenaga profesional.';
