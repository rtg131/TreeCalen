/**
 * Native campus map: Apple Maps on iOS through react-native-maps, with the same verified pins as the
 * web map (campus-map.web.tsx). Events are dots, resources are diamonds, the selected pin is ringed.
 * Android would need a Google Maps API key in app.json before this renders there.
 */
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, type Region } from "react-native-maps";

import type { Pin } from "@/components/map-pins";

export type CampusMapProps = { pins: Pin[]; selectedKey: string | null; onSelect: (key: string | null) => void };

const CAMPUS: Region = { latitude: 37.4275, longitude: -122.1697, latitudeDelta: 0.03, longitudeDelta: 0.03 };

export function CampusMap({ pins, selectedKey, onSelect }: CampusMapProps) {
  const map = useRef<MapView>(null);

  // Reveal the selected pin, e.g. one picked from the detail sheet.
  useEffect(() => {
    const p = selectedKey ? pins.find((x) => x.key === selectedKey) : undefined;
    if (p) map.current?.animateCamera({ center: { latitude: p.lat, longitude: p.lng } }, { duration: 300 });
  }, [selectedKey, pins]);

  return (
    <MapView ref={map} testID="campus-map" style={StyleSheet.absoluteFill} initialRegion={CAMPUS} showsPointsOfInterests={false} onPress={() => onSelect(null)}>
      {pins.map((p) => {
        const selected = p.key === selectedKey;
        const size = p.kind === "resource" ? 14 : 12;
        return (
          <Marker
            // A new key when selection changes, so the static marker image is redrawn with its ring.
            key={selected ? `${p.key}:selected` : p.key}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            title={p.kind === "resource" ? `◆ ${p.label}` : p.label}
            tracksViewChanges={false}
            zIndex={selected ? 3 : p.kind === "event" ? 2 : 1}
            onPress={(e) => {
              e.stopPropagation();
              onSelect(p.key);
            }}
          >
            <View style={[styles.pin, { width: size, height: size, backgroundColor: p.color }, p.kind === "resource" ? styles.resource : styles.event, selected && styles.selected]} />
          </Marker>
        );
      })}
    </MapView>
  );
}

const styles = StyleSheet.create({
  pin: { borderWidth: 2, borderColor: "#fff", shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 1.5, shadowOffset: { width: 0, height: 1 } },
  event: { borderRadius: 999 },
  resource: { borderRadius: 2, transform: [{ rotate: "45deg" }] },
  selected: { borderColor: "rgba(140,21,21,0.9)", borderWidth: 3 },
});
