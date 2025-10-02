import { Stack } from "expo-router";
import { useState } from "react";
import { Dimensions, Image, Modal, SafeAreaView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MarkersProvider, useMarkers } from "./context/MarkersContext";
import { exportMarkersToCSV, exportMarkersToKML, exportMarkersToKMZ, exportMarkersToSHPBackend } from "./utils/export";

const { width, height } = Dimensions.get("window");
const HEADER_HEIGHT = Math.min(height * 0.12, width * 0.12);

function LayoutContent() {
  const [menuVisible, setMenuVisible] = useState(false);
  const [filename, setFilename] = useState( () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  });
  const { markers } = useMarkers();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      {/* Barra superior dentro del área segura */}
      <View style={{ backgroundColor: "#fff" }}>
        <SafeAreaView style={{ height: HEADER_HEIGHT, justifyContent: 'center', backgroundColor: "#fff" }}>
          {/* Fila con imagen grande, título y botón */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, height: "100%" }}>
            <Image
              source={require("../images/cdmx.png")}
              style={{ width: width * 0.32, height: HEADER_HEIGHT * 0.8, resizeMode: "contain" }}
            />
            <Text style={{ flex: 1, textAlign: 'center', fontWeight: 'bold', fontSize: 18, marginHorizontal: 8 }}>
              Geolocalización CDMX
            </Text>
            <TouchableOpacity
              onPress={() => setMenuVisible(true)}
              style={{ backgroundColor: "#9F2241", paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 }}
            >
              <Text style={{ color: "white", fontWeight: "bold", fontSize: 16 }}>Inicio ▼</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
      {/* Modal de menú */}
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
      {/* El stack ocupa el resto de la pantalla */}
      <View style={{ flex: 1 }}>
        <Stack>
          <Stack.Screen
            name="index"
            options={{ title: "" }}
          />
        </Stack>
      </View>
    </SafeAreaView>
  );

}

export default function Layout() {
  return (
    <MarkersProvider>
      <LayoutContent />
    </MarkersProvider>
  );
}

