import React, { useState } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Marker } from "../../domain/entities/Marker";
import MapViewComponent from "./MapViewComponent";
import MarkerModal from "./MarkerModal";

interface MapScreenProps {
  markers: Marker[];
  addMarker: (marker: Omit<Marker, "id">, photos: string[]) => Promise<void>;
  updateMarker: (marker: Marker, photos: string[]) => Promise<void>;
  removeMarker: (id: string | number) => Promise<void>;
  loading: boolean;
  showUserLocation: boolean;
  toggleUserLocation: () => void;
}

export default function MapScreen(props: MapScreenProps) {
  // console.log("Props en MapScreen:", props)
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedMarker, setSelectedMarker] = useState<Marker | null>(null);

  const openModal = (marker: Marker) => {
    setSelectedMarker(marker);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedMarker(null);
  };

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          
          <MapViewComponent
            {...props}
            onMarkerPress={openModal}
            showUserLocation={props.showUserLocation}
            toggleUserLocation={props.toggleUserLocation}
          />
          <MarkerModal
            visible={modalVisible}
            marker={selectedMarker}
            onClose={closeModal}
            updateMarker={props.updateMarker}
            removeMarker={props.removeMarker}
          />
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
