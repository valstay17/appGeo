import { Stack } from "expo-router";
import { useState } from "react";
import { Alert, Dimensions, Image, Modal, Platform, SafeAreaView, StatusBar, Text, TextInput, TouchableOpacity, View } from "react-native";
import DropDownPicker from 'react-native-dropdown-picker';
import { exportMarkersToCSV, exportMarkersToKML, exportMarkersToKMZ, exportMarkersToSHPBackend } from "./application/services/exportService";
import { importMarkersFromCsvUri } from "./application/services/importService";
import { AuthProvider, useAuth } from "./infrastructure/context/AuthContext";
import { MarkersProvider, useMarkers } from "./infrastructure/context/MarkersContext";

const { width, height } = Dimensions.get("window");
const HEADER_HEIGHT = Math.max(50, Math.min(height * 0.35, width * 0.35));

function LayoutContent() {
  const ctrl = useMarkers();
  const { markers } = ctrl;
  const { currentView } = useAuth();
  const [importing, setImporting] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [filename, setFilename] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  const [importVisible, setImportVisible] = useState(false);
  const [exportVisible, setExportVisible] = useState(false);
  const [exportValue, setExportValue] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportItems, setExportItems] = useState([
    { label: "Exportar a CSV", value: "csv"},
    { label: "Exportar a KML", value: "kml"},
    { label: "Exportar a KMZ", value: "kmz"},
    { label: "Exportar a SHP", value: "shp"}
  ]);
  const [templateVisible, setTemplateVisible] = useState(false);  
  const [templateName, setTemplateName] = useState("");


  const handleExportSelection = async (value: string) => {
    if(!value) return;

    if (!markers || markers.length === 0) {
      Alert.alert("Sin marcadores.", "No ingresaste marcadores.");
      setExportVisible(false);
      return;
    }
    
    setExportOpen(false);
    setExportValue(null);

    switch(value) {
      case "csv":
        await exportMarkersToCSV(markers, filename);
        break;
      case "kml":
        await exportMarkersToKML(markers, filename);
        break;
      case "kmz":
        await exportMarkersToKMZ(markers, filename);
        break;
      case "shp":
        await exportMarkersToSHPBackend(markers, filename);
        break;
      default:
    // console.warn("Formato de exportación no soportado:", value);
        break;
    }

  };

  const handleImportPress = async () => {
    try {
      setImporting(true);
      const DocumentPicker = require('expo-document-picker');

  // algunas versiones exponen getDocumentAsync, otras pickDocument
      let res: any;
      if (DocumentPicker.getDocumentAsync) {
        res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      } else if (DocumentPicker.pickDocument) {
        res = await DocumentPicker.pickDocument({ type: '*/*', copyToCacheDirectory: true });
      } else {
        throw new Error('Document picker API no disponible en esta versión');
      }

  // Expo devuelve { type: 'success'|'cancel', uri } o en versiones nuevas { assets: [{ uri, name, fileName }] }
      if (!res || (res.type && res.type !== 'success')) return;

  // extraer posible nombre de archivo y uri de las distintas formas que puede devolver el picker
      const extractName = (r: any): string | undefined => {
        if (!r) return undefined;
        if (typeof r === 'string') return r.split(/[/\\]/).pop();
        if (r.name) return r.name;
        if (r.fileName) return r.fileName;
        if (r.file) return r.file.name;
        if (r.assets && Array.isArray(r.assets) && r.assets.length > 0) {
          const a = r.assets[0];
          if (a.name) return a.name;
          if (a.fileName) return a.fileName;
        }
        return undefined;
      };

      const extractUri = (r: any): string | undefined => {
        if (!r) return undefined;
        if (typeof r === 'string') return r;
        if (r.uri) return r.uri;
        if (r.fileUri) return r.fileUri;
        if (r.localUri) return r.localUri;
        if (r.assets && Array.isArray(r.assets) && r.assets.length > 0) return r.assets[0].uri;
        return undefined;
      };

      const pickedName = extractName(res);
      const uri = extractUri(res);
      if (!uri) return;

  // actualizar el input filename con el nombre base del archivo seleccionado (sin extensión)
      if (pickedName) {
        const base = pickedName.replace(/\.[^.]+$/, '');
        setFilename(base);
      } else {
  // fallback: intentar derivar del uri
        const parts = uri.split(/[/\\]/);
        const last = parts[parts.length - 1];
        if (last) setFilename(last.replace(/\.[^.]+$/, ''));
      }

      const { markers: imported, errors } = await importMarkersFromCsvUri(res);
      if (errors && errors.length) {
        Alert.alert('Errores al importar', errors.join('\n'));
      }
      for (const m of imported) {
        const { id, photos, ...rest } = m as any;
        try {
          await ctrl.addMarker(rest as any, photos || []);
        } catch (err) {
          console.error('Error al agregar marcador importado:', err);
        }
      }
      Alert.alert('Importación completa', `Se importaron ${imported.length} marcadores.`);
    } catch (err: any) {
      console.error('Import error:', err);
      Alert.alert('Error', err?.message || String(err) + '\nInstala expo-document-picker si quieres seleccionar archivos.');
    } finally {
      setImporting(false);
    }
  }

  const handleClearMarkers = async () => {
    try {
      // Preferir clearSessionMarkers si el controlador lo expone (no destructivo para el backend)
      if (typeof (ctrl as any).clearSessionMarkers === 'function') {
        (ctrl as any).clearSessionMarkers();
      } else if (Array.isArray(ctrl.markers) && ctrl.markers.length) {
        // Alternativa: eliminar uno por uno 
        for (const m of ctrl.markers.slice()) {
          try {
            // removeMarker puede ser asíncrono; await para evitar condiciones de carrera
            if (typeof ctrl.removeMarker === 'function') await ctrl.removeMarker((m as any).id);
          } catch (err) {
            console.error('Error al eliminar marcador durante el clear fallback:', err);
          }
        }
      } else {
      }
      Alert.alert('Listo', 'Marcadores ocultos/limpiados.');
      // Reset filename to default date-based value
      const d = new Date();
      const defaultName = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      setFilename(defaultName);
    } catch (err) {
      console.error('Error limpiando marcadores:', err);
      Alert.alert('Error', 'No se pudieron limpiar los marcadores.');
    } finally {
      setMenuVisible(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffffff" }}>
      <View style={{ flex: 1, flexDirection: "column" }}>
        {/* Barra superior */}
        {currentView === "map" && (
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
        )}
        {/* Modal de menú */}
        <Modal
          visible={menuVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuVisible(false)}
        >
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.3)" }}>
            <View style={{ backgroundColor: "white", padding: 20, borderRadius: 10, minWidth: 200 }}>
              <Text style={{ fontWeight: "bold", marginBottom: 7 }}>Nombre del archivo:</Text>
              <TextInput
                value={filename}
                onChangeText={setFilename}
                placeholder="Ej: 2025-09-24"
                style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 6, marginBottom: 12 }}
                autoCapitalize="none"
              />
              
              <TouchableOpacity onPress={() => setExportVisible((v) => !v)} style={{ marginBottom: 12 }}>
                <Text style={{fontWeight: "bold", fontSize: 18, color: "#8a0d09ff"}}>Exportar</Text>
              </TouchableOpacity>

              {exportVisible && (
                <View style= {{ zIndex: 1 }}>
                  <DropDownPicker
                    open={exportOpen}
                    value={exportValue}
                    items={exportItems}
                    setOpen={setExportOpen}
                    setValue={(callback) => {
                      const result = typeof callback === "function" ? callback(exportValue) : callback;
                      setExportValue(result as any);
                      handleExportSelection(result as any);
                    }}
                    setItems={setExportItems}
                    placeholder="Seleccione formato"
                    dropDownContainerStyle={{ maxHeight: 200 }}
                    listMode={Platform.OS === "android" ? "SCROLLVIEW" : "FLATLIST"}
                    style={{ borderColor: '#ccc', marginBottom: 8 }}
                  />
                </View>
              )}

              <TouchableOpacity onPress={handleImportPress} disabled={importing} style={{ marginBottom: 12 }}>
                <Text style={{fontWeight: "bold", fontSize: 18, color: "#8a0d09ff" }}>{importing ? 'Importando...' : 'Importar'}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity onPress={handleClearMarkers} style={{ marginBottom: 12 }}>
                <Text style={{fontWeight: "bold", fontSize: 18, color: "#8a0d09ff" }}>Limpiar</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => {setMenuVisible(true); setTemplateVisible(true); }} style={{ marginBottom: 12 }}>
                <Text style={{fontWeight: "bold", fontSize: 18, color: "#8a0d09ff" }}>Plantilla</Text>
              </TouchableOpacity>

              {templateVisible && (
                <View style={{ zIndex: 2 }}>
                  <Text style={{ fontWeight: 'bold', marginBottom: 4 }}>Nombre del responsable:</Text>
                  <TextInput
                    value={templateName}
                    onChangeText={setTemplateName}
                    placeholder="Nombre completo"
                    style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 6, marginBottom: 8 }}
                    autoCapitalize="words"
                  />
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                    <TouchableOpacity onPress={() => { setTemplateVisible(false); setTemplateName(''); }} style={{ marginRight: 12 }}>
                      <Text style={{ color: '#888' }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={async () => {
                      const name = (templateName || '').trim();
                      if (!name) { Alert.alert('Nombre requerido', 'Ingresa el nombre del responsable.'); return; }
                      try {
                        // Export current markers including the responsible name at the top of the CSV
                        await exportMarkersToCSV(markers || [], filename, name);
                        Alert.alert('Exportado', `Se generó el archivo con responsable: ${name}`);
                      } catch (e: any) {
                        console.error('Error exportando con plantilla:', e);
                        Alert.alert('Error', e?.message || String(e));
                      }
                      setTemplateVisible(false);
                      setMenuVisible(false);
                    }}>
                      <Text style={{ color: '#888' }}>Aceptar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              
              <TouchableOpacity onPress={() => setMenuVisible(false)}>
                <Text style={{fontWeight: "bold", fontSize: 18, color: "#8a0d09ff" }}>Cerrar</Text>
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

export default function Layout() {
  return (
    <AuthProvider>
        <MarkersProvider>
          <LayoutContent />
        </MarkersProvider>
    </AuthProvider>
  );
}