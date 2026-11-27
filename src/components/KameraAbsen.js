import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert } from 'react-native';
import { CameraView } from 'expo-camera';

export default function KameraAbsen({
  judulJenis,
  namaLokasi,
  namaKaryawan,
  waktuSekarang,
  alamatLokasi,
  statusTelat,
  onBatal,
  onSelesaiFoto
}) {
  const [tahap, setTahap] = useState(1);
  const [fotoTokoUri, setFotoTokoUri] = useState(null);
  const kameraRef = useRef(null);

  const ambilFoto = async () => {
    if (!kameraRef.current) return;
    try {
      const hasil = await kameraRef.current.takePictureAsync({ quality: 0.4 });
      if (tahap === 1) {
        setFotoTokoUri(hasil.uri);
        setTahap(2);
        Alert.alert('Foto 1 Tersimpan', 'Sekarang lanjut foto selfie wajah Anda di lokasi.');
      } else {
        onSelesaiFoto(fotoTokoUri, hasil.uri);
      }
    } catch (e) {
      Alert.alert('Gagal Kamera', 'Coba jepret ulang foto.');
    }
  };

  return (
    <View style={styles.container}>
      <CameraView
        ref={kameraRef}
        style={styles.camera}
        facing={tahap === 1 ? 'back' : 'front'}
      >
        <View style={styles.overlayBottom}>
          <View style={[styles.btnRow, { marginBottom: 12 }]}>
            <TouchableOpacity style={styles.btnBatal} onPress={onBatal}>
              <Text style={styles.btnText}>Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnJepret} onPress={ambilFoto}>
              <Text style={styles.btnText}>
                {tahap === 1 ? '1/2 JEPRET LOKASI →' : '2/2 JEPRET SELFIE ✓'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.watermarkBox}>
            <Text style={styles.wmTitle}>
              {tahap === 1 ? `1/2 FOTO KONDISI (${judulJenis})` : `2/2 SELFIE KARYAWAN (${judulJenis})`}
            </Text>
            <Text style={styles.wmText}>{namaLokasi} | {namaKaryawan}</Text>
            <Text style={styles.wmText}>
              {waktuSekarang.toLocaleDateString('id-ID')}, {waktuSekarang.toLocaleTimeString('id-ID')} | {statusTelat}
            </Text>
            <Text style={styles.wmText}>GPS: {alamatLokasi}</Text>
          </View>
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1, justifyContent: 'flex-end' },
  overlayBottom: { padding: 16, paddingBottom: 60 },
  watermarkBox: { backgroundColor: 'rgba(0,0,0,0.72)', padding: 12, borderRadius: 10, borderLeftWidth: 4, borderColor: '#8c6239' },
  wmTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 13, marginBottom: 4 },
  wmText: { color: '#fff', fontSize: 12, marginBottom: 2 },
  btnRow: { flexDirection: 'row', gap: 10 },
  btnBatal: { flex: 1, backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnJepret: { flex: 2, backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 }
});
