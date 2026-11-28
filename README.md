# Accent Color Drift

## What does it do?

Accent Color Drift smoothly shifts Obsidian's accent color through a palette you choose, on desktop and mobile.

Instead of jumping from one color to the next, the accent color blends gradually, so links, tags, checkboxes, buttons and other accent-colored elements slowly change over time. After the last color, it blends back into the first one and keeps going.

## Settings

- **Palette**: The colors to drift through, in order. Add a color with the **+** button (or **Add color** on mobile), change it with the color picker, drag the handle to reorder, and remove it with the delete button. While the palette is empty, your own accent color is used. With a single color, that color is used without drifting.
- **Transition duration**: Seconds it takes to blend from one color into the next.
- **Hold duration**: Seconds each color stays before the next transition starts. Use `0` for a continuous drift.
- **Color space**: How colors are blended. Each one passes through different colors on the way.
  - **OKLCH**: Keeps the perceived brightness even. The default.
  - **HSL**: Travels around the hue wheel.
  - **RGB**: Mixes the two colors in a straight line.

## How it works

The current color is calculated from the clock, so the drift continues where it would be when you reopen Obsidian, and every device with the same settings shows the same color.

The plugin does not change your accent color setting in **Settings → Appearance → Accent color**. It only overrides the accent color while it is enabled. Disable the plugin to return to your own accent color.

## Supported Languages

The plugin interface follows Obsidian's language setting.

- English
- Korean
