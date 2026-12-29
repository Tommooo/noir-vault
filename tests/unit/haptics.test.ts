import { afterEach, describe, expect, it, vi } from "vitest";
import { haptic } from "../../src/lib/haptics";

describe("haptics helper", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("never throws when the Vibration API is missing", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0", platform: "Linux", maxTouchPoints: 0 });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    expect(() => haptic("tick")).not.toThrow();
    expect(() => haptic("unlock", true)).not.toThrow();
    expect(() => haptic("select", true)).not.toThrow();
  });

  it("uses short vibrate patterns when the API exists", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android", platform: "Linux", maxTouchPoints: 1 });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    vi.spyOn(performance, "now").mockReturnValueOnce(100).mockReturnValueOnce(200).mockReturnValueOnce(300);
    haptic("tick");
    haptic("unlock", true);
    haptic("select", true);
    expect(vibrate).toHaveBeenNthCalledWith(1, 10);
    expect(vibrate).toHaveBeenNthCalledWith(2, [12, 40, 18]);
    expect(vibrate).toHaveBeenNthCalledWith(3, 15);
  });

  it("stays silent when reduced motion is requested", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android", platform: "Linux", maxTouchPoints: 1 });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: true }),
    });
    haptic("select", true);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
