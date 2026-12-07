import { describe, expect, test } from "vitest";
import { distanceKm, INDIA_CITIES, nearestCity } from "./cities";

describe("nearestCity (R54)", () => {
  test("a point in a city's suburbs finds that city", () => {
    expect(nearestCity({ lat: 26.85, lng: 75.76 })?.en).toBe("Jaipur"); // Mansarovar
    expect(nearestCity({ lat: 22.75, lng: 75.89 })?.en).toBe("Indore"); // Vijay Nagar
    expect(nearestCity({ lat: 19.12, lng: 72.85 })?.en).toBe("Mumbai"); // Andheri
  });

  test("far from every listed city: none, so the person types it", () => {
    expect(nearestCity({ lat: 27.0, lng: 71.0 })).toBeNull(); // the Thar desert
  });

  test("distances are right to a few km", () => {
    expect(distanceKm({ lat: 26.9124, lng: 75.7873 }, { lat: 28.6139, lng: 77.209 })).toBeGreaterThan(230);
    expect(distanceKm({ lat: 26.9124, lng: 75.7873 }, { lat: 28.6139, lng: 77.209 })).toBeLessThan(245);
  });

  test("every city has a Hindi name and a unique English one", () => {
    expect(new Set(INDIA_CITIES.map((c) => c.en)).size).toBe(INDIA_CITIES.length);
    for (const c of INDIA_CITIES) expect(c.hi.length).toBeGreaterThan(0);
  });
});
