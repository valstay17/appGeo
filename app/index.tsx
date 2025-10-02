import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from "react";
import { Alert, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Dropdown } from 'react-native-element-dropdown';
import 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import MapView, { MapPressEvent, Marker } from "react-native-maps";
import { Modalize } from 'react-native-modalize';
import { useMarkers } from "./context/MarkersContext";

// Subir imagen a Cloudinary y obtener la URL pública
async function uploadImageToCloudinary(uri: string): Promise<string> {
  const data = new FormData();
  data.append('file', {
    uri,
    type: 'image/jpeg',
    name: 'photo.jpg'
  } as any);
  data.append('upload_preset', 'ml_default');
  const res = await fetch('https://api.cloudinary.com/v1_1/dot8nmj6m/image/upload', {
    method: 'POST',
    body: data
  });
  const result = await res.json();
  return result.secure_url;
}

// Tipo para los marcadores
type MarcadorType = {
  id: number;
  latitude: number;
  longitude: number;
  title: string;
  photos?: string[];
  streetNumber?: string;
  poste?: string;
  lum?: string;
  marca?: string;
  accion?: string;
  observaciones?: string;
  fecha: string;
};

import { useEffect } from "react";

export default function App() {
  // Usa el contexto global de marcadores
  const { markers, setMarkers } = useMarkers(); // markers: MarcadorType[]

  // Consultar los marcadores guardados al iniciar la app
  useEffect(() => {
    const fetchMarkers = async () => {
      try {
        const response = await fetch("http://10.0.2.2:3000/marcadores");
        if (response.ok) {
          const data = await response.json();
          // Si photos es un string, conviértelo a arreglo
          const parsedMarkers = data.map((m: any) => ({
            ...m,
            photos: m.photos ? JSON.parse(m.photos) : []
          }));
          setMarkers(parsedMarkers);
        }
      } catch (error) {
        console.error("Error al consultar los marcadores:", error);
      }
    };
    fetchMarkers();
  }, [setMarkers]);
  const [isAddingMarker, setIsAddingMarker] = useState(false);
  const [nextId, setNextId] = useState(1);
  const [selectedMarker, setSelectedMarker] = useState<{
    id: number;
    latitude: number;
    longitude: number;
    title: string;
    photos?: string[];
    category?: string;
    streetNumber?: string;
    poste?: string;
    lum?: string;
    marca?: string;
    accion?: string;
    observaciones?: string;
    fecha : string;
  } | null>(null);
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editStreetNumber, setEditStreetNumber] = useState("");
  const [editObservaciones, setEditObservaciones] = useState("");
  const [showUserLocation, setShowUserLocation] = useState(false);
  const [otherCategory, setOtherCategory] = useState("");
  const [otherLum, setOtherLum] = useState("");
  const [otherMarca, setOtherMarca] = useState("");

  const modalizeRef = useRef<Modalize>(null);

  const handlePress = async (event: MapPressEvent) => {
    if (isAddingMarker) {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      // Subir fotos seleccionadas a Cloudinary antes de guardar
      let photoUrls: string[] = [];
      if (selectedPhotos.length > 0) {
        for (const uri of selectedPhotos) {
          try {
            const url = await uploadImageToCloudinary(uri);
            photoUrls.push(url);
          } catch (e) {
            console.error("Error al subir foto a Cloudinary:", e);
          }
        }
      }
      const nuevoMarcador = {
        id: nextId,
        latitude,
        longitude,
        title: `Marcador ${nextId}`,
        photos: photoUrls,
        streetNumber: "",
        poste: "",
        lum: "",
        marca: "",
        accion: "",
        observaciones: "",
        fecha : new Date().toISOString()
      };
      setMarkers([...markers, nuevoMarcador]);
      setNextId(nextId + 1);
      setIsAddingMarker(false);
      try {
        await fetch("http://10.0.2.2:3000/marcadores", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            latitude: nuevoMarcador.latitude,
            longitude: nuevoMarcador.longitude,
            title: nuevoMarcador.title,
            photos: nuevoMarcador.photos,
            streetNumber: nuevoMarcador.streetNumber,
            poste: nuevoMarcador.poste,
            lum: nuevoMarcador.lum,
            marca: nuevoMarcador.marca,
            accion: nuevoMarcador.accion,
            observaciones: nuevoMarcador.observaciones,
            fecha: nuevoMarcador.fecha
          })
        });
      } catch (error) {
        console.error("Error al guardar el marcador en el backend:", error);
      }
    }
  };

  const enableAddMarker = () => {
    setIsAddingMarker(true);
  };

  const showMarkerInfo = (
    marker: {
      id: number;
      latitude: number;
      longitude: number;
      title: string;
      photos?: string[];
      category?: string;
      streetNumber?: string;
      poste?: string;
      lum?: string;
      marca?: string;
      accion?: string;
      observaciones?: string;
      fecha : string;
    }
  ) => {
    setSelectedMarker(marker);
    setEditTitle(marker.title);
    setSelectedPhotos(marker.photos || []);
    setEditStreetNumber(marker.streetNumber || "");
    setEditObservaciones(marker.observaciones || "");
    setOtherCategory(marker.poste === 'otro_tipo' ? "" : "");
    setOtherLum(marker.lum === 'otro_tipo' ? "" : "");
    setOtherMarca(marker.marca === 'otro_tipo' ? "" : "");
    if (modalizeRef.current) {
      modalizeRef.current.open();
    }
  };

  const removeMarker = (markerId: number) => {
    setMarkers(markers.filter((marker: MarcadorType) => marker.id !== markerId));
    setModalVisible(false);
    setSelectedMarker(null);
  };

  // Al actualizar el marcador, guarda el valor de otherCategory si corresponde
  const updateMarkerTitle = async () => {
    if (selectedMarker) {
      // Subir nuevas fotos a Cloudinary antes de guardar
      let photoUrls: string[] = [];
      if (selectedPhotos.length > 0) {
        for (const uri of selectedPhotos) {
          // Si la foto ya es una URL de Cloudinary, no la subas de nuevo
          if (uri.startsWith('https://res.cloudinary.com/')) {
            photoUrls.push(uri);
          } else {
            try {
              const url = await uploadImageToCloudinary(uri);
              photoUrls.push(url);
            } catch (e) {
              console.error("Error al subir foto a Cloudinary:", e);
            }
          }
        }
      }
      setMarkers(markers.map((marker: MarcadorType) =>
        marker.id === selectedMarker.id
          ? {
              ...marker,
              title: editTitle,
              photos: photoUrls,
              streetNumber: editStreetNumber,
              observaciones: editObservaciones,
              poste: selectedMarker.poste === 'otro_tipo' && otherCategory ? otherCategory : selectedMarker.poste,
              lum: selectedMarker.lum === 'otro_tipo' && otherLum ? otherLum : selectedMarker.lum,
              marca: selectedMarker.marca === 'otro_tipo' && otherMarca ? otherMarca : selectedMarker.marca,
              accion: selectedMarker.accion,
              fecha: selectedMarker.fecha
            }
          : marker
      ));

      // Envía los datos editados al backend
      try {
        const response = await fetch(`http://10.0.2.2:3000/marcadores/${selectedMarker.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: selectedMarker.latitude,
            longitude: selectedMarker.longitude,
            title: editTitle,
            photos: photoUrls,
            streetNumber: editStreetNumber,
            poste: selectedMarker.poste === 'otro_tipo' && otherCategory ? otherCategory : selectedMarker.poste,
            lum: selectedMarker.lum === 'otro_tipo' && otherLum ? otherLum : selectedMarker.lum,
            marca: selectedMarker.marca === 'otro_tipo' && otherMarca ? otherMarca : selectedMarker.marca,
            accion: selectedMarker.accion,
            observaciones: editObservaciones,
            fecha: selectedMarker.fecha
          })
        });
        if (response.ok) {
          Alert.alert("Marcador actualizado", "Los datos se guardaron correctamente.");
        } else {
          Alert.alert("Error", "No se pudo actualizar el marcador en el backend.");
        }
      } catch (error) {
        console.error("Error al actualizar el marcador en el backend:", error);
        Alert.alert("Error", "No se pudo conectar con el backend.");
      }

      setModalVisible(false);
      setSelectedMarker(null);
      setSelectedPhotos([]);
      setOtherCategory("");
      setOtherLum("");
      setOtherMarca("");
      setEditStreetNumber("");
      setEditObservaciones("");
    }
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedMarker(null);
    setSelectedPhotos([]);
  };

  const toggleUserLocation = () => {
    setShowUserLocation(!showUserLocation);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <MapView
          style={styles.map}
          provider="google"
          initialRegion={{
            latitude: 19.4326, // CDMX
            longitude: -99.1332,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          onPress={handlePress} //  El usuario toca el mapa
          scrollEnabled={true}
          zoomEnabled={true}
          rotateEnabled={true}
          pitchEnabled={true}
          showsUserLocation={showUserLocation}
          followsUserLocation={false}
          showsMyLocationButton={false}
        >
          {markers.map((marker: MarcadorType) => {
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
              <Marker
                key={marker.id}
                coordinate={marker}
                title={marker.title}
                description={`Toca para ver información - Lat: ${marker.latitude.toFixed(4)}, Lng: ${marker.longitude.toFixed(4)}`}
                onPress={() => showMarkerInfo(marker)}
              >
                <Text style={{ fontSize: 32 }}>{emoji}</Text>
              </Marker>
            );
          })}
        </MapView>
        <View style={styles.buttonContainer}>
          <TouchableOpacity onPress={enableAddMarker} style={styles.updateButton}>
            <Text style={styles.buttonText}>{isAddingMarker ? "Toca el mapa para agregar" : "Agregar Marcador"}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleUserLocation} style={styles.updateButton}>
            <Text style={styles.buttonText}>{showUserLocation ? "Ocultar Mi Ubicación" : "Mostrar Mi Ubicación"}</Text>
          </TouchableOpacity>
        </View>
      <Modalize ref={modalizeRef} adjustToContentHeight>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Información del Marcador</Text>
          {selectedMarker && (
            <>
              <Text style={styles.coordinatesText}>
                Coordenadas: {selectedMarker.latitude.toFixed(6)}, {selectedMarker.longitude.toFixed(6)}
              </Text>
              <Text style={styles.inputLabel}>
                Fecha de creación: {selectedMarker?.fecha ? new Date(selectedMarker.fecha).toLocaleString() : ""}
              </Text>
              <Text style={styles.inputLabel}>Título del marcador:</Text>
              <TextInput
                style={styles.textInput}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Ingresa el título del marcador"
              />
              <Text style={styles.inputLabel}>No. de calle:</Text>
              <TextInput
                style={styles.textInput}
                value={editStreetNumber}
                onChangeText={setEditStreetNumber}
                placeholder="Ingresa el número de calle"
              />
              <Text style={styles.inputLabel}>Poste:</Text>
              <Dropdown
                style={{ width: '100%', marginBottom: 20 }}
                data={[
                  { label: 'Concreto', value: 'concreto' },
                  { label: 'Metalico', value: 'metalico' },
                  { label: 'Madera', value: 'madera' },
                  { label: '5 metros', value: '5_metros' },
                  { label: 'Cerillo', value: 'cerillo'},
                  { label: 'Poste nuevo', value: 'poste_nuevo' },
                  { label: 'Otro tipo', value: 'otro_tipo'}
                ]}
                labelField="label"
                valueField="value"
                placeholder="Seleccione un poste"
                value={selectedMarker?.poste || ''}
                onChange={item => {
                  if (selectedMarker) {
                    setSelectedMarker({ ...selectedMarker, poste: item.value });
                    if (item.value === 'otro_tipo') setOtherCategory("");
                  }
                }}
              />
              {selectedMarker?.poste === 'otro_tipo' && (
                <TextInput
                  style={styles.textInput}
                  value={otherCategory}
                  onChangeText={setOtherCategory}
                  placeholder="Especifica el tipo de poste"
                />
                )}
              <Text style={styles.inputLabel}>Tipo de lum:</Text>
              <Dropdown
                style={{ width: '100%', marginBottom: 20 }}
                data={[
                  { label: 'LED 100 W', value: 'led_100w' },
                  { label: 'LED 50 W', value: 'led_50w' },
                  { label: 'LED 170 W', value: 'led_170w' },
                  { label: 'LED 250 W', value: 'led_250w' },
                  { label: 'OV', value: 'ov' },
                  { label: 'Otro tipo', value: 'otro_tipo' }
                ]}
                labelField="label"
                valueField="value"
                placeholder="Seleccione un tipo de lum"
                value={selectedMarker?.lum || ''}
                onChange={item => {
                  if (selectedMarker) {
                    setSelectedMarker({ ...selectedMarker, lum: item.value });
                    if (item.value === 'otro_tipo') setOtherLum("");
                  }
                }}
              />
              {selectedMarker?.lum === 'otro_tipo' && (
                <TextInput
                  style={styles.textInput}
                  value={otherLum}
                  onChangeText={setOtherLum}
                  placeholder="Especifica el tipo de lum"
                />
                )}
              <Text style={styles.inputLabel}>Tipo de marca:</Text>
              <Dropdown
                style={{ width: '100%', marginBottom: 20 }}
                data={[
                  { label: 'ISB', value: 'isb' },
                  { label: 'MD', value: 'md' },
                  { label: 'MR', value: 'mr' },
                  { label: 'Otro tipo', value: 'otro_tipo' }
                ]}
                labelField="label"
                valueField="value"
                placeholder="Seleccione un tipo de marca"
                value={selectedMarker?.marca || ''}
                onChange={item => {
                  if (selectedMarker) {
                    setSelectedMarker({ ...selectedMarker, marca: item.value });
                    if (item.value === 'otro_tipo') setOtherMarca("");
                  }
                }}
              />
              {selectedMarker?.marca === 'otro_tipo' && (
                <TextInput
                  style={styles.textInput}
                  value={otherMarca}
                  onChangeText={setOtherMarca}
                  placeholder="Especifica el tipo de marca"
                />
                )}
              <Text style={styles.inputLabel}>Acción:</Text>
              <Dropdown
                style={{ width: '100%', marginBottom: 20 }}
                data={[
                  { label: 'Sustitución', value: 'sustitucion' },
                  { label: 'Colocación', value: 'colocacion' },
                  { label: 'Adosada', value: 'adosada' },
                  { label: 'Retiro', value: 'retiro' }
                ]}
                labelField="label"
                valueField="value"
                placeholder="Selecciona la acción realizada"
                value={selectedMarker.accion || ''}
                onChange={item => {
                  if (selectedMarker) {
                    setSelectedMarker({ ...selectedMarker, accion: item.value });
                  }
                }}
              />
              <Text style={styles.inputLabel}>Observaciones:</Text>
              <TextInput
                style={styles.textInput}
                value={editObservaciones}
                onChangeText={setEditObservaciones}
                placeholder="Ingrese las observaciones aquí."
              />
              <Text style={styles.inputLabel}>Fotos (máx. 3):</Text>
              <View style={{ flexDirection: 'row', marginBottom: 10 }}>
                {selectedPhotos.map((uri, idx) => (
                  <View key={idx} style={{ alignItems: 'center', marginRight: 8 }}>
                    <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 8 }} />
                    <TouchableOpacity onPress={() => {
                      setSelectedPhotos(selectedPhotos.filter((_, i) => i !== idx));
                    }} style={{ marginTop: 2 }}>
                      <Text style={{ fontSize: 12, color: '#f44336' }}>Eliminar</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {selectedPhotos.length < 3 && (
                  <TouchableOpacity
                    style={{ width: 80, height: 80, backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center', borderRadius: 8 }}
                    onPress={async () => {
                      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7 });
                      if (!result.canceled && result.assets && result.assets.length > 0) {
                        setSelectedPhotos([...selectedPhotos, result.assets[0].uri]);
                      }
                    }}
                  >
                    <Text style={{ color: '#888', fontSize: 32 }}>+</Text>
                    <Text style={{ fontSize: 10 }}>Galería</Text>
                  </TouchableOpacity>
                )}
                {selectedPhotos.length < 3 && (
                  <TouchableOpacity
                    style={{ width: 80, height: 80, backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center', borderRadius: 8, marginLeft: 8 }}
                    onPress={async () => {
                      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7 });
                      if (!result.canceled && result.assets && result.assets.length > 0) {
                        setSelectedPhotos([...selectedPhotos, result.assets[0].uri]);
                      }
                    }}
                  >
                    <Text style={{ color: '#888', fontSize: 32 }}>📷</Text>
                    <Text style={{ fontSize: 10 }}>Cámara</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.modalButtons}>
                <TouchableOpacity style={styles.updateButton} onPress={updateMarkerTitle}>
                  <Text style={styles.buttonText}>Actualizar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.deleteButton} onPress={() => removeMarker(selectedMarker.id)}>
                  <Text style={styles.buttonText}>Eliminar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.cancelButton} onPress={closeModal}>
                  <Text style={styles.buttonText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </Modalize>
      </View>
    </GestureHandlerRootView>
  );
}
    



const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'column',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 10,
    padding: 15,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    width: '80%',
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  coordinatesText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333',
    alignSelf: 'flex-start',
  },
  textInput: {
    width: '100%',
    height: 40,
    borderColor: '#ddd',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 20,
    fontSize: 16,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  updateButton: {
    backgroundColor: '#9F2241',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 5,
    marginHorizontal: 5,
  },
  deleteButton: {
    backgroundColor: '#b8534cff',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 5,
    marginHorizontal: 5,
  },
  cancelButton: {
    backgroundColor: '#757575',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 5,
    marginHorizontal: 5,
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    textAlign: 'center',
  },
});
