import { isLight, mix, parseHex, rgbToHsl, type Rgb } from './color';
import type { AccentColorDriftSettings } from './settings';

const ACCENT_PROPERTIES = ['--accent-h', '--accent-s', '--accent-l', '--text-on-accent'] as const;
const STEPS_PER_TRANSITION = 600;
const MAX_STEP_MS = 250;
const ANIMATION_FRAME_MS = 20;
const NATIVE_SYNC_INTERVAL_MS = 1000;
const NATIVE_INTERFACE_CLASS = 'has-native-chrome';
const NATIVE_SYNC_CLASS = 'accent-color-drift-sync';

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

type AccentProperty = (typeof ACCENT_PROPERTIES)[number];
type AccentValues = Record<AccentProperty, string>;

class AccentOverride {
	private readonly observer = new MutationObserver(() => this.onStyleChange());
	private userValues: AccentValues | null = null;
	private targetValues: AccentValues | null = null;
	private writtenValues: AccentValues | null = null;

	constructor(private readonly body: HTMLElement) {}

	apply(values: AccentValues | null): void {
		if (!values) {
			this.remove();
			return;
		}
		if (!this.userValues) {
			this.userValues = this.readInline();
			this.observer.observe(this.body, { attributes: true, attributeFilter: ['style'] });
		}
		this.write(values);
	}

	remove(): void {
		this.observer.disconnect();
		if (this.userValues) {
			this.body.setCssProps(this.userValues);
		}
		this.userValues = null;
		this.targetValues = null;
		this.writtenValues = null;
	}

	private write(values: AccentValues): void {
		this.body.setCssProps(values);
		this.targetValues = values;
		this.writtenValues = this.readInline();
	}

	private onStyleChange(): void {
		const { targetValues, writtenValues } = this;
		if (!targetValues || !writtenValues) {
			return;
		}
		const current = this.readInline();
		if (ACCENT_PROPERTIES.every((name) => current[name] === writtenValues[name])) {
			return;
		}
		this.userValues = current;
		this.write(targetValues);
	}

	private readInline(): AccentValues {
		const values = {} as AccentValues;
		for (const name of ACCENT_PROPERTIES) {
			values[name] = this.body.style.getPropertyValue(name);
		}
		return values;
	}
}

export class AccentDrifter {
	private readonly overrides = new Map<Document, AccentOverride>();
	private lastKey = '';
	private frameId: number | null = null;
	private timeoutId: number | null = null;
	private nativeSyncId: number | null = null;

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
		if (this.nativeSyncId !== null) {
			window.clearTimeout(this.nativeSyncId);
			this.nativeSyncId = null;
		}
		for (const override of this.overrides.values()) {
			override.remove();
		}
		this.syncNativeInterface();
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
		const key = values ? ACCENT_PROPERTIES.map((name) => values[name]).join(',') : 'none';
		if (key === this.lastKey) {
			return;
		}
		this.lastKey = key;
		for (const override of this.overrides.values()) {
			override.apply(values);
		}
		this.scheduleNativeSync();
	}

	private nativeBodies(): HTMLElement[] {
		return [...this.overrides.keys()].map((doc) => doc.body).filter((body) => body.hasClass(NATIVE_INTERFACE_CLASS));
	}

	private scheduleNativeSync(): void {
		if (this.nativeSyncId !== null || this.nativeBodies().length === 0) {
			return;
		}
		this.nativeSyncId = window.setTimeout(() => {
			this.nativeSyncId = null;
			this.syncNativeInterface();
		}, NATIVE_SYNC_INTERVAL_MS);
	}

	private syncNativeInterface(): void {
		for (const body of this.nativeBodies()) {
			body.addClass(NATIVE_SYNC_CLASS);
			body.removeClass(NATIVE_SYNC_CLASS);
		}
	}
}

function toAccentValues(color: Rgb): AccentValues {
	const { h, s, l } = rgbToHsl(color);
	return {
		'--accent-h': h.toFixed(2),
		'--accent-s': `${s.toFixed(2)}%`,
		'--accent-l': `${l.toFixed(2)}%`,
		'--text-on-accent': isLight(color) ? 'var(--text-on-accent-inverted)' : '',
	};
}
