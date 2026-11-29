import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Image,
  ScrollView, Alert, SafeAreaView, StatusBar, Platform, BackHandler
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { DEFAULT_LOKASI, DEFAULT_KARYAWAN, PIN_ADMIN_DEFAULT } from './src/data/mockData';
import KaryawanScreen from './src/screens/KaryawanScreen';
import AdminScreen from './src/screens/AdminScreen';
import PinPadModal from './src/components/PinPadModal';
import { tarikDataDariSheets, kirimSemuaKeSheets } from './src/utils/sheetsApi';

export default function App() {
  const [daftarLokasi, setDaftarLokasi] = useState(DEFAULT_LOKASI);
  const [daftarKaryawan, setDaftarKaryawan] = useState(DEFAULT_KARYAWAN);
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [daftarLibur, setDaftarLibur] = useState([]);
  const [pinAdmin, setPinAdmin] = useState(PIN_ADMIN_DEFAULT);
  const [waktuSekarang, setWaktuSekarang] = useState(new Date());
  const [sedangCekUpdate, setSedangCekUpdate] = useState(false);

  const [lokasiDipilih, setLokasiDipilih] = useState(null);
  const [karyawanAktif, setKaryawanAktif] = useState(null);
  const [modalAdmin, setModalAdmin] = useState(false);
  const [layarAdminAktif, setLayarAdminAktif] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000);
    muatDataLokal();
    cekUpdateOtomatis(true);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const tanganiTombolKembaliHp = () => {
      if (layarAdminAktif) return false;
      if (modalAdmin) {
        setModalAdmin(false);
        return true;
      }
      if (karyawanAktif) {
        setKaryawanAktif(null);
        setLokasiDipilih(null);
        return true;
      }
      if (lokasiDipilih) {
        setLokasiDipilih(null);
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', tanganiTombolKembaliHp);
    return () => sub.remove();
  }, [layarAdminAktif, modalAdmin, karyawanAktif, lokasiDipilih]);

  const jalankanUnduhDanRestart = async () => {
    try {
      setSedangCekUpdate(true);
      await Updates.fetchUpdateAsync();
      setSedangCekUpdate(false);
      await Updates.reloadAsync();
    } catch (e) {
      setSedangCekUpdate(false);
      Alert.alert('Gagal Pembaruan', 'Pastikan sambungan internet stabil lalu coba lagi.');
    }
  };

  const cekUpdateOtomatis = async (modeDiam = false) => {
    if (Platform.OS === 'web') {
      if (!modeDiam) window.location.reload(true);
      return;
    }
    try {
      setSedangCekUpdate(true);
      const cek = await Updates.checkForUpdateAsync();
      setSedangCekUpdate(false);
      if (cek.isAvailable) {
        Alert.alert(
          '🔔 Pembaruan Aplikasi Tersedia',
          'Versi terbaru sistem absensi sudah siap. Ketuk Perbarui Sekarang untuk memperbarui otomatis.',
          [
            { text: 'Nanti', style: 'cancel' },
            { text: '🔄 Perbarui Sekarang', onPress: jalankanUnduhDanRestart }
          ]
        );
      } else if (!modeDiam) {
        Alert.alert('Sudah Terbaru', 'Aplikasi di HP Anda sudah memakai versi paling baru.');
      }
    } catch (e) {
      setSedangCekUpdate(false);
      if (!modeDiam) {
        Alert.alert('Info Pembaruan', 'Tidak dapat memeriksa pembaruan saat ini. Pastikan internet aktif.');
      }
    }
  };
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

      const cloud = await tarikDataDariSheets();
      if (cloud) {
        if (cloud.lokasi && cloud.lokasi.length > 0) {
          setDaftarLokasi(cloud.lokasi);
          await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(cloud.lokasi));
        }
        if (cloud.karyawan && cloud.karyawan.length > 0) {
          setDaftarKaryawan(cloud.karyawan);
          await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(cloud.karyawan));
        }
        if (cloud.absen) {
          setRiwayatAbsen(cloud.absen);
          await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(cloud.absen));
        }
        if (cloud.libur) {
          setDaftarLibur(cloud.libur);
          await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(cloud.libur));
        }
      }
    } catch (e) {}
  };

  const updateLokasi = async (list) => {
    setDaftarLokasi(list);
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(list));
    kirimSemuaKeSheets(list, daftarKaryawan, riwayatAbsen, daftarLibur);
  };

  const updateKaryawan = async (list) => {
    setDaftarKaryawan(list);
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(list));
    kirimSemuaKeSheets(daftarLokasi, list, riwayatAbsen, daftarLibur);
  };

  const tambahLogAbsen = async (logBaru) => {
    const updated = [logBaru, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, updated, daftarLibur);
  };

  const ajukanBanyakLiburBaru = async (listReqBaru) => {
    const updated = [...listReqBaru, ...daftarLibur];
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, updated);
  };

  const responLiburAdmin = async (idLibur, statusBaru) => {
    const updated = statusBaru === 'HAPUS_PERMANEN'
      ? daftarLibur.filter((l) => l.id !== idLibur)
      : daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: statusBaru } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, updated);
  };

  const ajukanHapusLiburKaryawan = async (idLibur) => {
    const updated = daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: 'AJUKAN HAPUS' } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    Alert.alert('Terkirim', 'Permintaan pembatalan jadwal libur telah dikirim ke pengurus.');
  };
  const resetLogAbsenAdmin = (idLog, namaKry) => {
    Alert.alert('Reset Kunci Absen', `Hapus catatan ini agar ${namaKry} bisa foto ulang?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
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
    Alert.alert('Terkoreksi', 'Status keterlambatan dihapus dengan catatan [Dikoreksi Pengurus].');
  };

  const tandaiTokoBukaNormal = async (toko, tanggalStr) => {
    const karyawanToko = daftarKaryawan.find((k) => k.lokasiId === toko.id && k.status !== 'RESIGN');
    const logManual = {
      id: 'LOG-ADM-' + Date.now(),
      karyawanId: karyawanToko ? karyawanToko.id : 'ADMIN-INPUT',
      karyawan: karyawanToko ? karyawanToko.nama : `Staf ${toko.nama}`,
      roleKaryawan: 'TETAP',
      lokasiId: toko.id,
      namaLokasi: toko.nama,
      jenis: 'BUKA TOKO',
      shift: 'Shift 1',
      tanggal: tanggalStr,
      bulanTahun: waktuSekarang.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      jam: toko.jamBuka1 || '10:00',
      telatMenit: 0,
      statusTelat: 'TEPAT WAKTU (INPUT PENGURUS)',
      statusRadius: 'INPUT MANUAL PENGURUS',
      alamat: 'Diinput Pengurus (Kendala HP Toko)',
      dikoreksiAdmin: true
    };
    const updated = [logManual, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
  };

  const verifikasiPinKaryawan = (pinMasuk) => {
    const cocok = daftarKaryawan.find((k) => String(k.pin) === String(pinMasuk).trim());
    if (!cocok) {
      Alert.alert('PIN Tidak Dikenal', 'Pastikan Anda memasukkan 4 angka PIN pribadi.');
      return false;
    }
    if (cocok.status === 'RESIGN') {
      Alert.alert('Akses Ditolak', 'Akun karyawan ini sudah dinonaktifkan.');
      return false;
    }
    const sedangLintasToko = cocok.lokasiId !== lokasiDipilih.id;
    const asalLok = daftarLokasi.find((l) => l.id === cocok.lokasiId);
    setKaryawanAktif({
      ...cocok,
      nama: sedangLintasToko ? `${cocok.nama} (Jaga dari ${asalLok?.nama || 'Pusat'})` : cocok.nama
    });
    return true;
  };
    const verifikasiPinAdmin = (pinMasuk) => {
    if (String(pinMasuk).trim() !== String(pinAdmin)) {
      Alert.alert('PIN Salah', 'PIN pengurus tidak sesuai.');
      return false;
    }
    setModalAdmin(false);
    setLayarAdminAktif(true);
    return true;
  };

  const simpanDanUpdateSemua = async () => {
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(daftarLokasi));
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(daftarKaryawan));
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(riwayatAbsen));
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(daftarLibur));
    return await kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur);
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
        onTandaiTokoBukaNormal={tandaiTokoBukaNormal}
        onGantiPinAdmin={async (p) => { setPinAdmin(p); await AsyncStorage.setItem('AURA_V3_PIN_ADMIN', p); }}
        onSimpanSemuaAdmin={simpanDanUpdateSemua}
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
        onTambahAbsen={tambahLogAbsen}
        onAjukanBanyakLibur={ajukanBanyakLiburBaru}
        onAjukanHapusLibur={ajukanHapusLiburKaryawan}
        onKembali={() => { setKaryawanAktif(null); setLokasiDipilih(null); }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#8c6239" />
      <View style={styles.topBar}>
        <Image source={require('./png.png')} style={styles.logoHeader} />
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>AURA PERFUME</Text>
          <Text style={styles.topSub}>Pilih Lokasi Anda Bertugas Hari Ini</Text>
        </View>
        <TouchableOpacity
          style={styles.btnUpdateHeader}
          onPress={() => cekUpdateOtomatis(false)}
          disabled={sedangCekUpdate}
        >
          <Text style={styles.btnUpdateHeaderText}>{sedangCekUpdate ? '⏳' : '🔄 Perbarui'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnAdminHeader} onPress={() => setModalAdmin(true)}>
          <Text style={styles.btnAdminHeaderText}>⚙️ Pengurus</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.gridContainer}>
        {daftarLokasi.map((lok) => {
          const isKantor = lok.tipe === 'KANTOR';
          return (
            <TouchableOpacity
              key={lok.id}
              style={[styles.tokoBox, isKantor && { backgroundColor: '#f3e5d8', borderColor: '#8c6239' }]}
              onPress={() => setLokasiDipilih(lok)}
            >
              <Text style={styles.tokoTitle}>{lok.nama}</Text>
              <Text style={styles.tokoSub}>
                {isKantor ? '🏢 Pusat & Pengganti' : `⏰ ${lok.jamBuka1}-${lok.jamTutup1} (${lok.jumlahShift} Shift)`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <PinPadModal
        visible={!!lokasiDipilih && !karyawanAktif}
        judul={lokasiDipilih?.nama || ''}
        subjudul="Ketuk 4 angka PIN Pribadi Anda"
        onClose={() => setLokasiDipilih(null)}
        onSubmitPin={verifikasiPinKaryawan}
      />

      <PinPadModal
        visible={modalAdmin}
        judul="⚙️ MASUK PENGURUS"
        subjudul="Ketuk 4 angka PIN rahasia pemilik"
        isAdminMode={true}
        onClose={() => setModalAdmin(false)}
        onSubmitPin={verifikasiPinAdmin}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16,
    backgroundColor: '#8c6239', elevation: 4
  },
  logoHeader: { width: 38, height: 38, borderRadius: 19, marginRight: 10, backgroundColor: '#fff' },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  topSub: { color: '#f3e5d8', fontSize: 10, marginTop: 2 },
  btnUpdateHeader: { backgroundColor: '#27ae60', paddingHorizontal: 9, paddingVertical: 8, borderRadius: 18, marginRight: 5 },
  btnUpdateHeaderText: { color: '#fff', fontWeight: 'bold', fontSize: 11 },
  btnAdminHeader: { backgroundColor: '#2c2520', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#f5d08a' },
  btnAdminHeaderText: { color: '#f5d08a', fontWeight: 'bold', fontSize: 11 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 14, paddingBottom: 40 },
  tokoBox: { width: '48%', backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e5dcd2', elevation: 2 },
  tokoTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  tokoSub: { fontSize: 11, color: '#8c6239' }
});
