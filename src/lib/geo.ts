export interface GeoPoint {
  lat: number
  lng: number
}

export interface SchoolGeo extends GeoPoint {
  radiusM: number
}

export type GeoStatus = "ok" | "far" | "no_geo"

const EARTH_RADIUS_M = 6_371_000

/** Расстояние между двумя точками по формуле хаверсина, в метрах */
export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h)))
}

/** Координаты школы из env; null, если гео-проверка не настроена */
export function getSchoolGeo(): SchoolGeo | null {
  const lat = parseFloat(process.env.SCHOOL_LAT ?? "")
  const lng = parseFloat(process.env.SCHOOL_LNG ?? "")
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null
  const radiusM = parseInt(process.env.SCHOOL_RADIUS_M ?? "200", 10)
  return { lat, lng, radiusM }
}
