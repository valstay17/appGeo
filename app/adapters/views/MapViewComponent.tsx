import * as Location from 'expo-location';
import React, { useEffect, useState } from "react";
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
  console.log("Markers en MapViewComponent:", markers);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapView
          style={{ flex: 1 }}
          provider="google"
          initialRegion={{
            latitude: 19.4326,
            longitude: -99.1332,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          onPress={handlePress}
          showsUserLocation={showUserLocation}
        >
          {markers.map((marker) => {
            let emoji = "⭐";
            switch (marker.lum) {
              case "led_100w":
                emoji = "💡";
                break;
              case "led_50w":
                emoji = "🔆";
                break;
              case "led_170w":
                emoji = "✨";
                break;
              case "led_250w":
                emoji = "🔦";
                break;
              case "ov":
                emoji = "🌙";
                break;
              case "otro_tipo":
                emoji = "⭐";
                break;
              default:
                emoji = "⭐";
            }
            return (
              <MapMarker
                key={marker.id}
                coordinate={marker}
                title={marker.title}
                description={`Toca para ver información - Lat: ${marker.latitude.toFixed(4)}, Lng: ${marker.longitude.toFixed(4)}`}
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
