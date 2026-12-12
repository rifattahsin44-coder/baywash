import type { StyleSpecification } from "@maplibre/maplibre-react-native";
import {
  baseStyleUrl,
  brandStyle,
  circleRing,
  coverageAreas,
  type LatLng,
} from "@baywash/shared";

export type MapStyle = StyleSpecification | string;
export type MapApi = { flyTo: (p: LatLng, ms?: number) => void };
export type MapCanvasProps = {
  mapStyle: MapStyle;
  initial: { center: LatLng; zoom: number };
  areaId: string | null;
  user: LatLng | null;
  ar: boolean;
  onReady: (api: MapApi) => void;
  onMoveStart: () => void;
  onMoveEnd: (center: LatLng) => void;
  onLoad: () => void;
  onFail: () => void;
};

export const overviewZoom = 10.2;
export const closeZoom = 15.5;
// West, south, east, north: Dubai plus a margin, so nobody gets lost at sea.
export const dubaiBounds: [number, number, number, number] = [
  54.85, 24.75, 55.65, 25.45,
];

// Downloaded once per app session and reused, so the map opens instantly
// the second time. Booking starts this early (see prefetchMapStyle).
export let styleCache: StyleSpecification | null = null;
let styleRequest: Promise<MapStyle> | null = null;
export function prefetchMapStyle() {
  styleRequest ??= fetch(baseStyleUrl)
    .then((r) => (r.ok ? r.json() : Promise.reject(Error(String(r.status)))))
    .then((json: StyleSpecification) => (styleCache = brandStyle(json)))
    .catch(() => {
      // Try again next time; meanwhile use the plain base map.
      styleRequest = null;
      return baseStyleUrl;
    });
  return styleRequest;
}

export const areasGeoJSON: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: coverageAreas.map((a) => ({
    type: "Feature",
    id: a.id,
    properties: { id: a.id },
    geometry: {
      type: "Polygon",
      coordinates: [circleRing(a.longitude, a.latitude, a.radiusKm)],
    },
  })),
};
