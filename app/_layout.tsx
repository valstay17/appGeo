import { Stack } from "expo-router";
import { useState } from "react";
import { Dimensions, Image, Modal, Platform, SafeAreaView, StatusBar, Text, TextInput, TouchableOpacity, View } from "react-native";

const { width, height } = Dimensions.get("window");
const HEADER_HEIGHT = Math.max(50, Math.min(height * 0.35, width * 0.35));

function LayoutContent() {
  const [menuVisible, setMenuVisible] = useState(false);
  const [filename, setFilename] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffffff" }}>
      <View style={{ flex: 1, flexDirection: "column" }}>
        {/* Barra superior */}
          <View style={{
            height: HEADER_HEIGHT,
            justifyContent: 'center',
            backgroundColor: "#ffffffff",
            paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 16
          }}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 12,
              height: HEADER_HEIGHT
            }}>
              <Image
                source={require("../images/cdmx.png")}
                style={{ width: 96, height: HEADER_HEIGHT, resizeMode: "contain" }}
              />
              <TouchableOpacity
                onPress={() => setMenuVisible(true)}
                style={{
                  backgroundColor: "#9F2241",
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  justifyContent: "center",
                  alignItems: "center",
                  minHeight: HEADER_HEIGHT * 0.5,
                  maxHeight: HEADER_HEIGHT * 0.6
                }}
              >
                <Text style={{ color: "white", fontWeight: "bold", fontSize: 15 }}>Inicio ▼</Text>
              </TouchableOpacity>
            </View>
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
              {/* Los botones de exportación deben recibir los marcadores por props desde el controlador si los necesitas aquí */}
              <TouchableOpacity onPress={() => setMenuVisible(false)} style={{ marginBottom: 15 }}>
                <Text style={{ fontSize: 18 }}>Login</Text>
              </TouchableOpacity>
              {/* ...otros botones... */}
              <TouchableOpacity onPress={() => setMenuVisible(false)}>
                <Text style={{ fontSize: 18, color: "#8a0d09ff" }}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        {/* El stack ocupa el resto de la pantalla */}
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen
              name="index"
              options={{ title: "" }}
            />
          </Stack>
        </View>
      </View>
    </SafeAreaView>
  );
}

export default LayoutContent;