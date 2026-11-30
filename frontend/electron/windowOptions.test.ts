import { describe, expect, it } from "vitest";

import { createMainWindowOptions, fitWindowBounds, resizeWindowBounds } from "./windowOptions";

describe("createMainWindowOptions", () => {
  it("데스크톱 위젯처럼 프레임 없는 비상단 창 옵션을 만든다", () => {
    const options = createMainWindowOptions("C:/app/out/main");

    expect(options).toMatchObject({
      width: 612,
      height: 422,
      minWidth: 420,
      minHeight: 300,
      maxWidth: 980,
      maxHeight: 760,
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      show: false,
    });
    expect(options).not.toHaveProperty("alwaysOnTop");
    expect(options.webPreferences).toMatchObject({
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    });
  });

  it("uses saved window position and size when bounds are provided", () => {
    const options = createMainWindowOptions("C:/app/out/main", {
      x: 120,
      y: 80,
      width: 420,
      height: 300,
    });

    expect(options).toMatchObject({
      x: 120,
      y: 80,
      width: 420,
      height: 300,
    });
  });

  it("clamps saved window size to the widget limits", () => {
    const options = createMainWindowOptions(
      "C:/app/out/main",
      {
        x: 120,
        y: 80,
        width: 1800,
        height: 1200,
      },
      { width: 1920, height: 1080 },
    );

    expect(options).toMatchObject({
      width: 980,
      height: 760,
      maxWidth: 980,
      maxHeight: 760,
    });
  });

  it("sizes the default widget window from the display work area", () => {
    const options = createMainWindowOptions(
      "C:/app/out/main",
      undefined,
      { width: 1920, height: 1080 },
    );

    expect(options).toMatchObject({
      width: 691,
      height: 518,
    });
  });

  it("allows a work area smaller than the standard widget minimum", () => {
    const options = createMainWindowOptions("C:/app/out/main", undefined, { width: 400, height: 280 });

    expect(options).toMatchObject({
      width: 400,
      height: 280,
      minWidth: 400,
      maxWidth: 400,
      minHeight: 280,
      maxHeight: 280,
    });
  });
});

describe("widget work area", () => {
  const leftMonitor = { x: -1280, y: 0, width: 1280, height: 680 };

  it("restores the widget within a monitor with negative coordinates", () => {
    expect(fitWindowBounds({ x: -1300, y: 500, width: 560, height: 400 }, leftMonitor))
      .toEqual({ x: -1280, y: 280, width: 560, height: 400 });
  });

  it("keeps the opposite corner at the same point when resizing reaches the minimum", () => {
    const start = { x: -1100, y: 100, width: 600, height: 450 };

    expect(resizeWindowBounds(start, "nw", 400, 300, leftMonitor))
      .toEqual({ x: -920, y: 250, width: 420, height: 300 });
  });
});
