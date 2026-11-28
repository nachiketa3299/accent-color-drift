import { isLight, mix, parseHex, rgbToHsl, type Rgb } from './color';
import type { AccentColorDriftSettings } from './settings';

const ACTIVE_CLASS = 'accent-color-drift';
const LIGHT_ACCENT_CLASS = 'accent-color-drift-light';
const DARK_ACCENT_CLASS = 'accent-color-drift-dark';
const HUE_PROPERTY = '--accent-color-drift-h';
const SATURATION_PROPERTY = '--accent-color-drift-s';
const LIGHTNESS_PROPERTY = '--accent-color-drift-l';
const STEPS_PER_TRANSITION = 600;
const MAX_STEP_MS = 250;
const ANIMATION_FRAME_MS = 20;

interface Frame {
	color: Rgb | null;
	nextChangeIn: number;
}

export function frameAt(settings: AccentColorDriftSettings, now: number): Frame {
	const colors = settings.colors.map(parseHex).filter((color): color is Rgb => color !== null);
	if (colors.length === 0) {
		return { color: null, nextChangeIn: Infinity };
	}
	if (colors.length === 1) {
		return { color: colors[0], nextChangeIn: Infinity };
	}
	const hold = settings.holdSeconds * 1000;
	const transition = settings.transitionSeconds * 1000;
	const segment = hold + transition;
	const elapsed = now % (segment * colors.length);
	const index = Math.floor(elapsed / segment);
	const within = elapsed - index * segment;
	if (within < hold) {
		return { color: colors[index], nextChangeIn: hold - within };
	}
	const progress = (within - hold) / transition;
	return {
		color: mix(colors[index], colors[(index + 1) % colors.length], progress, settings.colorSpace),
		nextChangeIn: Math.min(MAX_STEP_MS, transition / STEPS_PER_TRANSITION),
	};
}

interface AccentValues {
	h: string;
	s: string;
	l: string;
	light: boolean;
}

class AccentOverride {
	private readonly observer = new MutationObserver(() => this.syncTextOnAccent());
	private light = false;

	constructor(private readonly body: HTMLElement) {}

	apply(values: AccentValues | null): void {
		if (!values) {
			this.remove();
			return;
		}
		this.body.setCssProps({
			[HUE_PROPERTY]: values.h,
			[SATURATION_PROPERTY]: values.s,
			[LIGHTNESS_PROPERTY]: values.l,
		});
		this.light = values.light;
		this.body.toggleClass(LIGHT_ACCENT_CLASS, values.light);
		this.syncTextOnAccent();
		if (!this.body.hasClass(ACTIVE_CLASS)) {
			this.body.addClass(ACTIVE_CLASS);
			this.observer.observe(this.body, { attributes: true, attributeFilter: ['style'] });
		}
	}

	remove(): void {
		this.observer.disconnect();
		this.body.removeClasses([ACTIVE_CLASS, LIGHT_ACCENT_CLASS, DARK_ACCENT_CLASS]);
		this.body.setCssProps({ [HUE_PROPERTY]: '', [SATURATION_PROPERTY]: '', [LIGHTNESS_PROPERTY]: '' });
	}

	private syncTextOnAccent(): void {
		const userTextOnAccent = this.body.style.getPropertyValue('--text-on-accent') !== '';
		this.body.toggleClass(DARK_ACCENT_CLASS, !this.light && userTextOnAccent);
	}
}

export class AccentDrifter {
	private readonly overrides = new Map<Document, AccentOverride>();
	private lastKey = '';
	private frameId: number | null = null;
	private timeoutId: number | null = null;

	constructor(private readonly getSettings: () => AccentColorDriftSettings) {}

	attach(doc: Document): void {
		if (this.overrides.has(doc)) {
			return;
		}
		this.overrides.set(doc, new AccentOverride(doc.body));
		this.lastKey = '';
		this.refresh();
	}

	detach(doc: Document): void {
		this.overrides.get(doc)?.remove();
		this.overrides.delete(doc);
	}

	stop(): void {
		this.cancel();
		for (const override of this.overrides.values()) {
			override.remove();
		}
		this.overrides.clear();
	}

	refresh(): void {
		this.cancel();
		this.tick();
	}

	private cancel(): void {
		if (this.frameId !== null) {
			window.cancelAnimationFrame(this.frameId);
			this.frameId = null;
		}
		if (this.timeoutId !== null) {
			window.clearTimeout(this.timeoutId);
			this.timeoutId = null;
		}
	}

	private readonly tick = (): void => {
		this.frameId = null;
		this.timeoutId = null;
		const frame = frameAt(this.getSettings(), Date.now());
		this.render(frame.color);
		if (frame.nextChangeIn === Infinity) {
			return;
		}
		if (frame.nextChangeIn > ANIMATION_FRAME_MS) {
			this.timeoutId = window.setTimeout(this.tick, frame.nextChangeIn);
		} else {
			this.frameId = window.requestAnimationFrame(this.tick);
		}
	};

	private render(color: Rgb | null): void {
		const values = color ? toAccentValues(color) : null;
		const key = values ? `${values.h},${values.s},${values.l},${values.light}` : 'none';
		if (key === this.lastKey) {
			return;
		}
		this.lastKey = key;
		for (const override of this.overrides.values()) {
			override.apply(values);
		}
	}
}

function toAccentValues(color: Rgb): AccentValues {
	const { h, s, l } = rgbToHsl(color);
	return { h: h.toFixed(2), s: `${s.toFixed(2)}%`, l: `${l.toFixed(2)}%`, light: isLight(color) };
}
