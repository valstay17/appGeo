import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from "react";
import { Dimensions, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, { Marker as MapMarker, MapPressEvent } from "react-native-maps";
import { Marker } from "../../domain/entities/Marker";
const { width, height } = Dimensions.get("window");
const BUTTON_HEIGHT = Math.max(40, Math.min(height * 0.07, 60));

interface MapViewComponentProps {
  markers: Marker[];
  addMarker: (marker: Omit<Marker, "id">, photos: string[]) => Promise<void>;
  showUserLocation: boolean;
  toggleUserLocation: () => void;
  onMarkerPress: (marker: Marker) => void;
}

export default function MapViewComponent({
  markers,
  addMarker,
  showUserLocation,
  toggleUserLocation,
  onMarkerPress,
}: MapViewComponentProps) {
  const [adding, setAdding] = useState(false);

  // Solicitud de permisos de ubicación
  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        alert('Permiso de ubicación denegado');
      }
    })();
  }, []);


  const handlePress = async (event: MapPressEvent) => {
    if (adding) {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      await addMarker({
        latitude,
        longitude,
        title: `Marcador`,
        streetNumber: "",
        poste: "",
        lum: "",
        marca: "",
        accion: "",
        observaciones: "",
        fecha: new Date().toISOString()
      }, []);
      setAdding(false);
    }
  };

  //log para ver si makers esta vacio 
  // console.log("Markers en MapViewComponent:", markers); // removed verbose markers log

  // Resumen de depuración y deduplicar marcadores por id (mantener la última ocurrencia)
  // Hacer esto fuera del JSX para mantener simple la lógica de render y evitar expresiones complejas.
  try {
    // eslint-disable-next-line no-console
    console.log('Map markers count', markers.length, markers.map((m, i) => `${i}:${String(m.id)}`).join(', '));
  } catch (e) {
    // ignorar
  }

  const uniqueMarkersMap: Map<string, Marker> = new Map();
    for (const m of markers) {
    try {
      uniqueMarkersMap.set(String(m.id), m);
    } catch (e) {
      // ignorar marcador malformado
    }
  }
  const uniqueMarkers = Array.from(uniqueMarkersMap.values());

  // Mantener una referencia a MapView para poder centrar/ajustar la vista cuando cambien los marcadores
  const mapRef = useRef<any>(null);

  useEffect(() => {
    try {
      if (!mapRef.current) return;
      if (!uniqueMarkers || uniqueMarkers.length === 0) return;

      const coords = uniqueMarkers.map((m) => ({ latitude: Number(m.latitude), longitude: Number(m.longitude) }));
      if (coords.length === 1) {
        const c = coords[0];
  // Centrar el mapa en el marcador SIN cambiar el nivel de zoom actual.
  // Preferir animateCamera (mantiene el zoom), alternativa a animateToCoordinate o animateToRegion.
        try {
          if (mapRef.current && typeof mapRef.current.animateCamera === 'function') {
            mapRef.current.animateCamera({ center: { latitude: c.latitude, longitude: c.longitude } }, { duration: 400 });
          } else if (mapRef.current && typeof mapRef.current.animateToCoordinate === 'function') {
            // Algunas versiones exponen animateToCoordinate
            mapRef.current.animateToCoordinate({ latitude: c.latitude, longitude: c.longitude }, 400);
          } else if (mapRef.current && typeof mapRef.current.animateToRegion === 'function') {
            // Último recurso: animateToRegion con deltas por defecto (mantiene un zoom similar)
            mapRef.current.animateToRegion(
              {
                latitude: c.latitude,
                longitude: c.longitude,
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
              },
              400
            );
          }
        } catch (e) {
          // ignorar
        }
      } else {
        mapRef.current.fitToCoordinates(coords, {
          edgePadding: { top: 100, right: 50, bottom: 150, left: 50 },
          animated: true,
        });
      }
    } catch (e) {
  // ignorar errores de fit/animate en depuración
    }
  }, [uniqueMarkers]);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapView
          style={{ flex: 1 }}
          provider="google"
          ref={mapRef}
          initialRegion={{
            latitude: 19.4326,
            longitude: -99.1332,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          onPress={handlePress}
          showsUserLocation={showUserLocation}
        >
          {uniqueMarkers.map((marker) => {
            let emoji = "⚫";
            switch (marker.lum) {
              case "led_100w":
                emoji = "🔴";
                break;
              case "led_50w":
                emoji = "🟠";
                break;
              case "led_170w":
                emoji = "🟡";
                break;
              case "led_250w":
                emoji = "🟢";
                break;
              case "ov":
                emoji = "🔵";
                break;
              case "otro_tipo":
                emoji = "🟣";
                break;
              default:
                emoji = "⚫";
            }
            // Asegurar que las coordenadas sean números (el backend puede devolver strings)
            // Asegurar que las coordenadas sean números (el backend puede devolver strings)
            const lat = Number((marker as any).latitude);
            const lng = Number((marker as any).longitude);
            // Registro ligero de render para ayudar a depurar qué marcadores se muestran realmente
            try {
              // eslint-disable-next-line no-console
              console.log('Rendering marker', String(marker.id), lat, lng);
            } catch (e) {
              // ignorar
            }
            return (
              <MapMarker
                key={String(marker.id)}
                coordinate={{ latitude: lat, longitude: lng }}
                title={marker.title}
                description={`Toca para ver información - Lat: ${lat?.toFixed?.(4) ?? lat}, Lng: ${lng?.toFixed?.(4) ?? lng}`}
                onPress={() => onMarkerPress(marker)}
              >
                <Text style={{ fontSize: 32 }}>{emoji}</Text>
              </MapMarker>
            );
          })}
        </MapView>
        <View style={styles.buttonContainer}>
          <TouchableOpacity onPress={() => setAdding(true)} style={styles.button}>
            <Text style={styles.buttonText}>
              {adding ? "Toca el mapa" : "Agregar Marcador"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleUserLocation} style={styles.button}>
            <Text style={styles.buttonText}>
              {showUserLocation ? "Ocultar ubicación" : "Mostrar ubicación"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  buttonContainer: {
    position: "absolute",
    bottom: 20,
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: BUTTON_HEIGHT,
  },
  button: {
    backgroundColor: "#9F2241",
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 8,
    elevation: 3,
    marginHorizontal: 5,
    minHeight: BUTTON_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: Math.max(14, Math.min(width * 0.045, 18)),
    textAlign: "center",
  },
});
