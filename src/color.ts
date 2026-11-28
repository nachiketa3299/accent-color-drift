export interface Rgb {
	r: number;
	g: number;
	b: number;
}

export interface Hsl {
	h: number;
	s: number;
	l: number;
}

interface Oklch {
	l: number;
	c: number;
	h: number;
}

export type ColorSpace = 'rgb' | 'hsl' | 'oklch';

export const COLOR_SPACES: readonly ColorSpace[] = ['oklch', 'hsl', 'rgb'];

const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;

export function isHex(value: string): boolean {
	return HEX_PATTERN.test(value.trim());
}

export function parseHex(value: string): Rgb | null {
	const match = HEX_PATTERN.exec(value.trim());
	if (!match) {
		return null;
	}
	const int = parseInt(match[1], 16);
	return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

export function toHex({ r, g, b }: Rgb): string {
	return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}

export function isLight({ r, g, b }: Rgb): boolean {
	return (r * 299 + g * 587 + b * 114) / 1000 >= 150;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
	r /= 255;
	g /= 255;
	b /= 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	if (max === min) {
		return { h: 0, s: 0, l: l * 100 };
	}
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	let h: number;
	if (max === r) {
		h = (g - b) / d + (g < b ? 6 : 0);
	} else if (max === g) {
		h = (b - r) / d + 2;
	} else {
		h = (r - g) / d + 4;
	}
	return { h: h * 60, s: s * 100, l: l * 100 };
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
	s /= 100;
	l /= 100;
	const k = (n: number) => (n + h / 30) % 12;
	const a = s * Math.min(l, 1 - l);
	const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
	return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 };
}

function toLinear(channel: number): number {
	const c = channel / 255;
	return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function fromLinear(channel: number): number {
	const c = channel <= 0.0031308 ? channel * 12.92 : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055;
	return c * 255;
}

function rgbToOklch({ r, g, b }: Rgb): Oklch {
	const lr = toLinear(r);
	const lg = toLinear(g);
	const lb = toLinear(b);
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	const c = Math.hypot(A, B);
	const h = (Math.atan2(B, A) * 180) / Math.PI;
	return { l: L, c, h: h < 0 ? h + 360 : h };
}

function oklchToLinear({ l: L, c, h }: Oklch): [number, number, number] {
	const rad = (h * Math.PI) / 180;
	const A = c * Math.cos(rad);
	const B = c * Math.sin(rad);
	const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
	const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
	const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
}

function inGamut(channels: [number, number, number]): boolean {
	return channels.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
}

function oklchToRgb(color: Oklch): Rgb {
	let linear = oklchToLinear(color);
	if (!inGamut(linear)) {
		let low = 0;
		let high = color.c;
		for (let i = 0; i < 20; i++) {
			const mid = (low + high) / 2;
			if (inGamut(oklchToLinear({ ...color, c: mid }))) {
				low = mid;
			} else {
				high = mid;
			}
		}
		linear = oklchToLinear({ ...color, c: low });
	}
	const [r, g, b] = linear.map((v) => fromLinear(clamp(v, 0, 1)));
	return { r, g, b };
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function lerpHue(a: number, b: number, t: number): number {
	const delta = ((b - a + 540) % 360) - 180;
	return (a + delta * t + 360) % 360;
}

export function mix(from: Rgb, to: Rgb, t: number, space: ColorSpace): Rgb {
	if (space === 'rgb') {
		return { r: lerp(from.r, to.r, t), g: lerp(from.g, to.g, t), b: lerp(from.b, to.b, t) };
	}
	if (space === 'hsl') {
		const a = rgbToHsl(from);
		const b = rgbToHsl(to);
		const ah = a.s === 0 ? b.h : a.h;
		const bh = b.s === 0 ? a.h : b.h;
		return hslToRgb({ h: lerpHue(ah, bh, t), s: lerp(a.s, b.s, t), l: lerp(a.l, b.l, t) });
	}
	const a = rgbToOklch(from);
	const b = rgbToOklch(to);
	const achromatic = 1e-4;
	const ah = a.c < achromatic ? b.h : a.h;
	const bh = b.c < achromatic ? a.h : b.h;
	return oklchToRgb({ l: lerp(a.l, b.l, t), c: lerp(a.c, b.c, t), h: lerpHue(ah, bh, t) });
}
