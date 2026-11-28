import { App, PluginSettingTab, type SettingDefinitionItem, type SettingDefinitionList } from 'obsidian';
import { COLOR_SPACES, isHex, type ColorSpace } from './color';
import { t } from './i18n';
import type AccentColorDriftPlugin from './main';

export interface AccentColorDriftSettings {
	colors: string[];
	transitionSeconds: number;
	holdSeconds: number;
	colorSpace: ColorSpace;
}

export const DEFAULT_SETTINGS: AccentColorDriftSettings = {
	colors: ['#8a5cf5', '#e0568f', '#e8a33d', '#2fb3a0', '#3b82f6'],
	transitionSeconds: 60,
	holdSeconds: 0,
	colorSpace: 'oklch',
};

export const MIN_TRANSITION_SECONDS = 1;

export function mergeSettings(saved: unknown): AccentColorDriftSettings {
	const data = (saved ?? {}) as Partial<AccentColorDriftSettings>;
	const colors = Array.isArray(data.colors)
		? data.colors.filter((color): color is string => typeof color === 'string' && isHex(color))
		: DEFAULT_SETTINGS.colors;
	return {
		colors: [...colors],
		transitionSeconds: toNumber(data.transitionSeconds, DEFAULT_SETTINGS.transitionSeconds, MIN_TRANSITION_SECONDS),
		holdSeconds: toNumber(data.holdSeconds, DEFAULT_SETTINGS.holdSeconds, 0),
		colorSpace: COLOR_SPACES.includes(data.colorSpace as ColorSpace)
			? (data.colorSpace as ColorSpace)
			: DEFAULT_SETTINGS.colorSpace,
	};
}

function toNumber(value: unknown, fallback: number, min: number): number {
	return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

const TRANSITION_KEY = 'transitionSeconds';
const HOLD_KEY = 'holdSeconds';
const COLOR_SPACE_KEY = 'colorSpace';
const COLOR_KEY_PREFIX = 'color.';

function colorIndex(key: string): number | null {
	if (!key.startsWith(COLOR_KEY_PREFIX)) {
		return null;
	}
	const index = Number(key.slice(COLOR_KEY_PREFIX.length));
	return Number.isInteger(index) ? index : null;
}

export class AccentColorDriftSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: AccentColorDriftPlugin,
	) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			this.paletteList(),
			{
				name: t('settings.transition.name'),
				desc: t('settings.transition.desc'),
				control: {
					type: 'number',
					key: TRANSITION_KEY,
					min: MIN_TRANSITION_SECONDS,
					step: 'any',
					validate: (value) =>
						Number.isFinite(value) && value >= MIN_TRANSITION_SECONDS
							? undefined
							: t('settings.transition.invalid', { min: String(MIN_TRANSITION_SECONDS) }),
				},
			},
			{
				name: t('settings.hold.name'),
				desc: t('settings.hold.desc'),
				control: {
					type: 'number',
					key: HOLD_KEY,
					min: 0,
					step: 'any',
					validate: (value) => (Number.isFinite(value) && value >= 0 ? undefined : t('settings.hold.invalid')),
				},
			},
			{
				name: t('settings.colorSpace.name'),
				desc: t('settings.colorSpace.desc'),
				control: {
					type: 'dropdown',
					key: COLOR_SPACE_KEY,
					options: COLOR_SPACES.reduce<Record<string, string>>((options, space) => {
						options[space] = t(`settings.colorSpace.${space}`);
						return options;
					}, {}),
				},
			},
		];
	}

	getControlValue(key: string): unknown {
		const settings = this.plugin.settings;
		if (key === TRANSITION_KEY) return settings.transitionSeconds;
		if (key === HOLD_KEY) return settings.holdSeconds;
		if (key === COLOR_SPACE_KEY) return settings.colorSpace;
		const index = colorIndex(key);
		return index === null ? undefined : settings.colors[index];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const settings = this.plugin.settings;
		if (key === TRANSITION_KEY) {
			settings.transitionSeconds = toNumber(value, settings.transitionSeconds, MIN_TRANSITION_SECONDS);
		} else if (key === HOLD_KEY) {
			settings.holdSeconds = toNumber(value, settings.holdSeconds, 0);
		} else if (key === COLOR_SPACE_KEY) {
			if (COLOR_SPACES.includes(value as ColorSpace)) {
				settings.colorSpace = value as ColorSpace;
			}
		} else {
			const index = colorIndex(key);
			if (index === null || index >= settings.colors.length || typeof value !== 'string' || !isHex(value)) {
				return;
			}
			settings.colors[index] = value;
		}
		await this.plugin.saveSettings();
	}

	private paletteList(): SettingDefinitionList {
		const colors = this.plugin.settings.colors;
		return {
			type: 'list',
			heading: t('settings.palette.heading'),
			emptyState: t('settings.palette.empty'),
			items: colors.map((_, index) => ({
				name: t('settings.palette.item', { index: String(index + 1) }),
				control: { type: 'color', key: `${COLOR_KEY_PREFIX}${index}` },
			})),
			addItem: {
				name: t('settings.palette.add'),
				action: () => {
					colors.push(colors[colors.length - 1] ?? DEFAULT_SETTINGS.colors[0]);
					void this.saveAndRebuild();
				},
			},
			onDelete: (index) => {
				colors.splice(index, 1);
				void this.saveAndRebuild();
			},
			onReorder: (oldIndex, newIndex) => {
				const [moved] = colors.splice(oldIndex, 1);
				colors.splice(newIndex, 0, moved);
				void this.saveAndRebuild();
			},
		};
	}

	private async saveAndRebuild(): Promise<void> {
		await this.plugin.saveSettings();
		this.update();
	}
}
