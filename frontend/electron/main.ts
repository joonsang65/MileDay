import { app, BrowserWindow, ipcMain, Menu, safeStorage, screen, Tray } from "electron";
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { getAutoLaunchState, setAutoLaunchState } from "./autoLaunch";
import { createMainWindowOptions, fitWindowBounds, getWindowSizeLimits, resizeWindowBounds } from "./windowOptions";
import { DEFAULT_LOCAL_UI_SETTINGS, type LocalUiFontSizePayload, type LocalUiSettings } from "../src/types/localUiSettings";
import { isResizeDirection, type ResizeDirection } from "../src/types/windowResize";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let isApplyingWindowBounds = false;

type StoredLocalUiSettings = LocalUiSettings & {
  windowBounds?: {
    x?: number;
    y?: number;
    width: number;
    height: number;
  };
};

type ResizeSession = {
  direction: ResizeDirection;
  startX: number;
  startY: number;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
};

type MoveSession = {
  startX: number;
  startY: number;
  bounds: ResizeSession["bounds"];
};

let resizeSession: ResizeSession | null = null;
let moveSession: MoveSession | null = null;

function getTrayIconPath(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, "icons", "mileday_icon.ico");
  }

  return join(__dirname, "../../build/mileday_icon.ico");
}

function getUiSettingsPath(): string {
  return join(app.getPath("userData"), "ui-settings.json");
}

function getAccessTokenPath(): string {
  return join(app.getPath("userData"), "access-token.bin");
}

function readUiSettings(): StoredLocalUiSettings {
  const path = getUiSettingsPath();
  if (!existsSync(path)) {
    return DEFAULT_LOCAL_UI_SETTINGS;
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<StoredLocalUiSettings>;
    return {
      baseFontSize: normalizeFontSize(parsed.baseFontSize, DEFAULT_LOCAL_UI_SETTINGS.baseFontSize),
      goalFontSize: normalizeFontSize(parsed.goalFontSize, DEFAULT_LOCAL_UI_SETTINGS.goalFontSize),
      settingsPanelSize: normalizeSettingsPanelSize(parsed.settingsPanelSize),
      resizeEnabled: Boolean(parsed.resizeEnabled),
      todaySidePanelEnabled: typeof parsed.todaySidePanelEnabled === "boolean"
        ? parsed.todaySidePanelEnabled
        : DEFAULT_LOCAL_UI_SETTINGS.todaySidePanelEnabled,
      theme: DEFAULT_LOCAL_UI_SETTINGS.theme,
      fontFamily: DEFAULT_LOCAL_UI_SETTINGS.fontFamily,
      opacity: normalizeOpacity(parsed.opacity),
      windowBounds: normalizeWindowBounds(parsed.windowBounds),
    };
  } catch {
    return DEFAULT_LOCAL_UI_SETTINGS;
  }
}

function writeUiSettings(settings: StoredLocalUiSettings): StoredLocalUiSettings {
  const normalized = {
    baseFontSize: normalizeFontSize(settings.baseFontSize, DEFAULT_LOCAL_UI_SETTINGS.baseFontSize),
    goalFontSize: normalizeFontSize(settings.goalFontSize, DEFAULT_LOCAL_UI_SETTINGS.goalFontSize),
    settingsPanelSize: normalizeSettingsPanelSize(settings.settingsPanelSize),
    resizeEnabled: settings.resizeEnabled,
    todaySidePanelEnabled: settings.todaySidePanelEnabled === true,
    theme: DEFAULT_LOCAL_UI_SETTINGS.theme,
    fontFamily: DEFAULT_LOCAL_UI_SETTINGS.fontFamily,
    opacity: normalizeOpacity(settings.opacity),
    windowBounds: normalizeWindowBounds(settings.windowBounds),
  };
  writeFileSync(getUiSettingsPath(), JSON.stringify(normalized, null, 2), "utf8");
  return normalized;
}

function updateUiSettings(patch: Partial<StoredLocalUiSettings>): StoredLocalUiSettings {
  return writeUiSettings({
    ...readUiSettings(),
    ...patch,
  });
}

function readStoredAccessToken(): string | null {
  const path = getAccessTokenPath();
  if (!existsSync(path) || !safeStorage.isEncryptionAvailable()) {
    return null;
  }

  try {
    return safeStorage.decryptString(readFileSync(path));
  } catch {
    return null;
  }
}

function writeStoredAccessToken(accessToken: string): boolean {
  if (!safeStorage.isEncryptionAvailable()) {
    return false;
  }

  const path = getAccessTokenPath();
  const temporaryPath = `${path}.tmp`;
  try {
    writeFileSync(temporaryPath, safeStorage.encryptString(accessToken));
    renameSync(temporaryPath, path);
  } finally {
    if (existsSync(temporaryPath)) unlinkSync(temporaryPath);
  }
  return true;
}

function clearStoredAccessToken(): boolean {
  const path = getAccessTokenPath();
  if (!existsSync(path)) {
    return true;
  }

  try {
    unlinkSync(path);
    return true;
  } catch {
    return false;
  }
}

function normalizeFontSize(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(25, Math.max(1, Math.round(parsed)));
}

function normalizeSettingsPanelSize(value: unknown): LocalUiSettings["settingsPanelSize"] {
  return value === "large" ? "large" : DEFAULT_LOCAL_UI_SETTINGS.settingsPanelSize;
}

function normalizeOpacity(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_LOCAL_UI_SETTINGS.opacity;
  }
  return Math.min(1, Math.max(0.2, parsed));
}

function normalizeWindowBounds(value: unknown): StoredLocalUiSettings["windowBounds"] {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const bounds = value as { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
  const x = Number(bounds.x);
  const y = Number(bounds.y);
  const width = Number(bounds.width);
  const height = Number(bounds.height);
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return undefined;
  }
  return {
    ...(Number.isFinite(x) ? { x: Math.round(x) } : {}),
    ...(Number.isFinite(y) ? { y: Math.round(y) } : {}),
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}

function getWindowDisplay(bounds?: StoredLocalUiSettings["windowBounds"]) {
  if (bounds?.x === undefined || bounds.y === undefined) return screen.getPrimaryDisplay();
  const { x, y, width, height } = bounds;
  const intersectsDisplay = screen.getAllDisplays().some(({ bounds: display }) =>
    x < display.x + display.width && x + width > display.x &&
    y < display.y + display.height && y + height > display.y,
  );
  return intersectsDisplay ? screen.getDisplayMatching({ x, y, width, height }) : screen.getPrimaryDisplay();
}

function applyResize(direction: ResizeDirection, startBounds: ResizeSession["bounds"], dx: number, dy: number) {
  const { workArea } = getWindowDisplay(startBounds);
  setClampedWindowBounds(resizeWindowBounds(startBounds, direction, dx, dy, workArea), workArea);
}

function saveCurrentWindowBounds(): void {
  if (!mainWindow) {
    return;
  }
  updateUiSettings({ windowBounds: mainWindow.getBounds() });
}

function setClampedWindowBounds(
  bounds: ResizeSession["bounds"],
  workArea = getWindowDisplay(bounds).workArea,
): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  isApplyingWindowBounds = true;
  try {
    const { minWidth, minHeight, maxWidth, maxHeight } = getWindowSizeLimits(workArea);
    const [oldMinWidth, oldMinHeight] = mainWindow.getMinimumSize();
    const [oldMaxWidth, oldMaxHeight] = mainWindow.getMaximumSize();
    const interimMinWidth = Math.min(oldMinWidth, minWidth);
    const interimMinHeight = Math.min(oldMinHeight, minHeight);
    if (oldMinWidth !== interimMinWidth || oldMinHeight !== interimMinHeight) {
      mainWindow.setMinimumSize(interimMinWidth, interimMinHeight);
    }
    if (oldMaxWidth !== maxWidth || oldMaxHeight !== maxHeight) mainWindow.setMaximumSize(maxWidth, maxHeight);
    if (interimMinWidth !== minWidth || interimMinHeight !== minHeight) mainWindow.setMinimumSize(minWidth, minHeight);
    const next = fitWindowBounds(bounds, workArea);
    const current = mainWindow.getBounds();
    if (current.x !== next.x || current.y !== next.y || current.width !== next.width || current.height !== next.height) {
      mainWindow.setBounds(next);
    }
  } finally {
    isApplyingWindowBounds = false;
  }
}

function applyMove(startBounds: ResizeSession["bounds"], dx: number, dy: number) {
  setClampedWindowBounds(
    {
      ...startBounds,
      x: startBounds.x + dx,
      y: startBounds.y + dy,
    },
  );
}

function createWindow(): void {
  const uiSettings = readUiSettings();
  const display = getWindowDisplay(uiSettings.windowBounds);
  const saved = uiSettings.windowBounds;
  const bounds = saved?.x !== undefined && saved.y !== undefined
    ? fitWindowBounds({ x: saved.x, y: saved.y, width: saved.width, height: saved.height }, display.workArea)
    : saved;
  mainWindow = new BrowserWindow(createMainWindowOptions(
    __dirname,
    bounds,
    display.workAreaSize,
  ));
  mainWindow.setResizable(uiSettings.resizeEnabled);
  mainWindow.setOpacity(uiSettings.opacity);

  mainWindow.on("close", (event) => {
    if (isQuitting) {
      return;
    }

    event.preventDefault();
    mainWindow?.hide();
  });

  mainWindow.on("resize", () => {
    saveCurrentWindowBounds();
  });

  mainWindow.on("move", () => {
    if (!isApplyingWindowBounds) {
      saveCurrentWindowBounds();
    }
  });

  mainWindow.on("ready-to-show", () => {
    // 다른 앱을 사용할 때 MileDay 위젯이 그 위를 덮지 않도록 비활성 상태로 표시한다.
    if (mainWindow) {
      setClampedWindowBounds(mainWindow.getBounds(), display.workArea);
    }
    mainWindow?.showInactive();
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }

  mainWindow.show();
  mainWindow.focus();
}

function createTray(): void {
  if (tray) {
    return;
  }

  tray = new Tray(getTrayIconPath());
  tray.setToolTip("MileDay");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "MileDay 열기",
        click: showMainWindow,
      },
      {
        label: "숨기기",
        click: () => mainWindow?.hide(),
      },
      { type: "separator" },
      {
        label: "종료",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );

  tray.on("double-click", showMainWindow);
}

function registerAutoLaunchHandlers(): void {
  ipcMain.handle("auto-launch:get", () => getAutoLaunchState(app));
  ipcMain.handle("auto-launch:set", (_event, openAtLogin: boolean) =>
    setAutoLaunchState({
      app,
      openAtLogin,
      executablePath: process.execPath,
    }),
  );
}

function registerAuthTokenHandlers(): void {
  ipcMain.handle("auth-token:get", () => readStoredAccessToken());
  ipcMain.handle("auth-token:set", (_event, accessToken: string) => writeStoredAccessToken(accessToken));
  ipcMain.handle("auth-token:clear", () => clearStoredAccessToken());
  ipcMain.handle("auth-token:is-encryption-available", () => safeStorage.isEncryptionAvailable());
}

function registerUiSettingsHandlers(): void {
  ipcMain.handle("ui-settings:get", () => readUiSettings());
  ipcMain.handle("ui-settings:set-today-side-panel-enabled", (_event, enabled: unknown) =>
    updateUiSettings({ todaySidePanelEnabled: enabled === true }),
  );
  ipcMain.handle("ui-settings:set-font-sizes", (_event, payload: LocalUiFontSizePayload) =>
    updateUiSettings({
      baseFontSize: payload.baseFontSize,
      goalFontSize: payload.goalFontSize,
    }),
  );
  ipcMain.handle("ui-settings:set-resize-enabled", (_event, resizeEnabled: boolean) => {
    mainWindow?.setResizable(resizeEnabled);
    return updateUiSettings({ resizeEnabled });
  });
  ipcMain.handle("ui-settings:set-opacity", (_event, opacity: number) => {
    const normalizedOpacity = normalizeOpacity(opacity);
    mainWindow?.setOpacity(normalizedOpacity);
    return updateUiSettings({ opacity: normalizedOpacity });
  });
  ipcMain.handle("ui-settings:set-settings-panel-size", (_event, settingsPanelSize: unknown) =>
    updateUiSettings({ settingsPanelSize: normalizeSettingsPanelSize(settingsPanelSize) }),
  );

  ipcMain.handle("window-resize:start", (_event, payload: { direction: unknown; screenX: number; screenY: number }) => {
    if (!mainWindow || !isResizeDirection(payload.direction)) {
      resizeSession = null;
      return false;
    }

    mainWindow.setResizable(true);
    resizeSession = {
      direction: payload.direction,
      startX: payload.screenX,
      startY: payload.screenY,
      bounds: mainWindow.getBounds(),
    };
    return true;
  });

  ipcMain.handle("window-resize:update", (_event, payload: { screenX: number; screenY: number }) => {
    if (!resizeSession) {
      return false;
    }

    applyResize(
      resizeSession.direction,
      resizeSession.bounds,
      payload.screenX - resizeSession.startX,
      payload.screenY - resizeSession.startY,
    );
    return true;
  });

  ipcMain.handle("window-resize:end", () => {
    resizeSession = null;
    return true;
  });

  ipcMain.handle("window-move:start", (_event, payload: { screenX: number; screenY: number }) => {
    if (!mainWindow) {
      moveSession = null;
      return false;
    }

    moveSession = {
      startX: payload.screenX,
      startY: payload.screenY,
      bounds: mainWindow.getBounds(),
    };
    return true;
  });

  ipcMain.handle("window-move:update", (_event, payload: { screenX: number; screenY: number }) => {
    if (!moveSession) {
      return false;
    }

    applyMove(
      moveSession.bounds,
      payload.screenX - moveSession.startX,
      payload.screenY - moveSession.startY,
    );
    return true;
  });

  ipcMain.handle("window-move:end", () => {
    moveSession = null;
    saveCurrentWindowBounds();
    return true;
  });
}

function registerWindowFocusHandlers(): void {
  ipcMain.handle("window-focus:set-keyboard-focus-required", (_event, required: boolean) => {
    mainWindow?.setFocusable(required);
    if (required) {
      mainWindow?.focus();
    }
    return required;
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId("com.mileday.app");
  registerAutoLaunchHandlers();
  registerAuthTokenHandlers();
  registerUiSettingsHandlers();
  registerWindowFocusHandlers();

  createWindow();
  createTray();
  function refitWindow() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      setClampedWindowBounds(mainWindow.getBounds());
      saveCurrentWindowBounds();
    }
  }
  screen.on("display-added", refitWindow);
  screen.on("display-removed", refitWindow);
  screen.on("display-metrics-changed", refitWindow);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      showMainWindow();
    }
  });
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    if (isQuitting) {
      app.quit();
    }
  }
});
