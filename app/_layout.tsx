import { Stack } from "expo-router";
import { useState } from "react";
import { Image, Modal, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MarkersProvider, useMarkers } from "./context/MarkersContext";
import { exportMarkersToCSV, exportMarkersToKML, exportMarkersToKMZ, exportMarkersToSHPBackend } from "./utils/export";

function LayoutContent() {
  const [menuVisible, setMenuVisible] = useState(false);
  const [filename, setFilename] = useState( () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  });
  const { markers } = useMarkers();
  return (
    <View style={{ flex: 1 }}>
      <Image
        source={require("../images/cdmx.png")}
        style={{ width: "100%", height: 80, resizeMode: "contain" }}
      />
      {/* Botón desplegable de inicio */}
      <View style={{ position: "absolute", top: 30, right: 20, zIndex: 10 }}>
        <TouchableOpacity
          onPress={() => setMenuVisible(true)}
          style={{ backgroundColor: "#9F2241", padding: 10, borderRadius: 8 }}
        >
          <Text style={{ color: "white", fontWeight: "bold" }}>Inicio ▼</Text>
        </TouchableOpacity>
        <Modal
          visible={menuVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuVisible(false)}
        >
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.3)" }}>
            <View style={{ backgroundColor: "white", padding: 20, borderRadius: 10, minWidth: 200 }}>
              <Text style={{ fontWeight: "bold", marginBottom: 8 }}>Nombre del archivo:</Text>
              <TextInput
                value={filename}
                onChangeText={setFilename}
                placeholder="Ej: 2025-09-24"
                style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 6, marginBottom: 15 }}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setMenuVisible(false)} style={{ marginBottom: 15 }}>
                <Text style={{ fontSize: 18 }}>Login</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={async () => { setMenuVisible(false); await exportMarkersToCSV(markers, filename); }} style={{ marginBottom: 15 }}>
                <Text style={{ fontSize: 18 }}>Compartir CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={async () => { setMenuVisible(false); await exportMarkersToKML(markers, filename); }} style={{ marginBottom: 15 }}>
                <Text style={{ fontSize: 18 }}>Compartir KML</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={async () => { setMenuVisible(false); await exportMarkersToKMZ(markers, filename); }} style={{ marginBottom: 15 }}>
                <Text style={{ fontSize: 18 }}>Compartir KMZ</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={async () => { setMenuVisible(false); await exportMarkersToSHPBackend(markers, filename); }} style={{ marginBottom: 15 }}>
                <Text style={{ fontSize: 18 }}>Compartir SHP</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setMenuVisible(false)}>
                <Text style={{ fontSize: 18, color: "#8a0d09ff" }}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
      <Stack>
        <Stack.Screen
          name="index"
          options={{ title: "Geolocalización CDMX" }}
        />
      </Stack>
    </View>
  );
}

export default function Layout() {
  return (
    <MarkersProvider>
      <LayoutContent />
    </MarkersProvider>
  );
}
