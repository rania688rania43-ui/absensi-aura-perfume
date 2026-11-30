import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Image,
  ScrollView, Alert, SafeAreaView, StatusBar, Platform, BackHandler, AppState
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { DEFAULT_LOKASI, DEFAULT_KARYAWAN, PIN_ADMIN_DEFAULT } from './src/data/mockData';
import KaryawanScreen from './src/screens/KaryawanScreen';
import AdminScreen from './src/screens/AdminScreen';
import PinPadModal from './src/components/PinPadModal';
import {
  tarikDataDariSheets,
  kirimSemuaKeSheets,
  updateLogSingleKeSheets,
  hapusLogSingleKeSheets,
  simpanPengaturanAdminKeSheets,
} from './src/utils/sheetsApi';

const rapikanJam = (val, fallback = '10:00') => {
  if (!val) return fallback;
  const str = String(val).trim();
  if (str.includes('T')) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  return str.slice(0, 5);
};

export default function App() {
  const [daftarLokasi, setDaftarLokasi] = useState(DEFAULT_LOKASI);
  const [daftarKaryawan, setDaftarKaryawan] = useState(DEFAULT_KARYAWAN);
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [daftarLibur, setDaftarLibur] = useState([]);
  const [pinAdmin, setPinAdmin] = useState(PIN_ADMIN_DEFAULT);
  const [waktuSekarang, setWaktuSekarang] = useState(new Date());
  const [sedangCekUpdate, setSedangCekUpdate] = useState(false);
  const [sedangSyncData, setSedangSyncData] = useState(false);

  const [lokasiDipilih, setLokasiDipilih] = useState(null);
  const [karyawanAbsen, setKaryawanAbsen] = useState(null);
  const [modalAdmin, setModalAdmin] = useState(false);
  const [layarAdminAktif, setLayarAdminAktif] = useState(false);
  const sedangMenulisCloud = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000);
    muatDataLokal();
    cekUpdateOtomatis(true);

    const intervalSync = setInterval(() => {
      if (!sedangMenulisCloud.current) {
        segarkanDataDariCloud(true);
      }
    }, 15000);

    const subAppState = AppState.addEventListener('change', (stateBerikut) => {
      if (stateBerikut === 'active' && !sedangMenulisCloud.current) {
        segarkanDataDariCloud(true);
      }
    });

    return () => {
      clearInterval(timer);
      clearInterval(intervalSync);
      subAppState.remove();
    };
  }, []);

  useEffect(() => {
    const tanganiTombolKembaliHp = () => {
      if (layarAdminAktif) return false;
      if (modalAdmin) { setModalAdmin(false); return true; }
      if (karyawanAbsen) { setKaryawanAbsen(null); setLokasiDipilih(null); return true; }
      if (lokasiDipilih) { setLokasiDipilih(null); return true; }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', tanganiTombolKembaliHp);
    return () => sub.remove();
  }, [layarAdminAktif, modalAdmin, karyawanAbsen, lokasiDipilih]);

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
        if (modeDiam) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
          return;
        }
        await jalankanUnduhDanRestart();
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
  const terapkanDataCloud = async (cloud) => {
    if (!cloud) return false;
    if (Array.isArray(cloud.lokasi) && cloud.lokasi.length > 0) {
      setDaftarLokasi(cloud.lokasi);
      await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(cloud.lokasi));
    }
    if (Array.isArray(cloud.karyawan) && cloud.karyawan.length > 0) {
      setDaftarKaryawan(cloud.karyawan);
      await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(cloud.karyawan));
    }
    if (Array.isArray(cloud.absen)) {
      setRiwayatAbsen(cloud.absen);
      await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(cloud.absen));
    }
    if (Array.isArray(cloud.libur)) {
      setDaftarLibur(cloud.libur);
      await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(cloud.libur));
    }
    if (cloud.pinAdmin && /^\d{4}$/.test(String(cloud.pinAdmin).trim())) {
      const pBaru = String(cloud.pinAdmin).trim();
      setPinAdmin(pBaru);
      await AsyncStorage.setItem('AURA_V3_PIN_ADMIN', pBaru);
    }
    return true;
  };

  const segarkanDataDariCloud = async (modeDiam = false) => {
    if (sedangMenulisCloud.current) return;
    try {
      if (!modeDiam) setSedangSyncData(true);
      const cloud = await tarikDataDariSheets();
      const sukses = await terapkanDataCloud(cloud);
      if (!modeDiam) {
        setSedangSyncData(false);
        if (sukses) {
          Alert.alert('Data Tersinkron ✅', 'Data cabang, karyawan, absen & jadwal libur sudah diperbarui dari catatan Google.');
        } else {
          Alert.alert('Gagal Sinkron', 'Periksa sambungan internet lalu coba lagi.');
        }
      }
    } catch (e) {
      if (!modeDiam) {
        setSedangSyncData(false);
        Alert.alert('Gagal Sinkron', 'Periksa sambungan internet lalu coba lagi.');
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
      await terapkanDataCloud(cloud);
    } catch (e) {}
  };

  const kirimDenganKunci = async (fnKirim) => {
    sedangMenulisCloud.current = true;
    try {
      return await fnKirim();
    } finally {
      setTimeout(() => {
        sedangMenulisCloud.current = false;
      }, 2500);
    }
  };

  const updateLokasi = async (list) => {
    setDaftarLokasi(list);
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(list));
    await kirimDenganKunci(() => kirimSemuaKeSheets(list, daftarKaryawan, riwayatAbsen, daftarLibur));
  };

  const updateKaryawan = async (list) => {
    setDaftarKaryawan(list);
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(list));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, list, riwayatAbsen, daftarLibur));
  };

  const tambahLogAbsen = async (logBaru) => {
    const updated = [logBaru, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, updated, daftarLibur));
  };

  const ajukanBanyakLiburBaru = async (listReqBaru) => {
    const updated = [...listReqBaru, ...daftarLibur];
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, updated));
  };

  const responLiburAdmin = async (idLibur, statusBaru) => {
    const updated = statusBaru === 'HAPUS_PERMANEN'
      ? daftarLibur.filter((l) => l.id !== idLibur)
      : daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: statusBaru } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, updated));
  };

  const ajukanHapusLiburKaryawan = async (idLibur) => {
    const updated = daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: 'AJUKAN HAPUS' } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, updated));
    Alert.alert('Terkirim', 'Permintaan pembatalan jadwal libur telah dikirim ke Admin.');
  };

  const tambahLiburLangsungAdmin = async (kry, lok, tglBaku) => {
    const d = new Date(`${tglBaku}T12:00:00`);
    const bulanTahunStr = !isNaN(d.getTime())
      ? d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
      : '';
    const itemBaru = {
      id: `LBR-ADM-${Date.now()}`,
      karyawanId: kry.id,
      karyawanNama: kry.nama,
      namaKaryawan: kry.nama,
      lokasiId: kry.lokasiId || '',
      namaLokasiAsal: lok?.nama || kry.lokasiId || '-',
      tanggalDiminta: tglBaku,
      alasan: 'Diatur Admin',
      bulanTahun: bulanTahunStr,
      status: 'DISETUJUI',
    };
    const updated = [itemBaru, ...daftarLibur];
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, updated));
    Alert.alert('Tersimpan ✅', `Jadwal libur ${kry.nama} berhasil ditambahkan.`);
  };
  const eksekusiHapusLog = async (idLog, namaKry) => {
    const updated = riwayatAbsen.filter((r) => r.id !== idLog);
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    await kirimDenganKunci(() => hapusLogSingleKeSheets(idLog));
    Alert.alert('Kunci Absen Direset ✅', `Catatan absen ${namaKry || 'karyawan'} telah dihapus. Tombol absen di HP karyawan sudah terbuka kembali.`);
  };

  const resetLogAbsenAdmin = (idLog, namaKry, langsung = false) => {
    if (langsung || Platform.OS === 'web') {
      eksekusiHapusLog(idLog, namaKry);
      return;
    }
    Alert.alert('Reset Kunci Absen', `Hapus catatan ini agar ${namaKry || 'karyawan'} bisa foto ulang?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus & Buka Kunci', style: 'destructive', onPress: () => eksekusiHapusLog(idLog, namaKry) }
    ]);
  };

  const tolakResetLogAdmin = async (idLog) => {
    let itemDiubah = null;
    const updated = riwayatAbsen.map((r) => {
      if (r.id === idLog) {
        itemDiubah = { ...r, statusReset: '' };
        return itemDiubah;
      }
      return r;
    });
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    if (itemDiubah) await kirimDenganKunci(() => updateLogSingleKeSheets(itemDiubah));
  };

  const ajukanResetAbsenKaryawan = async (idLog) => {
    let itemDiubah = null;
    const updated = riwayatAbsen.map((r) => {
      if (r.id === idLog) {
        itemDiubah = { ...r, statusReset: 'AJUKAN_RESET' };
        return itemDiubah;
      }
      return r;
    });
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    if (itemDiubah) await kirimDenganKunci(() => updateLogSingleKeSheets(itemDiubah));
    Alert.alert('Terkirim ke Admin 🔔', 'Permintaan reset kunci absen sudah masuk ke Pusat Notifikasi Admin.');
  };

  const koreksiTelatAdmin = async (idLog) => {
    let itemTerkoreksi = null;
    const updated = riwayatAbsen.map((r) => {
      if (r.id === idLog) {
        itemTerkoreksi = { ...r, telatMenit: 0, statusTelat: 'TEPAT WAKTU', dikoreksiAdmin: true };
        return itemTerkoreksi;
      }
      return r;
    });
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    if (itemTerkoreksi) {
      await kirimDenganKunci(() => updateLogSingleKeSheets(itemTerkoreksi));
    }
    Alert.alert('Terkoreksi', 'Status keterlambatan dihapus dengan catatan [Dikoreksi Admin].');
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
      jam: rapikanJam(toko.jamBuka1, '10:00'),
      telatMenit: 0,
      statusTelat: 'TEPAT WAKTU (INPUT ADMIN)',
      statusRadius: 'INPUT MANUAL ADMIN',
      alamat: 'Diinput Admin (Kendala HP Toko)',
      dikoreksiAdmin: true
    };
    const updated = [logManual, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, updated, daftarLibur));
  };

  const verifikasiPinAbsen = (pinMasuk) => {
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
    setKaryawanAbsen({
      ...cocok,
      nama: sedangLintasToko ? `${cocok.nama} (Jaga dari ${asalLok?.nama || 'Pusat'})` : cocok.nama
    });
    return true;
  };

  const verifikasiPinAdmin = (pinMasuk) => {
    if (String(pinMasuk).trim() !== String(pinAdmin)) {
      Alert.alert('PIN Salah', 'PIN Admin tidak sesuai.');
      return false;
    }
    setModalAdmin(false);
    setLayarAdminAktif(true);
    segarkanDataDariCloud(true);
    return true;
  };

  const simpanDanUpdateSemua = async () => {
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(daftarLokasi));
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(daftarKaryawan));
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(riwayatAbsen));
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(daftarLibur));
    return await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur));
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
        onTambahLiburAdmin={tambahLiburLangsungAdmin}
        onResetLogAbsen={resetLogAbsenAdmin}
        onTolakResetLog={tolakResetLogAdmin}
        onKoreksiTelatLog={koreksiTelatAdmin}
        onTandaiTokoBukaNormal={tandaiTokoBukaNormal}
        onGantiPinAdmin={async (p) => {
          setPinAdmin(p);
          await AsyncStorage.setItem('AURA_V3_PIN_ADMIN', p);
          await kirimDenganKunci(() => simpanPengaturanAdminKeSheets(p));
        }}
        onSimpanSemuaAdmin={simpanDanUpdateSemua}
        onTutupAdmin={() => setLayarAdminAktif(false)}
      />
    );
  }

  if (lokasiDipilih && karyawanAbsen) {
    const lokasiBersih = {
      ...lokasiDipilih,
      jamBuka1: rapikanJam(lokasiDipilih.jamBuka1, '10:00'),
      jamTutup1: rapikanJam(lokasiDipilih.jamTutup1, '22:00'),
      jamBuka2: rapikanJam(lokasiDipilih.jamBuka2, '13:00'),
      jamTutup2: rapikanJam(lokasiDipilih.jamTutup2, '22:00'),
    };
    return (
      <KaryawanScreen
        karyawan={karyawanAbsen}
        lokasiAktif={lokasiBersih}
        daftarLokasi={daftarLokasi}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        waktuSekarang={waktuSekarang}
        onTambahAbsen={tambahLogAbsen}
        onAjukanResetAbsen={ajukanResetAbsenKaryawan}
        onAjukanBanyakLibur={ajukanBanyakLiburBaru}
        onAjukanHapusLibur={ajukanHapusLiburKaryawan}
        onKembali={() => { setKaryawanAbsen(null); setLokasiDipilih(null); }}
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
          <Text style={styles.topSub}>Pilih Cabang Toko untuk Masuk</Text>
        </View>
        <TouchableOpacity
          style={styles.btnSyncHeader}
          onPress={() => segarkanDataDariCloud(false)}
          disabled={sedangSyncData}
        >
          <Text style={styles.btnUpdateHeaderText}>{sedangSyncData ? '⏳' : '🔄 Data'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnUpdateHeader}
          onPress={() => cekUpdateOtomatis(false)}
          disabled={sedangCekUpdate}
        >
          <Text style={styles.btnUpdateHeaderText}>{sedangCekUpdate ? '⏳' : '🔄 Perbarui'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnAdminHeader}
          onPress={() => setModalAdmin(true)}
        >
          <Text style={styles.btnAdminHeaderText}>⚙️ Admin</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.gridContainer}>
        {daftarLokasi.map((lok) => {
          const isKantor = lok.tipe === 'KANTOR';
          const buka = rapikanJam(lok.jamBuka1, '10:00');
          const tutup = rapikanJam(lok.jamTutup1, '22:00');
          return (
            <TouchableOpacity
              key={lok.id}
              style={[styles.tokoBox, isKantor && { backgroundColor: '#f3e5d8', borderColor: '#8c6239' }]}
              onPress={() => setLokasiDipilih(lok)}
            >
              <Text style={styles.tokoTitle}>{lok.nama}</Text>
              <Text style={styles.tokoSub}>
                {isKantor ? '🏢 Pusat & Pengganti' : `⏰ ${buka}-${tutup} (${lok.jumlahShift} Shift)`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <PinPadModal
        visible={!!lokasiDipilih && !karyawanAbsen}
        judul={lokasiDipilih?.nama || ''}
        subjudul="Ketuk 4 angka PIN Pribadi Anda"
        onClose={() => setLokasiDipilih(null)}
        onSubmitPin={verifikasiPinAbsen}
      />

      <PinPadModal
        visible={modalAdmin}
        judul="⚙️ MASUK ADMIN"
        subjudul="Ketuk 4 angka PIN rahasia Admin"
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
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16,
    backgroundColor: '#8c6239', elevation: 4
  },
  logoHeader: { width: 38, height: 38, borderRadius: 19, marginRight: 10, backgroundColor: '#fff' },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  topSub: { color: '#f3e5d8', fontSize: 11, marginTop: 2 },
  btnSyncHeader: { backgroundColor: '#2980b9', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, marginRight: 6 },
  btnUpdateHeader: { backgroundColor: '#27ae60', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18 },
  btnUpdateHeaderText: { color: '#fff', fontWeight: 'bold', fontSize: 11 },
  btnAdminHeader: { backgroundColor: '#2c2520', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, marginLeft: 6, borderWidth: 1, borderColor: '#f5d08a' },
  btnAdminHeaderText: { color: '#f5d08a', fontWeight: 'bold', fontSize: 11 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 14, paddingBottom: 80 },
  tokoBox: { width: '48%', backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e5dcd2', elevation: 2 },
  tokoTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  tokoSub: { fontSize: 11, color: '#8c6239' },
});
