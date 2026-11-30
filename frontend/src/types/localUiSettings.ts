export type LocalUiSettings = {
  baseFontSize: number;
  goalFontSize: number;
  settingsPanelSize: "small" | "large";
  resizeEnabled: boolean;
  todaySidePanelEnabled: boolean;
  theme: "system";
  fontFamily: "system";
  opacity: number;
};

export type LocalUiSettingsPatch = Partial<LocalUiSettings>;

export type LocalUiFontSizePayload = Pick<LocalUiSettings, "baseFontSize" | "goalFontSize">;

export const CALENDAR_FONT_PRESETS = {
  standard: { baseFontSize: 12, goalFontSize: 10, controls: 12 },
  large: { baseFontSize: 14, goalFontSize: 12, controls: 13 },
  veryLarge: { baseFontSize: 16, goalFontSize: 14, controls: 14 },
};

export function getCalendarFontPreset(base: number, schedule: number) {
  return Object.entries(CALENDAR_FONT_PRESETS).find(([, preset]) => preset.baseFontSize === base && preset.goalFontSize === schedule);
}

export const DEFAULT_LOCAL_UI_SETTINGS: LocalUiSettings = {
  baseFontSize: 12,
  goalFontSize: CALENDAR_FONT_PRESETS.standard.goalFontSize,
  settingsPanelSize: "small",
  resizeEnabled: false,
  todaySidePanelEnabled: true,
  theme: "system",
  fontFamily: "system",
  opacity: 1,
};
