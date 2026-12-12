import { describe, expect, it } from "vitest";
import {
  CAMPUS_CENTER,
  CAMPUS_VENUES,
  getGoogleMapsDirectionsUrl,
  getVenueScheduleForDay,
  venueMatchesDay,
} from "./campus-venues";

describe("campus-venues", () => {
  it("keeps all campus venues within RSET campus bounds", () => {
    expect(CAMPUS_CENTER.lat).toBeCloseTo(9.992917, 5);
    expect(CAMPUS_CENTER.lng).toBeCloseTo(76.358883, 5);

    for (const venue of CAMPUS_VENUES) {
      expect(venue.lat).toBeGreaterThan(9.991);
      expect(venue.lat).toBeLessThan(9.995);
      expect(venue.lng).toBeGreaterThan(76.356);
      expect(venue.lng).toBeLessThan(76.362);
    }
  });

  it("unifies all AI Career Carnival stalls under New Canteen / SAC", () => {
    const hubs = CAMPUS_VENUES.filter((v) => v.isCarnivalHub);
    expect(hubs).toHaveLength(1);
    expect(hubs[0].id).toBe("new-canteen");
    expect(hubs[0].osmBuilding).toMatch(/Rajagiri College Canteen/i);
  });

  it("filters venues and schedules accurately by day", () => {
    const football = CAMPUS_VENUES.find((v) => v.id === "football-ground")!;
    expect(venueMatchesDay(football, "all")).toBe(true);
    expect(venueMatchesDay(football, "Saturday")).toBe(true);
    expect(venueMatchesDay(football, "Friday")).toBe(false);
    expect(getVenueScheduleForDay(football, "Saturday")).toHaveLength(1);
    expect(getVenueScheduleForDay(football, "Sunday")).toHaveLength(0);

    const oldCanteen = CAMPUS_VENUES.find((v) => v.id === "old-canteen")!;
    expect(venueMatchesDay(oldCanteen, "Friday")).toBe(true);
    expect(venueMatchesDay(oldCanteen, "Saturday")).toBe(true);
    expect(venueMatchesDay(oldCanteen, "Sunday")).toBe(true);

    const pgBlock = CAMPUS_VENUES.find((v) => v.id === "pg-block")!;
    expect(getVenueScheduleForDay(pgBlock, "Friday").length).toBeGreaterThanOrEqual(3);
    expect(getVenueScheduleForDay(pgBlock, "Saturday").length).toBeGreaterThanOrEqual(2);
    expect(getVenueScheduleForDay(pgBlock, "Sunday").length).toBeGreaterThanOrEqual(1);
  });

  it("builds Google Maps coordinate direction links", () => {
    expect(getGoogleMapsDirectionsUrl(9.992853, 76.357906)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=9.992853,76.357906"
    );
  });
});
