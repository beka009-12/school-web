export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface SchoolGeo extends GeoPoint {
  radiusM: number;
}

export type GeoStatus = "ok" | "far" | "no_geo";

const EARTH_RADIUS_M = 6_371_000;
export const MAX_GEO_ACCURACY_BUFFER_M = 100;

/** Расстояние между двумя точками по формуле хаверсина, в метрах */
export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h)));
}

export function getSchoolGeo(): SchoolGeo {
  return {
    lat: env.SCHOOL_LAT,
    lng: env.SCHOOL_LNG,
    radiusM: env.SCHOOL_RADIUS_M,
  };
}

export interface GeoReading extends GeoPoint {
  accuracy?: number | null;
}

export interface GeoEvaluation {
  status: GeoStatus;
  distanceM: number | null;
}

/** Оценка положения относительно школы с учётом погрешности GPS (accuracy как буфер) */
export function evaluateGeo(
  userGeo: GeoReading | null,
  school: SchoolGeo,
): GeoEvaluation {
  if (!userGeo) return { status: "no_geo", distanceM: null };

  if (
    !Number.isFinite(userGeo.lat) ||
    !Number.isFinite(userGeo.lng) ||
    (userGeo.accuracy !== null &&
      userGeo.accuracy !== undefined &&
      (!Number.isFinite(userGeo.accuracy) || userGeo.accuracy < 0))
  ) {
    return { status: "no_geo", distanceM: null };
  }

  const distanceM = distanceMeters(userGeo, school);
  const accuracyBuffer = Math.min(
    userGeo.accuracy ?? 0,
    MAX_GEO_ACCURACY_BUFFER_M,
  );
  const effectiveDistanceM = Math.max(0, distanceM - accuracyBuffer);
  return {
    status: effectiveDistanceM <= school.radiusM ? "ok" : "far",
    distanceM,
  };
}
import { env } from "./env";
