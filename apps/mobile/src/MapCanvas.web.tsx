import { useEffect, useRef, useState, type Ref } from "react";
import { View } from "react-native";
import type * as MapLibreGL from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { brandColors } from "@baywash/ui";
import {
  areasGeoJSON,
  closeZoom,
  dubaiBounds,
  type MapCanvasProps,
} from "./mapShared";

let loaded: typeof MapLibreGL | null = null;

/** Browsers: the same map with maplibre-gl (WebGL), same look and gestures. */
export function MapCanvas(props: MapCanvasProps) {
  // On the web a View is a <div>; the map draws into it.
  const host = useRef<unknown>(null);
  const map = useRef<MapLibreGL.Map | null>(null);
  const userDot = useRef<MapLibreGL.Marker | null>(null);
  // Latest callbacks, so the map is created once and never rebuilt.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  // The map library (about 1 MB) loads only when a map is opened, so the
  // rest of the app starts fast.
  const [lib, setLib] = useState<typeof MapLibreGL | null>(loaded);
  useEffect(() => {
    if (lib) return;
    let active = true;
    void import("maplibre-gl").then(
      (mod) => {
        loaded = (mod as { default?: typeof MapLibreGL }).default ?? mod;
        // The map's background worker is served as its own file (copied into
        // the site by scripts/web/finalize.mjs); bundlers can't locate it.
        loaded.setWorkerUrl("/vendor/maplibre-gl-worker.js");
        if (active) setLib(loaded);
      },
      () => active && latest.current.onFail(),
    );
    return () => {
      active = false;
    };
  }, [lib]);

  useEffect(() => {
    const container = host.current as unknown as HTMLElement | null;
    if (!container || !lib) return;
    const maplibregl = lib;
    const { mapStyle, initial, ar } = latest.current;
    const m = new maplibregl.Map({
      container,
      style: mapStyle as MapLibreGL.StyleSpecification | string,
      center: [initial.center.longitude, initial.center.latitude],
      zoom: initial.zoom,
      minZoom: 9,
      maxZoom: 19,
      maxBounds: [
        [dubaiBounds[0], dubaiBounds[1]],
        [dubaiBounds[2], dubaiBounds[3]],
      ],
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
      // Smooth on phones: cap pixel density and skip anti-aliasing work.
      pixelRatio: Math.min(globalThis.devicePixelRatio || 1, 2),
      fadeDuration: 150,
    });
    m.touchZoomRotate.disableRotation();
    m.keyboard.disable();
    m.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      ar ? "bottom-right" : "bottom-left",
    );
    m.on("load", () => {
      m.addSource("areas", { type: "geojson", data: areasGeoJSON });
      m.addLayer({
        id: "areas-fill",
        type: "fill",
        source: "areas",
        paint: { "fill-color": brandColors.tidal, "fill-opacity": 0.12 },
      });
      m.addLayer({
        id: "areas-line",
        type: "line",
        source: "areas",
        paint: {
          "line-color": brandColors.tidal,
          "line-width": 1.5,
          "line-opacity": 0.7,
        },
      });
      m.addLayer({
        id: "areas-current",
        type: "line",
        source: "areas",
        filter: ["==", ["get", "id"], latest.current.areaId ?? ""],
        paint: { "line-color": brandColors.petrol, "line-width": 3 },
      });
      latest.current.onLoad();
    });
    m.on("error", (e: { error?: unknown }) => {
      // Only a failed style or tile fetch means "no map"; ignore the rest.
      if (!m.isStyleLoaded() && /fetch|network|style/i.test(String(e.error)))
        latest.current.onFail();
    });
    m.on("movestart", () => latest.current.onMoveStart());
    m.on("moveend", () => {
      const c = m.getCenter();
      latest.current.onMoveEnd({ latitude: c.lat, longitude: c.lng });
    });
    map.current = m;
    latest.current.onReady({
      flyTo: (p, ms = 650) =>
        m.flyTo({
          center: [p.longitude, p.latitude],
          zoom: closeZoom,
          duration: ms,
          essential: true,
        }),
    });
    // The Home Screen app can change size (rotation, keyboard).
    const resize = () => m.resize();
    globalThis.addEventListener("resize", resize);
    return () => {
      globalThis.removeEventListener("resize", resize);
      m.remove();
      map.current = null;
    };
  }, [lib]);

  // Outline the service area under the pin.
  useEffect(() => {
    const m = map.current;
    if (m?.getLayer("areas-current"))
      m.setFilter("areas-current", ["==", ["get", "id"], props.areaId ?? ""]);
  }, [props.areaId]);

  // Blue "you are here" dot.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!props.user) {
      userDot.current?.remove();
      userDot.current = null;
      return;
    }
    if (!userDot.current && lib) {
      const el = document.createElement("div");
      el.style.cssText =
        "width:16px;height:16px;border-radius:50%;background:#2F80ED;" +
        "border:3px solid #fff;box-shadow:0 0 0 6px rgba(47,128,237,.18)";
      userDot.current = new lib.Marker({ element: el });
    }
    userDot.current
      ?.setLngLat([props.user.longitude, props.user.latitude])
      .addTo(m);
  }, [props.user, lib]);

  return (
    <View ref={host as Ref<never>} testID="parking-map" style={{ flex: 1 }} />
  );
}
