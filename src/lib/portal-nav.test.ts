import { describe, expect, it } from "vitest";
import { getSettingsHref } from "./portal-nav";

describe("getSettingsHref", () => {
  it("returns /admin/settings for organiser", () => {
    expect(getSettingsHref("organiser")).toBe("/admin/settings");
  });

  it("returns /participant/dashboard#settings for participant", () => {
    expect(getSettingsHref("participant")).toBe(
      "/participant/dashboard#settings"
    );
  });

  it("returns null for volunteer and judge where no settings route exists", () => {
    expect(getSettingsHref("volunteer")).toBeNull();
    expect(getSettingsHref("judge")).toBeNull();
  });
});
