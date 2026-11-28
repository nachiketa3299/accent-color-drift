import { Plugin } from 'obsidian';
import { AccentDrifter } from './drift';
import {
	AccentColorDriftSettingTab,
	DEFAULT_SETTINGS,
	mergeSettings,
	type AccentColorDriftSettings,
} from './settings';

export default class AccentColorDriftPlugin extends Plugin {
	settings: AccentColorDriftSettings = DEFAULT_SETTINGS;
	private drifter!: AccentDrifter;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.drifter = new AccentDrifter(() => this.settings);
		this.addSettingTab(new AccentColorDriftSettingTab(this.app, this));

		this.app.workspace.onLayoutReady(() => {
			this.drifter.attach(this.app.workspace.containerEl.doc);
			this.app.workspace.iterateAllLeaves((leaf) => this.drifter.attach(leaf.getContainer().doc));
		});
		this.registerEvent(this.app.workspace.on('window-open', (_, win) => this.drifter.attach(win.document)));
		this.registerEvent(this.app.workspace.on('window-close', (_, win) => this.drifter.detach(win.document)));
		this.register(() => this.drifter.stop());
	}

	async loadSettings(): Promise<void> {
		this.settings = mergeSettings(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.drifter.refresh();
	}
}
