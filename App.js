import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  BackHandler,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LOKASI_AWAL, KARYAWAN_AWAL } from './src/data/mockData';
import KaryawanScreen from './src/screens/KaryawanScreen';
import AdminScreen from './src/screens/AdminScreen';
import PinPadModal from './src/components/PinPadModal';
import {
  kirimLogAbsenDenganAntrean,
  prosesAntreanOffline,
  ambilJumlahAntreanOffline,
  updateLogSingleKeSheets,
  hapusLogSingleKeSheets,
  syncMasterKeSheets,
  simpanPengaturanAdminKeSheets,
  tarikDataDariSheets,
} from './src/utils/sheetsApi';

const KEYS = {
  LOKASI: '@aura_v2_lokasi',
  KARYAWAN: '@aura_v2_karyawan',
  ABSEN: '@aura_v2_absen',
  LIBUR: '@aura_v2_libur',
  PIN_ADMIN: '@aura_v2_pin_admin',
  RECOVERY: '@aura_v2_recovery',
};

export default function App() {
  const [daftarLokasi, setDaftarLokasi] = useState(LOKASI_AWAL);
  const [daftarKaryawan, setDaftarKaryawan] = useState(KARYAWAN_AWAL);
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [daftarLibur, setDaftarLibur] = useState([]);
  const [pinAdmin, setPinAdmin] = useState('1234');
  const [recoveryCode, setRecoveryCode] = useState('AURA2026');

  const [waktuSekarang, setWaktuSekarang] = useState(new Date());
  const [sedangSync, setSedangSync] = useState(false);
  const [jumlahAntrean, setJumlahAntrean] = useState(0);

  const [modeLayar, setModeLayar] = useState('PILIH_LOKASI');
  const [lokasiDipilih, setLokasiDipilih] = useState(null);
  const [karyawanAktif, setKaryawanAktif] = useState(null);
  const [modalPin, setModalPin] = useState({ visible: false, tipe: 'KARYAWAN' });

  const sinkronkanDariCloud = useCallback(async (tampilkanLoading = false) => {
    if (tampilkanLoading) setSedangSync(true);
    try {
      await prosesAntreanOffline();
      const sisa = await ambilJumlahAntreanOffline();
      setJumlahAntrean(sisa);

      const cloud = await tarikDataDariSheets();
      if (cloud) {
        if (Array.isArray(cloud.lokasi) && cloud.lokasi.length > 0) {
          setDaftarLokasi(cloud.lokasi);
          AsyncStorage.setItem(KEYS.LOKASI, JSON.stringify(cloud.lokasi));
        }
        if (Array.isArray(cloud.karyawan) && cloud.karyawan.length > 0) {
          setDaftarKaryawan(cloud.karyawan);
          AsyncStorage.setItem(KEYS.KARYAWAN, JSON.stringify(cloud.karyawan));
        }
        if (Array.isArray(cloud.absen)) {
          setRiwayatAbsen(cloud.absen);
          AsyncStorage.setItem(KEYS.ABSEN, JSON.stringify(cloud.absen));
        }
        if (Array.isArray(cloud.libur)) {
          setDaftarLibur(cloud.libur);
          AsyncStorage.setItem(KEYS.LIBUR, JSON.stringify(cloud.libur));
        }
        if (cloud.pengaturan) {
          if (cloud.pengaturan.pinAdmin) {
            setPinAdmin(String(cloud.pengaturan.pinAdmin));
            AsyncStorage.setItem(KEYS.PIN_ADMIN, String(cloud.pengaturan.pinAdmin));
          }
          if (cloud.pengaturan.recoveryCode) {
            setRecoveryCode(String(cloud.pengaturan.recoveryCode));
            AsyncStorage.setItem(KEYS.RECOVERY, String(cloud.pengaturan.recoveryCode));
          }
        }
      }
    } finally {
      if (tampilkanLoading) setSedangSync(false);
    }
  }, []);
  useEffect(() => {
    (async () => {
      try {
        const [lok, kry, abs, lbr, pin, rec] = await Promise.all([
          AsyncStorage.getItem(KEYS.LOKASI),
          AsyncStorage.getItem(KEYS.KARYAWAN),
          AsyncStorage.getItem(KEYS.ABSEN),
          AsyncStorage.getItem(KEYS.LIBUR),
          AsyncStorage.getItem(KEYS.PIN_ADMIN),
          AsyncStorage.getItem(KEYS.RECOVERY),
        ]);
        if (lok) setDaftarLokasi(JSON.parse(lok));
        if (kry) setDaftarKaryawan(JSON.parse(kry));
        if (abs) setRiwayatAbsen(JSON.parse(abs));
        if (lbr) setDaftarLibur(JSON.parse(lbr));
        if (pin) setPinAdmin(pin);
        if (rec) setRecoveryCode(rec);
      } catch (e) {}
      sinkronkanDariCloud(true);
    })();
  }, [sinkronkanDariCloud]);

  useEffect(() => {
    const timerJam = setInterval(() => setWaktuSekarang(new Date()), 10000);
    const timerSync = setInterval(() => {
      if (modeLayar === 'ADMIN') {
        sinkronkanDariCloud(false);
      } else {
        prosesAntreanOffline().then(() =>
          ambilJumlahAntreanOffline().then(setJumlahAntrean)
        );
      }
    }, 20000);
    return () => {
      clearInterval(timerJam);
      clearInterval(timerSync);
    };
  }, [modeLayar, sinkronkanDariCloud]);

  useEffect(() => {
    const onBack = () => {
      if (modeLayar === 'KARYAWAN') {
        setKaryawanAktif(null);
        setModeLayar('PILIH_LOKASI');
        return true;
      }
      if (modeLayar === 'PILIH_LOKASI') {
        Alert.alert('Keluar Aplikasi', 'Tutup aplikasi Absensi Aura Perfume?', [
          { text: 'Batal', style: 'cancel' },
          { text: 'Tutup', onPress: () => BackHandler.exitApp() },
        ]);
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, [modeLayar]);

  const updateLokasi = (baru) => {
    setDaftarLokasi(baru);
    AsyncStorage.setItem(KEYS.LOKASI, JSON.stringify(baru));
    syncMasterKeSheets({ lokasi: baru });
  };

  const updateKaryawan = (baru) => {
    setDaftarKaryawan(baru);
    AsyncStorage.setItem(KEYS.KARYAWAN, JSON.stringify(baru));
    syncMasterKeSheets({ karyawan: baru });
  };

  const handleImportMassal = (lokBaru, kryBaru) => {
    setDaftarLokasi(lokBaru);
    setDaftarKaryawan(kryBaru);
    AsyncStorage.setItem(KEYS.LOKASI, JSON.stringify(lokBaru));
    AsyncStorage.setItem(KEYS.KARYAWAN, JSON.stringify(kryBaru));
    syncMasterKeSheets({ lokasi: lokBaru, karyawan: kryBaru });
  };

  const tambahLogAbsen = async (logBaru) => {
    const hasil = await kirimLogAbsenDenganAntrean(logBaru);
    const logFinal = hasil.log || logBaru;
    const listBaru = [logFinal, ...riwayatAbsen.filter((r) => r.id !== logFinal.id)];
    setRiwayatAbsen(listBaru);
    AsyncStorage.setItem(KEYS.ABSEN, JSON.stringify(listBaru));
    const sisa = await ambilJumlahAntreanOffline();
    setJumlahAntrean(sisa);
    return hasil;
  };
  const koreksiTelatAdmin = (idLog) => {
    let targetItem = null;
    const baru = riwayatAbsen.map((r) => {
      if (r.id === idLog) {
        targetItem = { ...r, telatMenit: 0, statusTelat: 'TEPAT WAKTU (KOREKSI)' };
        return targetItem;
      }
      return r;
    });
    setRiwayatAbsen(baru);
    AsyncStorage.setItem(KEYS.ABSEN, JSON.stringify(baru));
    if (targetItem) updateLogSingleKeSheets(targetItem);
  };

  const resetLogAbsenAdmin = (idLog) => {
    const baru = riwayatAbsen.filter((r) => r.id !== idLog);
    setRiwayatAbsen(baru);
    AsyncStorage.setItem(KEYS.ABSEN, JSON.stringify(baru));
    hapusLogSingleKeSheets(idLog);
  };

  const tandaiTokoBukaNormal = (lok, tglBaku) => {
    const itemBaru = {
      id: `ABS-ADM-${Date.now()}`,
      jenis: 'BUKA TOKO',
      tanggal: tglBaku,
      jam: lok.jamBuka || '09:00',
      jamServer: lok.jamBuka || '09:00',
      jamJadwalBuka: lok.jamBuka || '09:00',
      jarakMeter: 0,
      lokasiId: lok.id,
      lokasiNama: lok.nama,
      karyawanId: 'ADMIN',
      karyawanNama: 'Konfirmasi Admin',
      shift: 1,
      telatMenit: 0,
      statusTelat: 'BUKA NORMAL (ADMIN)',
      fotoTokoUri: '',
      fotoWajahUri: '',
    };
    const baru = [itemBaru, ...riwayatAbsen];
    setRiwayatAbsen(baru);
    AsyncStorage.setItem(KEYS.ABSEN, JSON.stringify(baru));
    updateLogSingleKeSheets(itemBaru);
  };

  const ajukanLiburKaryawan = (itemLibur) => {
    const baru = [itemLibur, ...daftarLibur];
    setDaftarLibur(baru);
    AsyncStorage.setItem(KEYS.LIBUR, JSON.stringify(baru));
    syncMasterKeSheets({ libur: baru });
  };

  const ajukanHapusLiburKaryawan = (idLibur) => {
    const baru = daftarLibur.map((l) =>
      l.id === idLibur ? { ...l, status: 'AJUKAN HAPUS' } : l
    );
    setDaftarLibur(baru);
    AsyncStorage.setItem(KEYS.LIBUR, JSON.stringify(baru));
    syncMasterKeSheets({ libur: baru });
  };

  const responLiburAdmin = (idLibur, statusBaru) => {
    const baru =
      statusBaru === 'HAPUS_PERMANEN'
        ? daftarLibur.filter((l) => l.id !== idLibur)
        : daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: statusBaru } : l));
    setDaftarLibur(baru);
    AsyncStorage.setItem(KEYS.LIBUR, JSON.stringify(baru));
    syncMasterKeSheets({ libur: baru });
  };

  const gantiPinAdmin = (pinBaru, recBaru) => {
    if (pinBaru) {
      setPinAdmin(String(pinBaru));
      AsyncStorage.setItem(KEYS.PIN_ADMIN, String(pinBaru));
    }
    if (recBaru) {
      setRecoveryCode(String(recBaru));
      AsyncStorage.setItem(KEYS.RECOVERY, String(recBaru));
    }
    simpanPengaturanAdminKeSheets(pinBaru, recBaru);
  };
  const handleSubmitPin = (pinInput) => {
    if (modalPin.tipe === 'ADMIN') {
      if (String(pinInput) === String(pinAdmin)) {
        setModalPin({ visible: false, tipe: 'ADMIN' });
        setModeLayar('ADMIN');
        sinkronkanDariCloud(true);
        return true;
      }
      Alert.alert('PIN Admin Salah', 'Silakan coba lagi atau gunakan menu Lupa PIN Admin.');
      return false;
    }

    const kry = daftarKaryawan.find(
      (k) => String(k.pin) === String(pinInput) && k.status !== 'RESIGN'
    );
    if (!kry) {
      Alert.alert('PIN Tidak Dikenal', 'Pastikan PIN 4–6 angka Anda benar dan status aktif.');
      return false;
    }
    setKaryawanAktif(kry);
    setModalPin({ visible: false, tipe: 'KARYAWAN' });
    setModeLayar('KARYAWAN');
    return true;
  };

  if (modeLayar === 'ADMIN') {
    return (
      <AdminScreen
        daftarLokasi={daftarLokasi}
        daftarKaryawan={daftarKaryawan}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        waktuSekarang={waktuSekarang}
        sedangSync={sedangSync}
        onSyncManual={() => sinkronkanDariCloud(true)}
        onUpdateLokasi={updateLokasi}
        onUpdateKaryawan={updateKaryawan}
        onImportMassal={handleImportMassal}
        onResponLibur={responLiburAdmin}
        onResetLogAbsen={resetLogAbsenAdmin}
        onKoreksiTelat={koreksiTelatAdmin}
        onTandaiBukaNormal={tandaiTokoBukaNormal}
        onGantiPinAdmin={gantiPinAdmin}
        onKeluarAdmin={() => setModeLayar('PILIH_LOKASI')}
      />
    );
  }

  if (modeLayar === 'KARYAWAN' && karyawanAktif && lokasiDipilih) {
    return (
      <KaryawanScreen
        karyawan={karyawanAktif}
        lokasiAktif={lokasiDipilih}
        daftarLokasi={daftarLokasi}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        waktuSekarang={waktuSekarang}
        jumlahAntreanOffline={jumlahAntrean}
        onTambahAbsen={tambahLogAbsen}
        onAjukanLibur={ajukanLiburKaryawan}
        onAjukanHapusLibur={ajukanHapusLiburKaryawan}
        onKembali={() => {
          setKaryawanAktif(null);
          setModeLayar('PILIH_LOKASI');
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>✨ AURA PERFUME</Text>
        <Text style={styles.subBrand}>Sistem Absensi & Monitoring Cabang</Text>
        <TouchableOpacity
          style={styles.btnAdmin}
          onPress={() => setModalPin({ visible: true, tipe: 'ADMIN' })}
        >
          <Text style={styles.btnAdminText}>👑 Masuk Mode Admin</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.secTitle}>Pilih Lokasi Cabang / Kantor Anda:</Text>
        {daftarLokasi.map((lok) => (
          <TouchableOpacity
            key={lok.id}
            style={styles.lokCard}
            onPress={() => {
              setLokasiDipilih(lok);
              setModalPin({ visible: true, tipe: 'KARYAWAN' });
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.lokNama}>{lok.nama}</Text>
              <Text style={styles.lokSub}>
                {lok.tipe === 'KANTOR' ? '🏢 Kantor Pusat' : '🏪 Toko Cabang'} • Jam {lok.jamBuka} - {lok.jamTutup}
              </Text>
            </View>
            <Text style={styles.panah}>Masuk →</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <PinPadModal
        visible={modalPin.visible}
        judul={modalPin.tipe === 'ADMIN' ? '👑 Login Admin' : `🔐 PIN ${lokasiDipilih?.nama || ''}`}
        subjudul={
          modalPin.tipe === 'ADMIN'
            ? 'Masukkan PIN rahasia Admin'
            : 'Ketik 4–6 angka PIN pribadi Anda'
        }
        isAdminMode={modalPin.tipe === 'ADMIN'}
        recoveryCodeServer={recoveryCode}
        onClose={() => setModalPin({ ...modalPin, visible: false })}
        onSubmitPin={handleSubmitPin}
        onResetPinAdminSukses={(pinBaru) => gantiPinAdmin(pinBaru, undefined)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { backgroundColor: '#1e3a8a', paddingTop: 52, paddingBottom: 20, paddingHorizontal: 18, alignItems: 'center' },
  brand: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  subBrand: { color: '#bfdbfe', fontSize: 12, marginTop: 4 },
  btnAdmin: { backgroundColor: 'rgba(255,255,255,0.18)', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, marginTop: 14 },
  btnAdminText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  scroll: { padding: 16, paddingBottom: 32 },
  secTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  lokCard: { backgroundColor: '#fff', padding: 16, borderRadius: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  lokNama: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  lokSub: { fontSize: 12, color: '#64748b', marginTop: 3 },
  panah: { color: '#1e3a8a', fontWeight: '800', fontSize: 13 },
});
