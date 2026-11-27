import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  ScrollView, Alert, SafeAreaView, Modal, StatusBar, Platform
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_LOKASI, DEFAULT_KARYAWAN, PIN_ADMIN_DEFAULT } from './src/data/mockData';
import KaryawanScreen from './src/screens/KaryawanScreen';
import AdminScreen from './src/screens/AdminScreen';

export default function App() {
  const [daftarLokasi, setDaftarLokasi] = useState(DEFAULT_LOKASI);
  const [daftarKaryawan, setDaftarKaryawan] = useState(DEFAULT_KARYAWAN);
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [daftarLibur, setDaftarLibur] = useState([]);
  const [pinAdmin, setPinAdmin] = useState(PIN_ADMIN_DEFAULT);
  const [waktuSekarang, setWaktuSekarang] = useState(new Date());

  // Navigasi Layar Aktif
  const [lokasiDipilih, setLokasiDipilih] = useState(null);
  const [karyawanAktif, setKaryawanAktif] = useState(null);
  const [modeBantuanPusat, setModeBantuanPusat] = useState(false);
  const [inputPinOrang, setInputPinOrang] = useState('');
  const [namaBantuanManual, setNamaBantuanManual] = useState('');

  // Modal Setup Admin
  const [modalAdmin, setModalAdmin] = useState(false);
  const [inputPinAdmin, setInputPinAdmin] = useState('');
  const [layarAdminAktif, setLayarAdminAktif] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000);
    muatDataLokal();
    return () => clearInterval(timer);
  }, []);

  const muatDataLokal = async () => {
    try {
      const sLok = await AsyncStorage.getItem('AURA_V3_LOKASI');
      const sKry = await AsyncStorage.getItem('AURA_V3_KARYAWAN');
      const sAbs = await AsyncStorage.getItem('AURA_V3_ABSEN');
      const sLbr = await AsyncStorage.getItem('AURA_V3_LIBUR');
      const sPin = await AsyncStorage.getItem('AURA_V3_PIN_ADMIN');
      if (sLok) setDaftarLokasi(JSON.parse(sLok));
      if (sKry) setDaftarKaryawan(JSON.parse(sKry));
      if (sAbs) setRiwayatAbsen(JSON.parse(sAbs));
      if (sLbr) setDaftarLibur(JSON.parse(sLbr));
      if (sPin) setPinAdmin(sPin);
    } catch (e) {}
  };

  const updateLokasi = async (list) => {
    setDaftarLokasi(list);
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(list));
  };

  const updateKaryawan = async (list) => {
    setDaftarKaryawan(list);
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(list));
  };

  const tambahLogAbsen = async (logBaru) => {
    const updated = [logBaru, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
  };

  const ajukanLiburBaru = async (reqBaru) => {
    const updated = [reqBaru, ...daftarLibur];
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
  };

  const responLiburAdmin = async (idLibur, statusBaru) => {
    const updated = daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: statusBaru } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
  };

  const resetLogAbsenAdmin = (idLog, namaKry) => {
    Alert.alert('Reset Kunci Absen', `Hapus log ini agar ${namaKry} bisa foto ulang?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          const updated = riwayatAbsen.filter((r) => r.id !== idLog);
          setRiwayatAbsen(updated);
          await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
        }
      }
    ]);
  };

  const koreksiTelatAdmin = async (idLog) => {
    const updated = riwayatAbsen.map((r) =>
      r.id === idLog ? { ...r, telatMenit: 0, statusTelat: 'TEPAT WAKTU', dikoreksiAdmin: true } : r
    );
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    Alert.alert('Terkoreksi', 'Status keterlambatan dihapus dengan catatan [Dikoreksi Admin].');
  };

  const masukDenganPinOrang = () => {
    if (modeBantuanPusat) {
      if (!namaBantuanManual.trim()) return Alert.alert('Nama Kosong', 'Ketik nama staf pusat yang bertugas.');
      setKaryawanAktif({
        id: 'BANTUAN-' + Date.now(),
        nama: `${namaBantuanManual.trim()} (Bantuan Pusat)`,
        role: 'BANTUAN_PUSAT',
        kuotaLibur: 0
      });
      setNamaBantuanManual('');
      setModeBantuanPusat(false);
      return;
    }

    const cocok = daftarKaryawan.find((k) => String(k.pin) === inputPinOrang.trim());
    if (!cocok) {
      return Alert.alert('PIN Tidak Dikenal', 'Pastikan Anda memasukkan PIN pribadi yang terdaftar.');
    }
    if (cocok.status === 'RESIGN') {
      return Alert.alert('Akses Ditolak', 'Akun karyawan ini sudah dinonaktifkan (Resign).');
    }

    const sedangLintasToko = cocok.lokasiId !== lokasiDipilih.id;
    const asalLok = daftarLokasi.find((l) => l.id === cocok.lokasiId);
    setKaryawanAktif({
      ...cocok,
      nama: sedangLintasToko ? `${cocok.nama} (Jaga dari ${asalLok?.nama || 'Pusat'})` : cocok.nama
    });
    setInputPinOrang('');
  };
  const bukaSetupAdmin = () => {
    if (inputPinAdmin.trim() !== pinAdmin) {
      return Alert.alert('PIN Salah', 'PIN Setup Admin tidak sesuai.');
    }
    setModalAdmin(false);
    setInputPinAdmin('');
    setLayarAdminAktif(true);
  };

  if (layarAdminAktif) {
    return (
      <AdminScreen
        daftarLokasi={daftarLokasi}
        daftarKaryawan={daftarKaryawan}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        pinAdmin={pinAdmin}
        waktuSekarang={waktuSekarang}
        onUpdateLokasi={updateLokasi}
        onUpdateKaryawan={updateKaryawan}
        onResponLibur={responLiburAdmin}
        onResetLogAbsen={resetLogAbsenAdmin}
        onKoreksiTelatLog={koreksiTelatAdmin}
        onGantiPinAdmin={async (p) => { setPinAdmin(p); await AsyncStorage.setItem('AURA_V3_PIN_ADMIN', p); }}
        onTutupAdmin={() => setLayarAdminAktif(false)}
      />
    );
  }

  if (lokasiDipilih && karyawanAktif) {
    return (
      <KaryawanScreen
        karyawan={karyawanAktif}
        lokasiAktif={lokasiDipilih}
        daftarLokasi={daftarLokasi}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        waktuSekarang={waktuSekarang}
        onSimpanAbsen={tambahLogAbsen}
        onAjukanLibur={ajukanLiburBaru}
        onKeluar={() => { setKaryawanAktif(null); setLokasiDipilih(null); }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#8c6239" />
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>AURA PERFUME</Text>
          <Text style={styles.topSub}>Pilih Lokasi Anda Bertugas Hari Ini</Text>
        </View>
        <TouchableOpacity style={styles.btnAdminHeader} onPress={() => { setModalAdmin(true); setInputPinAdmin(''); }}>
          <Text style={styles.btnAdminHeaderText}>⚙️ Admin</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.gridContainer}>
        {daftarLokasi.map((lok) => {
          const isKantor = lok.tipe === 'KANTOR';
          return (
            <TouchableOpacity
              key={lok.id}
              style={[styles.tokoBox, isKantor && { backgroundColor: '#f3e5d8', borderColor: '#8c6239' }]}
              onPress={() => { setLokasiDipilih(lok); setInputPinOrang(''); setModeBantuanPusat(false); }}
            >
              <Text style={styles.tokoTitle}>{lok.nama}</Text>
              <Text style={styles.tokoSub}>
                {isKantor ? '🏢 Kantor & Pengganti' : `⏰ ${lok.jamBuka1}-${lok.jamTutup1} (${lok.jumlahShift} Shift)`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Modal Login PIN Pribadi Karyawan */}
      <Modal visible={!!lokasiDipilih && !karyawanAktif} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{lokasiDipilih?.nama}</Text>
            {!modeBantuanPusat ? (
              <View>
                <Text style={styles.modalDesc}>Masukkan PIN Pribadi Anda untuk masuk:</Text>
                <TextInput
                  style={styles.input}
                  placeholder="PIN Pribadi (misal: 1101)"
                  keyboardType="numeric"
                  secureTextEntry
                  value={inputPinOrang}
                  onChangeText={setInputPinOrang}
                />
              </View>
            ) : (
              <View>
                <Text style={styles.modalDesc}>Mode Staf Bantuan Kantor (Non-Terdaftar):</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ketik Nama Lengkap Anda..."
                  value={namaBantuanManual}
                  onChangeText={setNamaBantuanManual}
                />
              </View>
            )}

            <TouchableOpacity onPress={() => setModeBantuanPusat(!modeBantuanPusat)} style={{ marginBottom: 14 }}>
              <Text style={{ color: '#8c6239', fontSize: 12, fontWeight: 'bold', textAlign: 'center' }}>
                {modeBantuanPusat ? '← Kembali Login Pakai PIN Pribadi' : '🆘 Staf Bantuan Kantor (Belum Punya PIN)? Klik Disini'}
              </Text>
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => setLokasiDipilih(null)}>
                <Text style={styles.btnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={masukDenganPinOrang}>
                <Text style={styles.btnText}>Masuk</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal PIN Setup Admin */}
      <Modal visible={modalAdmin} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚙️ Setup Admin (Khusus Pemilik)</Text>
            <Text style={styles.modalDesc}>Masukkan PIN rahasia pemilik:</Text>
            <TextInput style={styles.input} placeholder="PIN Admin" keyboardType="numeric" secureTextEntry value={inputPinAdmin} onChangeText={setInputPinAdmin} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => setModalAdmin(false)}>
                <Text style={styles.btnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={bukaSetupAdmin}>
                <Text style={styles.btnText}>Buka Setup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16,
    backgroundColor: '#8c6239', elevation: 4
  },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
  topSub: { color: '#f3e5d8', fontSize: 12, marginTop: 2 },
  btnAdminHeader: { backgroundColor: '#2c2520', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: '#f5d08a' },
  btnAdminHeaderText: { color: '#f5d08a', fontWeight: 'bold', fontSize: 12 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 14, paddingBottom: 40 },
  tokoBox: { width: '48%', backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e5dcd2', elevation: 2 },
  tokoTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  tokoSub: { fontSize: 11, color: '#8c6239' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: '#fff', padding: 20, borderRadius: 12 },
  modalTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 6 },
  modalDesc: { fontSize: 12, color: '#555', marginBottom: 10 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 12 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 }
});
