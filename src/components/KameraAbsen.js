import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image } from 'react-native';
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
  const [tahapFoto, setTahapFoto] = useState(1);
  const [fotoTokoUri, setFotoTokoUri] = useState(null);
  const cameraRef = useRef(null);

  const ambilGambar = async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });

    if (tahapFoto === 1) {
      setFotoTokoUri(photo.uri);
      setTahapFoto(2);
      return;
    }

    onSelesaiFoto(fotoTokoUri, photo.uri);
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        facing={tahapFoto === 1 ? 'back' : 'front'}
        ref={cameraRef}
      >
        {tahapFoto === 2 && fotoTokoUri && (
          <Image source={{ uri: fotoTokoUri }} style={styles.pipPreview} />
        )}

        <View style={styles.watermarkOverlay}>
          <Text style={styles.wmTitle}>
            {tahapFoto === 1
              ? `1/2 FOTO KONDISI (${judulJenis})`
              : `2/2 FOTO WAJAH (${judulJenis})`}
          </Text>
          <Text style={styles.wmText}>
            {namaLokasi} | {namaKaryawan}
          </Text>
          <Text style={styles.wmText}>
            {waktuSekarang.toLocaleString('id-ID')} | {statusTelat}
          </Text>
          <Text style={styles.wmText} numberOfLines={1}>
            GPS: {alamatLokasi}
          </Text>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity style={styles.btnBatal} onPress={onBatal}>
            <Text style={styles.btnText}>Batal</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnJepret} onPress={ambilGambar}>
            <Text style={styles.btnText}>
              {tahapFoto === 1 ? '1/2 JEPRET LOKASI →' : '2/2 JEPRET WAJAH & SIMPAN'}
            </Text>
          </TouchableOpacity>
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  pipPreview: {
    position: 'absolute',
    top: 50,
    right: 16,
    width: 100,
    height: 130,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#f5d08a'
  },
  watermarkOverlay: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.68)',
    padding: 10,
    borderRadius: 8
  },
  wmTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 12, marginBottom: 2 },
  wmText: { color: '#fff', fontSize: 11 },
  controls: {
    position: 'absolute',
    bottom: 25,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 12
  },
  btnBatal: { backgroundColor: '#555', padding: 14, borderRadius: 8, flex: 1, alignItems: 'center' },
  btnJepret: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, flex: 2, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 }
});
