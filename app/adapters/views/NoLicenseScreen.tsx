import React from "react";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../infrastructure/context/AuthContext";

export default function NoLicenseScreen() {
  const { goToLogin, goToMap } = useAuth();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>🔒</Text>
        </View>

        <Text style={styles.title}>Acceso Denegado</Text>

        <Text style={styles.message}>
          Tu cuenta no tiene los permisos para usar la aplicación.
        </Text>

        <View style={styles.detailsContainer}>
          <Text style={styles.detailsTitle}>¿Por qué veo esto?</Text>
          <Text style={styles.detailsText}>
            • No tienes una cuenta dada de alta.{"\n"}
          </Text>
        </View>

        <View style={styles.detailsContainer}>
          <Text style={styles.detailsTitle}>¿Necesitas ayuda?</Text>
          <Text style={styles.detailsText}>
            Contacta al administrador de tu organización para obtener los permisos necesarios para el uso de la aplicación móvil.
          </Text>
        </View>

        <View style={styles.buttonsContainer}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => goToLogin()}
          >
            <Text style={styles.logoutButtonText}>Ir al Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  iconContainer: {
    marginBottom: 24,
  },
  icon: {
    fontSize: 64,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 16,
    textAlign: "center",
  },
  message: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 24,
  },
  detailsContainer: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    width: "100%",
    borderLeftWidth: 4,
    borderLeftColor: "#9F2241",
  },
  detailsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  detailsText: {
    fontSize: 13,
    color: "#666",
    lineHeight: 20,
  },
  buttonsContainer: {
    gap: 10,
    width: "100%",
  },
  logoutButton: {
    backgroundColor: "#9F2241",
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  logoutButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});