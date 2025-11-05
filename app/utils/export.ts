import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

// Minimal default export to satisfy the route system which expects a default React component.
// Keep this file as .ts (not .tsx) by avoiding JSX and using React.createElement.
export default function ExportScreen() {
	return React.createElement(
		View,
		{ style: styles.container },
		React.createElement(Text, { style: styles.text }, 'Export')
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
	text: { fontSize: 16 },
});


