// Core's palette and corners, as Armory uses them (copied from Core's Source/GamingModeDeckyPlugin/src/corePalette.ts,
// Eternal Core 3.4.14: the colour values and CORE_RADII; Core's helpers are not needed here). Every colour Armory draws
// comes from here or from src/styles/_core.scss, which carries the same values for the SCSS
// (tests/coreLook135.test.cjs keeps the two equal). Black background with Core's starfield, gunmetal surfaces,
// platinum secondary text, white primary text, crimson as the one accent (selected, focused, active, and errors),
// muted status colours. No amber, gold or other Playhub colours.

export const CORE = {
  black: '#000000',
  gunmetal: '#1A1D21',
  gunmetalRaised: '#2A2F36',
  platinum: '#D6DCE4',
  hint: '#9AA4AE',
  white: '#FFFFFF',
  text: '#E6EAEE',
  crimson: '#E0314A',
  crimsonText: '#EA5A68',
  crimsonDeep: '#B01F32',
  ok: '#6FA37F',
  warning: '#C98B4A',
  onStatus: '#000000',
} as const;

// Big panels and cards 8 px; buttons, rows and tabs 9 px; covers and tiles 10 px; toasts 12 px; checkboxes 4 px.
export const CORE_RADII = { panel: 8, control: 9, tile: 10, toast: 12, small: 4 } as const;

// Core's type scale (Core's game view style, CORE-UI.md "The game view contract"): three sizes, one secondary grey;
// headings and tab labels 12 px uppercase.
export const CORE_TEXT = { large: 16, medium: 13.6, small: 12 } as const;
