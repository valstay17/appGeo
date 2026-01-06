import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from "react";
import { Alert, Image, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import DropDownPicker from 'react-native-dropdown-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uriToDataUrl } from '../../application/services/mediaService';
import { Marker } from "../../domain/entities/Marker";

interface MarkerModalProps {
  visible: boolean;
  marker: Marker | null;
  onClose: () => void;
  updateMarker: (marker: Marker, photos: string[]) => void;
  removeMarker: (id: string | number) => Promise<void> | void;
}

export default function MarkerModal({ visible, marker, onClose, updateMarker, removeMarker }: MarkerModalProps) {
  const insets = useSafeAreaInsets();
  // Estados para DropDownPicker (deben estar dentro del componente y siempre en el mismo orden)
  const [openPoste, setOpenPoste] = useState(false);
  const [openLum, setOpenLum] = useState(false);
  const [openMarca, setOpenMarca] = useState(false);
  const [openAccion, setOpenAccion] = useState(false);

  const [editTitle, setEditTitle] = useState(marker?.title || "");
  const [editStreetNumber, setEditStreetNumber] = useState(marker?.streetNumber || "");
  const [editObservaciones, setEditObservaciones] = useState(marker?.observaciones || "");
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>(marker?.photos || []);
  const [editPoste, setEditPoste] = useState(marker?.poste || "");
  const [otherCategory, setOtherCategory] = useState("");
  const [editLum, setEditLum] = useState(marker?.lum || "");
  const [otherLum, setOtherLum] = useState("");
  const [editMarca, setEditMarca] = useState(marker?.marca || "");
  const [otherMarca, setOtherMarca] = useState("");
  const [editAccion, setEditAccion] = useState(marker?.accion || "");

  // Sincronizar estados cuando cambia el marcador
  useEffect(() => {
    if (!marker) return;
    setEditTitle(marker.title ?? "");
    setEditStreetNumber(marker.streetNumber ?? "");
    setEditObservaciones(marker.observaciones ?? "");
    setSelectedPhotos(Array.isArray(marker.photos) ? marker.photos : []);
    setEditPoste(marker.poste ?? "");
    setOtherCategory("");
    setEditLum(marker.lum ?? "");
    setOtherLum("");
    setEditMarca(marker.marca ?? "");
    setOtherMarca("");
    setEditAccion(marker.accion ?? "");
    // cerrar dropdowns al cambiar de marker para evitar problemas de overlay
    setOpenPoste(false);
    setOpenLum(false);
    setOpenMarca(false);
    setOpenAccion(false);
  }, [marker]);

  // Asegura que al cerrar el modal los dropdowns queden cerrados
  useEffect(() => {
    if (!visible) {
      setOpenPoste(false);
      setOpenLum(false);
      setOpenMarca(false);
      setOpenAccion(false);
    }
  }, [visible]);

  const MAX_PHOTOS = 3;
  const pickImage = async () => {
    if (selectedPhotos.length >= MAX_PHOTOS) {
      Alert.alert(`Máximo ${MAX_PHOTOS} fotos`, "Elimina una foto antes de agregar otra.");
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permiso requerido", "Permiso de galería denegado.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      quality: 0.7,
      allowsEditing: false,
    });
    
    const cancelled = (res as any)?.canceled ?? (res as any)?.cancelled;
    const uri = (res as any)?.assets?.[0]?.uri ?? (res as any)?.uri;
    if (cancelled || !uri) return;
    try {
      const dataUrl = await uriToDataUrl(uri, { maxWidth: 1024, compress: 0.8 });
      // registrar información mínima: longitud y pequeño fragmento para verificar la conversión
  // console.log('Imagen seleccionada convertida a base64', { length: dataUrl.length, snippet: dataUrl.slice(0, 80) });
      setSelectedPhotos(s => [...s, dataUrl]);
    } catch (err) {
      console.warn('Error convirtiendo imagen seleccionada a base64, guardando uri original', err);
      setSelectedPhotos(s => [...s, uri]);
    }
  };

  const takePhoto = async () => {
    if (selectedPhotos.length >= MAX_PHOTOS) {
      Alert.alert(`Máximo ${MAX_PHOTOS} fotos`, "Elimina una foto antes de agregar otra.");
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permiso requerido", "Permiso de cámara denegado.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: false,
    });
    const cancelled = (res as any)?.canceled ?? (res as any)?.cancelled;
    const uri = (res as any)?.assets?.[0]?.uri ?? (res as any)?.uri;
    if (cancelled || !uri) return;
    try {
      const dataUrl = await uriToDataUrl(uri, { maxWidth: 1024, compress: 0.8 });
      // registrar información mínima: longitud y pequeño fragmento para verificar la conversión
  // console.log('Foto tomada convertida a base64', { length: dataUrl.length, snippet: dataUrl.slice(0, 80) });
      setSelectedPhotos(s => [...s, dataUrl]);
    } catch (err) {
      console.warn('Error convirtiendo foto tomada a base64, guardando uri original', err);
      setSelectedPhotos(s => [...s, uri]);
    }
  };
  
  const removePhoto = (uri: string) => {
    setSelectedPhotos(s => s.filter(u => u !== uri));
  };

  if (!marker) return null;

  return (
      <Modal visible={visible} transparent animationType="slide">
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingBottom: insets.bottom }}>
          <View style={{ backgroundColor: "white", padding: 20, borderRadius: 10, maxHeight: '80%', width: '90%' }}>
            <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled={true}>
              <Text>Información del marcador</Text>
              <TextInput value={editTitle} onChangeText={setEditTitle} placeholder="Título" />
              <TextInput value={editStreetNumber} onChangeText={setEditStreetNumber} placeholder="No. de calle"  placeholderTextColor="#999" />
              <TextInput value={editObservaciones} onChangeText={setEditObservaciones} placeholder="Observaciones"  placeholderTextColor="#999" />
            <Text style={{ marginTop: 10 }}>Poste:</Text>
            <View style={{ zIndex: 5000 }}> 
              <DropDownPicker
                style={{ width: '100%', marginBottom: 20 }}
                open={openPoste}
                setOpen={setOpenPoste}
                items={[ 
                  { label: 'Concreto', value: 'concreto' },
                  { label: 'Metalico', value: 'metalico' },
                  { label: 'Madera', value: 'madera' },
                  { label: '5 metros', value: '5_metros' },
                  { label: 'Cerillo', value: 'cerillo'},
                  { label: 'Poste nuevo', value: 'poste_nuevo' },
                  { label: 'Otro tipo', value: 'otro_tipo'}
                ]}
                value={editPoste}
                setValue={setEditPoste}
                placeholder="Seleccione un poste"
                dropDownContainerStyle={{ maxHeight: 300 }}
                listMode='FLATLIST'
              />
            </View>
            {editPoste === 'otro_tipo' && (
              <TextInput
                style={{ marginBottom: 10, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 6 }}
                value={otherCategory}
                onChangeText={setOtherCategory}
                placeholder="Especifica el tipo de poste"
              />
            )}

            <Text>Tipo de lum:</Text>
            <View style={{ zIndex: 4000 }}> 
              <DropDownPicker
                style={{ width: '100%', marginBottom: 20 }}
                open={openLum}
                setOpen={setOpenLum}
                items={[ 
                  { label: 'LED 100 W', value: 'led_100w' },
                  { label: 'LED 50 W', value: 'led_50w' },
                  { label: 'LED 170 W', value: 'led_170w' },
                  { label: 'LED 250 W', value: 'led_250w' },
                  { label: 'OV', value: 'ov' },
                  { label: 'Otro tipo', value: 'otro_tipo' }
                ]}
                value={editLum}
                setValue={setEditLum}
                placeholder="Seleccione un tipo de lum"
                dropDownContainerStyle={{ maxHeight: 300 }}
                listMode='FLATLIST'
              />
            </View>
            {editLum === 'otro_tipo' && (
              <TextInput
                style={{ marginBottom: 10, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 6 }}
                value={otherLum}
                onChangeText={setOtherLum}
                placeholder="Especifica el tipo de lum"
              />
            )}

            <Text>Tipo de marca:</Text>
            <View style={{ zIndex: 3000 }}> 
              <DropDownPicker
                style={{ width: '100%', marginBottom: 20 }}
                open={openMarca}
                setOpen={setOpenMarca}
                items={[ 
                  { label: 'ISB', value: 'isb' },
                  { label: 'MD', value: 'md' },
                  { label: 'MR', value: 'mr' },
                  { label: 'Otro tipo', value: 'otro_tipo' }
                ]}
                value={editMarca}
                setValue={setEditMarca}
                placeholder="Seleccione un tipo de marca"
                dropDownContainerStyle={{ maxHeight: 300 }}
                listMode='FLATLIST'
              />
            </View>
            {editMarca === 'otro_tipo' && (
              <TextInput
                style={{ marginBottom: 10, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 6 }}
                value={otherMarca}
                onChangeText={setOtherMarca}
                placeholder="Especifica el tipo de marca"
              />
            )}

            <Text>Acción:</Text>
            <View style={{ zIndex: 2000 }}> 
              <DropDownPicker
                style={{ width: '100%', marginBottom: 20 }}
                open={openAccion}
                setOpen={setOpenAccion}
                items={[ 
                  { label: 'Sustitución', value: 'sustitucion' },
                  { label: 'Colocación', value: 'colocacion' },
                  { label: 'Adosada', value: 'adosada' },
                  { label: 'Retiro', value: 'retiro' }
                ]}
                value={editAccion}
                setValue={setEditAccion}
                placeholder="Selecciona la acción realizada"
                dropDownContainerStyle={{ maxHeight: 300 }}
                listMode='FLATLIST'
              />
            </View>

            <Text style={{ marginTop: 10, marginBottom: 6 }}>Fotos (máx. {MAX_PHOTOS}):</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <TouchableOpacity onPress={pickImage} style={{ padding: 8, backgroundColor: "#eee", borderRadius: 6, marginRight: 8 }}>
                <Text>Galería</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={takePhoto} style={{ padding: 8, backgroundColor: "#eee", borderRadius: 6 }}>
                <Text>Camara</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {selectedPhotos.map(uri => (
                <View key={uri} style={{ marginRight: 8, alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => removePhoto(uri)}>
                    <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 6 }} />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 11, color: '#666', marginTop: 4 }}>Eliminar</Text>
                </View>
              ))}
              {selectedPhotos.length === 0 && <Text style={{ color: '#666' }}>No hay fotos</Text>}
            </ScrollView>

            <TouchableOpacity onPress={() => {
              updateMarker({
                ...marker,
                title: editTitle,
                streetNumber: editStreetNumber,
                observaciones: editObservaciones,
                poste: editPoste === 'otro_tipo' ? otherCategory : editPoste,
                lum: editLum === 'otro_tipo' ? otherLum : editLum,
                marca: editMarca === 'otro_tipo' ? otherMarca : editMarca,
                accion: editAccion,
                photos: selectedPhotos || []
              }, selectedPhotos);
              onClose();
            }}>

              <Text>Actualizar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { removeMarker(marker.id); onClose(); }} style={{ marginTop: 10 }}>
              <Text style={{ color: '#f44336' }}>Eliminar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ marginTop: 10 }}>
              <Text style={{ color: '#888' }}>Cancelar</Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
  );
}
