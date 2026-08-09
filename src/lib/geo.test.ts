import { test, expect } from "bun:test";
import { evaluateGeo, type SchoolGeo } from "./geo";

const school: SchoolGeo = { lat: 40.203969, lng: 71.684929, radiusM: 200 };

test("inside radius → ok", () => {
  const r = evaluateGeo({ lat: 40.203969, lng: 71.684929 }, school);
  expect(r.status).toBe("ok");
  expect(r.distanceM).toBe(0);
});

test("outside radius, no accuracy → far", () => {
  // ~1.1 km north of the school
  const r = evaluateGeo({ lat: 40.213969, lng: 71.684929 }, school);
  expect(r.status).toBe("far");
});

test("outside radius but within accuracy buffer → ok", () => {
  // ~300 m north: far without buffer, ok once accuracy 200 is subtracted
  const bare = evaluateGeo({ lat: 40.206669, lng: 71.684929 }, school);
  expect(bare.status).toBe("far");
  const buffered = evaluateGeo(
    { lat: 40.206669, lng: 71.684929, accuracy: 200 },
    school,
  );
  expect(buffered.status).toBe("ok");
});

test("clearly outside even with buffer → far", () => {
  const r = evaluateGeo(
    { lat: 40.213969, lng: 71.684929, accuracy: 200 },
    school,
  );
  expect(r.status).toBe("far");
});

test("null user geo → no_geo", () => {
  const r = evaluateGeo(null, school);
  expect(r.status).toBe("no_geo");
  expect(r.distanceM).toBeNull();
});
