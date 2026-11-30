import type { BrowserWindowConstructorOptions, Rectangle } from "electron";
import { join } from "node:path";
import type { ResizeDirection } from "../src/types/windowResize";

export const WINDOW_SIZE_LIMITS = {
  minWidth: 420,
  minHeight: 300,
  maxWidth: 980,
  maxHeight: 760,
} as const;

export function createMainWindowOptions(
  baseDir: string,
  windowBounds?: { x?: number; y?: number; width: number; height: number },
  workAreaSize?: { width: number; height: number },
): BrowserWindowConstructorOptions {
  const defaultBounds = getDefaultWindowBounds(workAreaSize);
  const limits = getWindowSizeLimits(workAreaSize);
  return {
    ...(windowBounds?.x !== undefined ? { x: windowBounds.x } : {}),
    ...(windowBounds?.y !== undefined ? { y: windowBounds.y } : {}),
    width: clamp(windowBounds?.width ?? defaultBounds.width, limits.minWidth, limits.maxWidth),
    height: clamp(windowBounds?.height ?? defaultBounds.height, limits.minHeight, limits.maxHeight),
    ...limits,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    show: false,
    title: "MileDay",
    backgroundColor: "#F7F8FA",
    webPreferences: {
      preload: join(baseDir, "../preload/preload.mjs"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  };
}

function getDefaultWindowBounds(workAreaSize?: { width: number; height: number }) {
  if (!workAreaSize) {
    return { width: 612, height: 422 };
  }

  return {
    width: clamp(Math.round(workAreaSize.width * 0.36), 560, 760),
    height: clamp(Math.round(workAreaSize.height * 0.48), 422, 640),
  };
}

export function getWindowSizeLimits(workAreaSize?: { width: number; height: number }) {
  const maxWidth = Math.min(workAreaSize?.width ?? WINDOW_SIZE_LIMITS.maxWidth, WINDOW_SIZE_LIMITS.maxWidth);
  const maxHeight = Math.min(workAreaSize?.height ?? WINDOW_SIZE_LIMITS.maxHeight, WINDOW_SIZE_LIMITS.maxHeight);
  return {
    minWidth: Math.min(WINDOW_SIZE_LIMITS.minWidth, maxWidth),
    minHeight: Math.min(WINDOW_SIZE_LIMITS.minHeight, maxHeight),
    maxWidth,
    maxHeight,
  };
}

export function fitWindowBounds(bounds: Rectangle, workArea: Rectangle): Rectangle {
  const limits = getWindowSizeLimits(workArea);
  const width = clamp(bounds.width, limits.minWidth, limits.maxWidth);
  const height = clamp(bounds.height, limits.minHeight, limits.maxHeight);
  return {
    x: clamp(bounds.x, workArea.x, workArea.x + workArea.width - width),
    y: clamp(bounds.y, workArea.y, workArea.y + workArea.height - height),
    width,
    height,
  };
}

export function resizeWindowBounds(
  start: Rectangle,
  direction: ResizeDirection,
  dx: number,
  dy: number,
  workArea: Rectangle,
): Rectangle {
  const limits = getWindowSizeLimits(workArea);
  const fromLeft = direction.includes("w");
  const fromTop = direction.includes("n");
  const width = clamp(start.width + (fromLeft ? -dx : direction.includes("e") ? dx : 0), limits.minWidth, limits.maxWidth);
  const height = clamp(start.height + (fromTop ? -dy : direction.includes("s") ? dy : 0), limits.minHeight, limits.maxHeight);
  return fitWindowBounds({
    x: fromLeft ? start.x + start.width - width : start.x,
    y: fromTop ? start.y + start.height - height : start.y,
    width,
    height,
  }, workArea);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
