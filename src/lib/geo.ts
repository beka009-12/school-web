export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface SchoolGeo extends GeoPoint {
  radiusM: number;
}

export type GeoStatus = "ok" | "far" | "no_geo";

const EARTH_RADIUS_M = 6_371_000;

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

/** Координаты школы из env; null, если гео-проверка не настроена или некорректна */
export function getSchoolGeo(): SchoolGeo | null {
  const lat = parseFloat(process.env.SCHOOL_LAT ?? "");
  const lng = parseFloat(process.env.SCHOOL_LNG ?? "");

  // Проверяем на NaN и на валидность географических диапазонов
  if (Number.isNaN(lat) || lat < -90 || lat > 90) return null;
  if (Number.isNaN(lng) || lng < -180 || lng > 180) return null;

  // Исключаем ложные координаты 0.0, если они не предполагаются архитектурой
  if (lat === 0 && lng === 0) return null;

  // Защищаем радиус от NaN, если в env передана строка-ошибка
  let radiusM = parseInt(process.env.SCHOOL_RADIUS_M ?? "", 10);
  if (Number.isNaN(radiusM) || radiusM <= 0) {
    radiusM = 200; // безопасный дефолт
  }

  return { lat, lng, radiusM };
}

/** Функция для определения статуса (пример использования) */
export function checkGeoStatus(
  userGeo: GeoPoint | null,
  schoolGeo: SchoolGeo | null,
): GeoStatus {
  if (!schoolGeo) return "no_geo";
  if (!userGeo) return "far"; // или отдельный статус типа "no_user_geo"

  const dist = distanceMeters(userGeo, schoolGeo);
  return dist <= schoolGeo.radiusM ? "ok" : "far";
}
