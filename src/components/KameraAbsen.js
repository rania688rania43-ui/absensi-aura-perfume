import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Image, ScrollView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import { formatTanggalTampil } from '../utils/absenHelper';
export default function KameraAbsen({ infoAbsen, onSelesai, onBatal }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [tahap, setTahap] = useState(1); // 1: Foto Toko, 2: Selfie, 3: Pratinjau Konfirmasi
  const [fotoTokoUri, setFotoTokoUri] = useState(null);
  const [fotoWajahUri, setFotoWajahUri] = useState(null);
  const [sedangJepret, setSedangJepret] = useState(false);
  const cameraRef = useRef(null);

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e3a8a" />
      </View>
    );
  }


  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>
          {tahap === 1 ? 'TAHAP 1/2: Ambil Foto Kondisi Toko' : 'TAHAP 2/2: Ambil Foto Selfie Wajah'}
        </Text>
        <TouchableOpacity style={styles.btnIzin} onPress={requestPermission}>
          <Text style={styles.btnIzinText}>📷 Izinkan Kamera Langsung</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btnIzin, { backgroundColor: '#16a34a', marginTop: 10 }]} onPress={ambilDariKameraHpCadangan}>
          <Text style={styles.btnIzinText}>📁 Buka Kamera Bawaan HP</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnBatalTeks} onPress={onBatal}>
          <Text style={styles.batalLink}>Batal</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const ambilFoto = async () => {
    if (!cameraRef.current || sedangJepret) return;
    setSedangJepret(true);
    try {
      const hasil = await cameraRef.current.takePictureAsync({ quality: 0.5 });
      if (!hasil || !hasil.uri) throw new Error('Foto kosong');

      if (tahap === 1) {
        setFotoTokoUri(hasil.uri);
        setTahap(2);
      } else {
        setFotoWajahUri(hasil.uri);
        setTahap(3);
      }
    } catch (e) {
      Alert.alert('Gagal Memotret', 'Silakan ulangi pengambilan foto atau gunakan tombol Kamera HP.');
    } finally {
      setSedangJepret(false);
    }
  };

  const ambilDariKameraHpCadangan = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const uriDipilih = res.assets.at(0)?.uri;
      if (!uriDipilih) return;
      if (tahap === 1) {
        setFotoTokoUri(uriDipilih);
        setTahap(2);
      } else {
        setFotoWajahUri(uriDipilih);
        setTahap(3);
      }
    } catch (e) {
      Alert.alert('Gagal Memilih Foto', 'Silakan coba lagi.');
    }
  };

  if (tahap === 3) {
    return (
      <View style={[styles.container, { backgroundColor: '#0f172a' }]}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBatal} style={styles.btnClose}>
            <Text style={styles.btnCloseText}>✕ Batal</Text>
          </TouchableOpacity>
          <View style={[styles.badgeTahap, { backgroundColor: '#22c55e' }]}>
            <Text style={styles.badgeTahapText}>KONFIRMASI FOTO ABSEN</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16 }}>
          <View style={[styles.watermarkBox, { margin: 0, marginBottom: 14 }]}>
            <Text style={styles.wmTitle}>{infoAbsen.lokasiNama} • {infoAbsen.jenis}</Text>
            <Text style={styles.wmSub}>{infoAbsen.karyawanNama} | {formatTanggalTampil(infoAbsen.tanggal)} • {infoAbsen.jam}</Text>
            <Text style={[styles.wmSub, { color: '#fbbf24', marginTop: 4 }]}>
              ⚠️ Periksa foto di bawah sebelum tekan OK. Setelah dikirim, absen otomatis terkunci.
            </Text>
          </View>

          <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12, marginBottom: 6 }}>1. Foto Kondisi Toko:</Text>
          {fotoTokoUri && (
            <Image source={{ uri: fotoTokoUri }} style={{ width: '100%', height: 190, borderRadius: 12, marginBottom: 14, backgroundColor: '#1e293b' }} />
          )}

          <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12, marginBottom: 6 }}>2. Foto Selfie Karyawan:</Text>
          {fotoWajahUri && (
            <Image source={{ uri: fotoWajahUri }} style={{ width: '100%', height: 190, borderRadius: 12, marginBottom: 18, backgroundColor: '#1e293b' }} />
          )}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={{ flex: 1, backgroundColor: '#d97706', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
              onPress={() => {
                setFotoTokoUri(null);
                setFotoWajahUri(null);
                setTahap(1);
              }}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>🔄 Ulangi Foto</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1.3, backgroundColor: '#16a34a', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
              onPress={() => onSelesai({ fotoTokoUri, fotoWajahUri })}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>✅ OK, Kirim & Kunci</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBatal} style={styles.btnClose}>
          <Text style={styles.btnCloseText}>✕ Batal</Text>
        </TouchableOpacity>
        <View style={styles.badgeTahap}>
          <Text style={styles.badgeTahapText}>
            {tahap === 1 ? 'TAHAP 1/2: FOTO KONDISI TOKO' : 'TAHAP 2/2: SELFIE WAJAH'}
          </Text>
        </View>
      </View>

      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={tahap === 1 ? 'back' : 'front'}
      >
        <View style={styles.watermarkBox}>
          <Text style={styles.wmTitle}>{infoAbsen.lokasiNama} • {infoAbsen.jenis}</Text>
          <Text style={styles.wmSub}>{infoAbsen.karyawanNama} | {formatTanggalTampil(infoAbsen.tanggal)} • {infoAbsen.jam}</Text>
          <Text style={styles.wmSub}>Jarak GPS: {infoAbsen.jarakMeter}m ({infoAbsen.statusTelat})</Text>
        </View>
      </CameraView>
      <View style={styles.bottomBar}>
        <Text style={styles.instruksi}>
          {tahap === 1
            ? 'Arahkan kamera belakang ke area depan / display toko'
            : 'Arahkan kamera depan ke wajah Anda dengan jelas'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <TouchableOpacity
            style={{ backgroundColor: '#2563eb', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12 }}
            onPress={ambilDariKameraHpCadangan}
          >
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>📁 Kamera HP</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.shutterBtn, sedangJepret && { opacity: 0.5 }]}
            onPress={ambilFoto}
            disabled={sedangJepret}
          >
            {sedangJepret ? (
              <ActivityIndicator color="#1e3a8a" />
            ) : (
              <View style={styles.shutterInner} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#f8fafc' },
  permText: { fontSize: 15, textAlign: 'center', color: '#334155', marginBottom: 18 },
  btnIzin: { backgroundColor: '#1e3a8a', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  btnIzinText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  btnBatalTeks: { marginTop: 14 },
  batalLink: { color: '#64748b', fontWeight: '700' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 48, paddingBottom: 14, paddingHorizontal: 16, backgroundColor: '#0f172a' },
  btnClose: { backgroundColor: 'rgba(255,255,255,0.15)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  btnCloseText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  badgeTahap: { backgroundColor: '#f59e0b', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  badgeTahapText: { color: '#0f172a', fontWeight: '800', fontSize: 11 },
  camera: { flex: 1, justifyContent: 'flex-end' },
  watermarkBox: { backgroundColor: 'rgba(15,23,42,0.75)', margin: 14, padding: 12, borderRadius: 12, borderLeftWidth: 4, borderLeftColor: '#22c55e' },
  wmTitle: { color: '#fff', fontWeight: '800', fontSize: 13 },
  wmSub: { color: '#e2e8f0', fontSize: 11, marginTop: 2 },
  bottomBar: { backgroundColor: '#0f172a', paddingVertical: 20, paddingHorizontal: 16, alignItems: 'center' },
  instruksi: { color: '#cbd5e1', fontSize: 12, fontWeight: '600', marginBottom: 14, textAlign: 'center' },
  shutterBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', borderWidth: 4, borderColor: '#94a3b8' },
  shutterInner: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#1e3a8a' },
});
