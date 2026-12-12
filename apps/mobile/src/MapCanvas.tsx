import { useEffect, useState } from "react";
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map as MapLibreMap,
  UserLocation,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import { brandColors } from "@baywash/ui";
import {
  areasGeoJSON,
  closeZoom,
  dubaiBounds,
  type MapCanvasProps,
} from "./mapShared";

/** Phones: native MapLibre map (no API key, OpenStreetMap data). */
export function MapCanvas(props: MapCanvasProps) {
  const { mapStyle, initial, areaId, user, ar } = props;
  // Held in state, not a ref, so render code never reads a ref.
  const [camera, setCamera] = useState<CameraRef | null>(null);
  const { onReady } = props;
  useEffect(() => {
    if (!camera) return;
    onReady({
      flyTo: (p, ms = 650) =>
        camera.flyTo({
          center: [p.longitude, p.latitude],
          zoom: closeZoom,
          duration: ms,
        }),
    });
  }, [camera, onReady]);
  return (
    <MapLibreMap
      testID="parking-map"
      style={{ flex: 1 }}
      mapStyle={mapStyle}
      touchRotate={false}
      touchPitch={false}
      compass={false}
      logo={false}
      attribution
      attributionPosition={
        ar ? { bottom: 28, right: 12 } : { bottom: 28, left: 12 }
      }
      onDidFailLoadingMap={props.onFail}
      onDidFinishLoadingMap={props.onLoad}
      onRegionIsChanging={props.onMoveStart}
      onRegionDidChange={(event) => {
        const [longitude, latitude] = event.nativeEvent.center;
        props.onMoveEnd({ latitude, longitude });
      }}
    >
      <Camera
        ref={setCamera}
        initialViewState={{
          center: [initial.center.longitude, initial.center.latitude],
          zoom: initial.zoom,
        }}
        minZoom={9}
        maxZoom={19}
        maxBounds={dubaiBounds}
      />
      {user ? <UserLocation animated accuracy /> : null}
      <GeoJSONSource id="areas" data={areasGeoJSON}>
        <Layer
          type="fill"
          id="areas-fill"
          source="areas"
          paint={{ "fill-color": brandColors.tidal, "fill-opacity": 0.12 }}
        />
        <Layer
          type="line"
          id="areas-line"
          source="areas"
          paint={{
            "line-color": brandColors.tidal,
            "line-width": 1.5,
            "line-opacity": 0.7,
          }}
        />
        <Layer
          type="line"
          id="areas-current"
          source="areas"
          filter={["==", ["get", "id"], areaId ?? ""]}
          paint={{ "line-color": brandColors.petrol, "line-width": 3 }}
        />
      </GeoJSONSource>
    </MapLibreMap>
  );
}
