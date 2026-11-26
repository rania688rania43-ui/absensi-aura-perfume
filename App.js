import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  ScrollView, Alert, Image, SafeAreaView, ActivityIndicator
} from 'react-native';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DATA_CABANG, DATA_KARYAWAN, PENUGASAN_MOBILE_HARI_INI } from './src/data/mockData';
import { hitungJarakMeter, cekStatusKeterlambatan } from './src/utils/gpsHelper';

export default function App() {
  const [userLogin, setUserLogin] = useState(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [menuAktif, setMenuAktif] = useState('ABSEN');

  // State Waktu & Lokasi
  const [waktuSekarang, setWaktuSekarang] = useState(new Date());
  const [loadingGps, setLoadingGps] = useState(false);
  const [infoLokasi, setInfoLokasi] = useState(null);

  // State Kamera Closing (Live Front Camera Only)
  const [bukaKamera, setBukaKamera] = useState(false);
  const [permissionKamera, requestPermissionKamera] = useCameraPermissions();
  const cameraRef = useRef(null);
  const [fotoClosing, setFotoClosing] = useState(null);

  // State Log Absensi & Pengajuan (Simulasi + Offline Storage)
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [daftarIzin, setDaftarIzin] = useState([]);
  const [jenisIzin, setJenisIzin] = useState('IZIN');
  const [alasanIzin, setAlasanIzin] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000);
    muatDataLokal();
    return () => clearInterval(timer);
  }, []);

  const muatDataLokal = async () => {
    try {
      const savedAbsen = await AsyncStorage.getItem('LOG_ABSEN_AURA');
      const savedIzin = await AsyncStorage.getItem('LOG_IZIN_AURA');
      if (savedAbsen) setRiwayatAbsen(JSON.parse(savedAbsen));
      if (savedIzin) setDaftarIzin(JSON.parse(savedIzin));
    } catch (e) {
      console.log('Gagal memuat data lokal');
    }
  };

  // Fungsi Login
  const prosesLogin = (userOpt = null, passOpt = null) => {
    const u = userOpt || usernameInput.trim().toLowerCase();
    const p = passOpt || passwordInput.trim();
    const akun = DATA_KARYAWAN.find(k => k.username === u && k.password === p && k.statusAktif);

    if (!akun) {
      Alert.alert('Login Gagal', 'Username atau password salah, atau akun nonaktif.');
      return;
    }
    setUserLogin(akun);
    setMenuAktif(akun.role === 'OWNER' || akun.role === 'ADMIN_CABANG' ? 'ADMIN' : 'ABSEN');
  };

  // Tentukan Lokasi Tugas Hari Ini (Cabang Tetap vs Tim Mobile)
  const getTargetLokasiUser = () => {
    if (userLogin.role === 'TIM_MOBILE') {
      return PENUGASAN_MOBILE_HARI_INI[userLogin.id] || DATA_CABANG[0];
    }
    const cabang = DATA_CABANG.find(c => c.id === userLogin.idCabang);
    return cabang ? {
      namaLokasi: cabang.nama,
      alamat: cabang.alamat,
      latitude: cabang.latitude,
      longitude: cabang.longitude,
      radiusMeter: cabang.radiusMeter,
      keterangan: 'Penempatan Cabang Tetap'
    } : null;
  };
    // Validasi GPS & Anti Mock Location
  const ambilDanValidasiGPS = async () => {
    setLoadingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin Ditolak', 'GPS wajib diaktifkan untuk absensi Aura Perfume.');
        setLoadingGps(false);
        return null;
      }

      const posisi = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      
      // Deteksi Fake GPS / Mock Location
      if (posisi.mocked) {
        Alert.alert('PERINGATAN KEAMANAN', 'Terdeteksi penggunaan lokasi palsu (Fake GPS). Absensi dibatalkan!');
        setLoadingGps(false);
        return null;
      }

      const target = getTargetLokasiUser();
      const jarak = hitungJarakMeter(
        posisi.coords.latitude,
        posisi.coords.longitude,
        target.latitude,
        target.longitude
      );

      // Reverse Geocode untuk Alamat Jalan
      const alamatList = await Location.reverseGeocodeAsync({
        latitude: posisi.coords.latitude,
        longitude: posisi.coords.longitude
      });
      const alamatText = alamatList
        ? `${alamatList.street || ''}, ${alamatList.district || ''}, ${alamatList.city || ''}`
        : `${posisi.coords.latitude.toFixed(5)}, ${posisi.coords.longitude.toFixed(5)}`;

      const hasil = {
        lat: posisi.coords.latitude,
        lon: posisi.coords.longitude,
        akurasi: Math.round(posisi.coords.accuracy),
        jarakMeter: jarak,
        dalamRadius: jarak <= target.radiusMeter,
        targetLokasi: target,
        alamatAktual: alamatText
      };

      setInfoLokasi(hasil);
      setLoadingGps(false);
      return hasil;
    } catch (error) {
      setLoadingGps(false);
      Alert.alert('Error GPS', 'Pastikan GPS HP aktif dan berada di area terbuka.');
      return null;
    }
  };

  // Proses Absensi Masuk
  const handleAbsenMasuk = async () => {
    const tanggalHariIni = waktuSekarang.toLocaleDateString('id-ID');
    const sudahMasuk = riwayatAbsen.find(r => r.idKaryawan === userLogin.id && r.tanggal === tanggalHariIni);
    if (sudahMasuk) {
      Alert.alert('Info', 'Anda sudah melakukan Absensi Masuk hari ini.');
      return;
    }

    const gps = await ambilDanValidasiGPS();
    if (!gps) return;

    const jamStr = waktuSekarang.toTimeString().slice(0, 5);
    const cekTelat = cekStatusKeterlambatan(jamStr, userLogin.jamMasuk, userLogin.toleransiMenit);
    const simpanData = async (statusApproval) => {
      const recordBaru = {
        idAbsen: 'ABS-' + Date.now(),
        idKaryawan: userLogin.id,
        namaKaryawan: userLogin.nama,
        namaCabang: gps.targetLokasi.namaLokasi,
        tanggal: tanggalHariIni,
        jamMasuk: jamStr,
        jamPulang: '-',
        gpsMasuk: `${gps.lat}, ${gps.lon}`,
        akurasiGps: `${gps.akurasi}m`,
        jarakMeter: gps.jarakMeter,
        alamatLokasi: gps.alamatAktual,
        statusAbsen: cekTelat.status,
        keteranganTelat: cekTelat.keterangan,
        approvalAdmin: statusApproval,
        watermarkClosing: null,
        statusSinkron: 'TERSIMPAN LOKAL (SIAP SINKRON)'
      };

      const updated = [recordBaru, ...riwayatAbsen];
      setRiwayatAbsen(updated);
      await AsyncStorage.setItem('LOG_ABSEN_AURA', JSON.stringify(updated));
      Alert.alert('Absen Masuk Berhasil', `Status: ${cekTelat.status}\nLokasi: ${gps.targetLokasi.namaLokasi} (${gps.jarakMeter}m)`);
    };

    if (!gps.dalamRadius) {
      Alert.alert(
        'Di Luar Radius Cabang',
        `Jarak Anda ${gps.jarakMeter}m (batas ${gps.targetLokasi.radiusMeter}m). Ajukan pengecualian ke Admin?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Ajukan Pengecualian', onPress: () => simpanData('MENUNGGU PERSETUJUAN ADMIN') }
        ]
      );
    } else {
      simpanData('DISETUJUI OTOMATIS');
    }
  };

  // Buka Kamera Depan Khusus Closing
  const mulaiAbsenClosing = async () => {
    const tanggalHariIni = waktuSekarang.toLocaleDateString('id-ID');
    const absenHariIni = riwayatAbsen.find(r => r.idKaryawan === userLogin.id && r.tanggal === tanggalHariIni);
    if (!absenHariIni) {
      Alert.alert('Perhatian', 'Anda belum melakukan Absensi Masuk hari ini.');
      return;
    }
    if (absenHariIni.jamPulang !== '-') {
      Alert.alert('Info', 'Anda sudah melakukan Absen Pulang / Closing hari ini.');
      return;
    }

    const gps = await ambilDanValidasiGPS();
    if (!gps) return;

    if (!permissionKamera?.granted) {
      const res = await requestPermissionKamera();
      if (!res.granted) {
        Alert.alert('Izin Kamera', 'Kamera depan wajib diizinkan untuk foto closing.');
        return;
      }
    }
    setBukaKamera(true);
  };
        // Jepret Foto Closing & Tempel Data Watermark Permanen
  const ambilFotoClosing = async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
    const jamStr = waktuSekarang.toTimeString().slice(0, 5);
    const tanggalHariIni = waktuSekarang.toLocaleDateString('id-ID');

    const dataWatermark = {
      uri: photo.uri,
      nama: userLogin.nama,
      brand: 'AURA PERFUME',
      cabang: infoLokasi.targetLokasi.namaLokasi,
      tanggal: tanggalHariIni,
      jam: jamStr,
      alamat: infoLokasi.alamatAktual
    };

    setFotoClosing(dataWatermark);
    setBukaKamera(false);

    // Update Log Absensi Pulang
    const updated = riwayatAbsen.map(item => {
      if (item.idKaryawan === userLogin.id && item.tanggal === tanggalHariIni) {
        return {
          ...item,
          jamPulang: jamStr,
          watermarkClosing: dataWatermark
        };
      }
      return item;
    });

    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('LOG_ABSEN_AURA', JSON.stringify(updated));
    Alert.alert('Closing Berhasil', 'Foto kamera depan + Watermark permanen berhasil dicatat!');
  };

  // Ajukan Izin / Sakit / Cuti / Libur
  const kirimPengajuan = async () => {
    if (!alasanIzin.trim()) {
      Alert.alert('Lengkapi Data', 'Silakan isi keterangan/alasan pengajuan.');
      return;
    }
    const sisaLibur = userLogin.jatahLibur - userLogin.liburTerpakai;
    const butuhApprovalKhusus = jenisIzin === 'LIBUR' && sisaLibur <= 0;

    const pengajuanBaru = {
      id: 'IZN-' + Date.now(),
      idKaryawan: userLogin.id,
      nama: userLogin.nama,
      cabang: userLogin.idCabang,
      jenis: butuhApprovalKhusus ? 'LIBUR TAMBAHAN (MELEBIHI JATAH)' : jenisIzin,
      alasan: alasanIzin,
      tanggal: waktuSekarang.toLocaleDateString('id-ID'),
      status: 'MENUNGGU PERSETUJUAN'
    };

    const updated = [pengajuanBaru, ...daftarIzin];
    setDaftarIzin(updated);
    await AsyncStorage.setItem('LOG_IZIN_AURA', JSON.stringify(updated));
    setAlasanIzin('');
    Alert.alert('Terkirim', `Pengajuan ${pengajuanBaru.jenis} berhasil dikirim ke Admin.`);
  };

  // TAMPILAN KAMERA LIVE (KHUSUS CLOSING - TANPA GALERI)
  if (bukaKamera) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView style={{ flex: 1 }} facing="front" ref={cameraRef}>
          <View style={styles.watermarkOverlay}>
            <Text style={styles.wmTitle}>AURA PERFUME - CLOSING</Text>
            <Text style={styles.wmText}>{userLogin.nama}</Text>
            <Text style={styles.wmText}>{infoLokasi?.targetLokasi?.namaLokasi}</Text>
            <Text style={styles.wmText}>{waktuSekarang.toLocaleString('id-ID')}</Text>
            <Text style={styles.wmText}>{infoLokasi?.alamatAktual}</Text>
          </View>
          <View style={styles.cameraControls}>
            <TouchableOpacity style={styles.btnBatalCam} onPress={() => setBukaKamera(false)}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnJepret} onPress={ambilFotoClosing}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>AMBIL FOTO CLOSING</Text>
            </TouchableOpacity>
          </View>
        </CameraView>
      </View>
    );
    }
    // TAMPILAN LOGIN
  if (!userLogin) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.loginBox}>
          <Text style={styles.brandTitle}>AURA PERFUME</Text>
          <Text style={styles.subTitle}>Sistem Absensi & Manajemen Karyawan (19 Cabang)</Text>

          <TextInput
            style={styles.input}
            placeholder="Username"
            value={usernameInput}
            onChangeText={setUsernameInput}
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            value={passwordInput}
            onChangeText={setPasswordInput}
            secureTextEntry
          />
          <TouchableOpacity style={styles.btnPrimary} onPress={() => prosesLogin()}>
            <Text style={styles.btnText}>MASUK APLIKASI</Text>
          </TouchableOpacity>

          <View style={styles.quickLoginBox}>
            <Text style={styles.quickTitle}>Akun Uji Coba Cepat (Pilot Test Kampung Utan):</Text>
            <TouchableOpacity style={styles.btnQuick} onPress={() => prosesLogin('owner', '123')}>
              <Text style={styles.btnQuickText}>1. Login sebagai OWNER PUSAT (19 Cabang)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnQuick} onPress={() => prosesLogin('admin_kut', '123')}>
              <Text style={styles.btnQuickText}>2. Login sebagai ADMIN CABANG (Kampung Utan)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnQuick} onPress={() => prosesLogin('siti', '123')}>
              <Text style={styles.btnQuickText}>3. Login sebagai KARYAWAN (Kampung Utan)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnQuick} onPress={() => prosesLogin('mobile1', '123')}>
              <Text style={styles.btnQuickText}>4. Login sebagai TIM MOBILE 1 (Karyawan Pengganti)</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const targetTugas = getTargetLokasiUser();
  const sisaJatahLibur = userLogin.jatahLibur - userLogin.liburTerpakai;

  // TAMPILAN UTAMA SETELAH LOGIN
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topUser}>{userLogin.nama}</Text>
          <Text style={styles.topRole}>{userLogin.jabatan} ({userLogin.role})</Text>
        </View>
        <TouchableOpacity onPress={() => { setUserLogin(null); setFotoClosing(null); }}>
          <Text style={styles.logoutText}>Keluar</Text>
        </TouchableOpacity>
      </View>

      {/* Navigasi Menu */}
      <View style={styles.navBar}>
        {userLogin.role !== 'OWNER' && (
          <TouchableOpacity style={[styles.navBtn, menuAktif === 'ABSEN' && styles.navActive]} onPress={() => setMenuAktif('ABSEN')}>
            <Text style={styles.navText}>Absensi</Text>
          </TouchableOpacity>
        )}
        {userLogin.role !== 'OWNER' && (
          <TouchableOpacity style={[styles.navBtn, menuAktif === 'IZIN' && styles.navActive]} onPress={() => setMenuAktif('IZIN')}>
            <Text style={styles.navText}>Izin & Libur</Text>
          </TouchableOpacity>
        )}
        {(userLogin.role === 'OWNER' || userLogin.role === 'ADMIN_CABANG') && (
          <TouchableOpacity style={[styles.navBtn, menuAktif === 'ADMIN' && styles.navActive]} onPress={() => setMenuAktif('ADMIN')}>
            <Text style={styles.navText}>Dashboard & Rekap</Text>
          </TouchableOpacity>
        )}
      </View>
        <ScrollView style={{ padding: 16 }}>
        {/* MENU 1: ABSENSI KARYAWAN & TIM MOBILE */}
        {menuAktif === 'ABSEN' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.clockBig}>{waktuSekarang.toLocaleTimeString('id-ID')}</Text>
              <Text style={styles.dateSub}>{waktuSekarang.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Text>

              <View style={styles.infoBox}>
                <Text style={styles.labelSmall}>LOKASI PENUGASAN HARI INI:</Text>
                <Text style={styles.valueBold}>{targetTugas?.namaLokasi}</Text>
                <Text style={styles.descSmall}>{targetTugas?.keterangan}</Text>
                <Text style={styles.descSmall}>Jadwal: {userLogin.jamMasuk} - {userLogin.jamPulang} (Toleransi {userLogin.toleransiMenit} mnt)</Text>
              </View>

              {loadingGps && <ActivityIndicator size="large" color="#8c6239" style={{ marginVertical: 10 }} />}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={handleAbsenMasuk}>
                  <Text style={styles.btnText}>ABSEN MASUK</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={mulaiAbsenClosing}>
                  <Text style={styles.btnText}>CLOSING (SELFIE)</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Preview Foto Closing Ber-Watermark */}
            {fotoClosing && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Bukti Foto Closing (Watermark Permanen)</Text>
                <View style={{ position: 'relative' }}>
                  <Image source={{ uri: fotoClosing.uri }} style={{ width: '100%', height: 280, borderRadius: 8 }} />
                  <View style={styles.watermarkSaved}>
                    <Text style={styles.wmTitle}>{fotoClosing.brand} - {fotoClosing.cabang}</Text>
                    <Text style={styles.wmText}>{fotoClosing.nama} | {fotoClosing.tanggal} {fotoClosing.jam}</Text>
                    <Text style={styles.wmText}>{fotoClosing.alamat}</Text>
                  </View>
                </View>
              </View>
            )}

            <Text style={styles.sectionTitle}>Riwayat Absensi Anda</Text>
            {riwayatAbsen.filter(r => r.idKaryawan === userLogin.id).map(item => (
              <View key={item.idAbsen} style={styles.logCard}>
                <Text style={styles.valueBold}>{item.tanggal} — {item.statusAbsen}</Text>
                <Text style={styles.descSmall}>Lokasi: {item.namaCabang} (Jarak: {item.jarakMeter}m)</Text>
                <Text style={styles.descSmall}>Masuk: {item.jamMasuk} | Pulang: {item.jamPulang}</Text>
                <Text style={styles.descSmall}>Status Approval: {item.approvalAdmin}</Text>
              </View>
            ))}
          </View>
        )}
            {/* MENU 2: JATAH LIBUR & PENGAJUAN IZIN */}
        {menuAktif === 'IZIN' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Jatah Libur Bulanan Anda</Text>
            <Text style={styles.descSmall}>
              Total Jatah: {userLogin.jatahLibur} hari | Terpakai: {userLogin.liburTerpakai} hari | Sisa: {sisaJatahLibur} hari
            </Text>

            <Text style={[styles.sectionTitle, { marginTop: 15 }]}>Buat Pengajuan Baru</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {['IZIN', 'SAKIT', 'CUTI', 'LIBUR'].map(tipe => (
                <TouchableOpacity
                  key={tipe}
                  style={[styles.chip, jenisIzin === tipe && styles.chipActive]}
                  onPress={() => setJenisIzin(tipe)}
                >
                  <Text style={{ color: jenisIzin === tipe ? '#fff' : '#333', fontSize: 12 }}>{tipe}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Tulis alasan izin / sakit / tanggal libur..."
              value={alasanIzin}
              onChangeText={setAlasanIzin}
            />
            <TouchableOpacity style={styles.btnPrimary} onPress={kirimPengajuan}>
              <Text style={styles.btnText}>KIRIM PENGAJUAN</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MENU 3: DASHBOARD ADMIN CABANG & OWNER PUSAT */}
        {menuAktif === 'ADMIN' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                {userLogin.role === 'OWNER' ? 'Monitoring Pusat (19 Cabang + Kantor Pusat)' : 'Monitoring Cabang Kampung Utan'}
              </Text>
              <Text style={styles.descSmall}>Total Log Absensi Tercatat: {riwayatAbsen.length}</Text>
              <Text style={styles.descSmall}>Pengajuan Izin/Libur Masuk: {daftarIzin.length}</Text>
            </View>

            <Text style={styles.sectionTitle}>Penugasan Harian Tim Mobile (2 Karyawan)</Text>
            {Object.entries(PENUGASAN_MOBILE_HARI_INI).map(([idMob, tugas]) => (
              <View key={idMob} style={styles.logCard}>
                <Text style={styles.valueBold}>{idMob} → {tugas.namaLokasi}</Text>
                <Text style={styles.descSmall}>{tugas.keterangan}</Text>
              </View>
            ))}

            <Text style={styles.sectionTitle}>Log Absensi Seluruh Karyawan</Text>
            {riwayatAbsen.length === 0 ? (
              <Text style={styles.descSmall}>Belum ada data absensi masuk hari ini.</Text>
            ) : (
              riwayatAbsen.map(item => (
                <View key={item.idAbsen} style={styles.logCard}>
                  <Text style={styles.valueBold}>{item.namaKaryawan} ({item.statusAbsen})</Text>
                  <Text style={styles.descSmall}>Cabang: {item.namaCabang} | Masuk: {item.jamMasuk} | Pulang: {item.jamPulang}</Text>
                  <Text style={styles.descSmall}>GPS: {item.alamatLokasi} ({item.jarakMeter}m)</Text>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
              }
              const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  loginBox: { padding: 24, justifyContent: 'center' },
  brandTitle: { fontSize: 26, fontWeight: 'bold', color: '#8c6239', textAlign: 'center', letterSpacing: 2, marginTop: 20 },
  subTitle: { fontSize: 13, color: '#666', textAlign: 'center', marginBottom: 25 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 12 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  quickLoginBox: { marginTop: 25, padding: 14, backgroundColor: '#f1ebe4', borderRadius: 10 },
  quickTitle: { fontSize: 12, fontWeight: 'bold', marginBottom: 8, color: '#5a4634' },
  btnQuick: { backgroundColor: '#fff', padding: 10, borderRadius: 6, marginBottom: 6, borderWidth: 1, borderColor: '#dfd3c3' },
  btnQuickText: { fontSize: 12, color: '#333', fontWeight: '600' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: '#8c6239' },
  topUser: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  topRole: { color: '#f3e5d8', fontSize: 12 },
  logoutText: { color: '#fff', fontWeight: 'bold', backgroundColor: '#6d4b2a', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  navBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  navBtn: { flex: 1, padding: 12, alignItems: 'center' },
  navActive: { borderBottomWidth: 3, borderColor: '#8c6239' },
  navText: { fontWeight: 'bold', fontSize: 13, color: '#333' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  clockBig: { fontSize: 32, fontWeight: 'bold', textAlign: 'center', color: '#2c2520' },
  dateSub: { fontSize: 13, color: '#777', textAlign: 'center', marginBottom: 14 },
  infoBox: { backgroundColor: '#faf8f5', padding: 12, borderRadius: 8, borderLeftWidth: 4, borderColor: '#8c6239' },
  labelSmall: { fontSize: 11, color: '#8c6239', fontWeight: 'bold' },
  valueBold: { fontSize: 14, fontWeight: 'bold', color: '#222', marginVertical: 2 },
  descSmall: { fontSize: 12, color: '#555' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#eee' },
  chipActive: { backgroundColor: '#8c6239' },
  watermarkOverlay: { position: 'absolute', bottom: 100, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.6)', padding: 10, borderRadius: 8 },
  watermarkSaved: { position: 'absolute', bottom: 8, left: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.7)', padding: 8, borderRadius: 6 },
  wmTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 12 },
  wmText: { color: '#fff', fontSize: 11 },
  cameraControls: { position: 'absolute', bottom: 25, left: 20, right: 20, flexDirection: 'row', gap: 12 },
  btnBatalCam: { backgroundColor: '#555', padding: 14, borderRadius: 8, flex: 1, alignItems: 'center' },
  btnJepret: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, flex: 2, alignItems: 'center' }
});

