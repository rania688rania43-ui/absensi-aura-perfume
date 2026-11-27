import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  ScrollView, Alert, Image, SafeAreaView, ActivityIndicator,
  Modal, StatusBar, Platform
} from 'react-native';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_DAFTAR_TOKO, PIN_ADMIN_DEFAULT } from './src/data/mockData';
import { hitungJarakMeter } from './src/utils/gpsHelper';

export default function App() {
  const [daftarToko, setDaftarToko] = useState(DEFAULT_DAFTAR_TOKO);
  const [pinAdmin, setPinAdmin] = useState(PIN_ADMIN_DEFAULT);
  const [tokoAktif, setTokoAktif] = useState(null);
  const [karyawanDipilih, setKaryawanDipilih] = useState('');
  const [tabToko, setTabToko] = useState('ABSEN'); // 'ABSEN' | 'RINCIAN'

  // Popup Password Toko & Setup Admin (Ikon Gerigi)
  const [modalToko, setModalToko] = useState(null);
  const [inputPassToko, setInputPassToko] = useState('');
  const [modalPinAdmin, setModalPinAdmin] = useState(false);
  const [inputPinAdmin, setInputPinAdmin] = useState('');
  const [bukaSetupAdmin, setBukaSetupAdmin] = useState(false);
  const [tabAdmin, setTabAdmin] = useState('TOKO'); // 'TOKO' | 'KARYAWAN' | 'REKAP'

  // Input Tambah Toko / Karyawan di Setup Admin
  const [namaTokoBaru, setNamaTokoBaru] = useState('');
  const [passTokoBaru, setPassTokoBaru] = useState('');
  const [idTokoKelolaKaryawan, setIdTokoKelolaKaryawan] = useState('TOKO-01');
  const [namaKaryawanBaru, setNamaKaryawanBaru] = useState('');
  const [pinBaruInput, setPinBaruInput] = useState('');

  // Waktu, GPS, & Kamera Belakang (Buka Toko / Closing)
  const [waktuSekarang, setWaktuSekarang] = useState(new Date());
  const [loadingGps, setLoadingGps] = useState(false);
  const [infoLokasi, setInfoLokasi] = useState(null);
  const [modeKamera, setModeKamera] = useState(null); // null | 'BUKA_TOKO' | 'CLOSING'
  const [permissionKamera, requestPermissionKamera] = useCameraPermissions();
  const cameraRef = useRef(null);
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [catatanIzin, setCatatanIzin] = useState('');
  const [jenisCatatan, setJenisCatatan] = useState('IZIN');

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000);
    muatSemuaData();
    return () => clearInterval(timer);
  }, []);

  const muatSemuaData = async () => {
    try {
      const sToko = await AsyncStorage.getItem('AURA_TOKO_LIST_V2');
      const sPin = await AsyncStorage.getItem('AURA_PIN_ADMIN_V2');
      const sAbsen = await AsyncStorage.getItem('AURA_ABSEN_LOG_V2');
      if (sToko) setDaftarToko(JSON.parse(sToko));
      if (sPin) setPinAdmin(sPin);
      if (sAbsen) setRiwayatAbsen(JSON.parse(sAbsen));
    } catch (e) {}
  };

  const simpanTokoList = async (listBaru) => {
    setDaftarToko(listBaru);
    await AsyncStorage.setItem('AURA_TOKO_LIST_V2', JSON.stringify(listBaru));
  };
  // Validasi Password Saat Toko Ditekan
  const bukaTokoDenganPassword = () => {
    if (!modalToko) return;
    if (inputPassToko.trim() === modalToko.password) {
      setTokoAktif(modalToko);
      setKaryawanDipilih(modalToko.karyawan?.[0] || '');
      setTabToko('ABSEN');
      setModalToko(null);
      setInputPassToko('');
    } else {
      Alert.alert('Password Salah', `Password untuk ${modalToko.nama} tidak sesuai.`);
    }
  };

  // Validasi PIN Master Setup Admin (Gerigi)
  const bukaMenuSetupAdmin = () => {
    if (inputPinAdmin.trim() === pinAdmin) {
      setModalPinAdmin(false);
      setInputPinAdmin('');
      setBukaSetupAdmin(true);
      setTabAdmin('TOKO');
    } else {
      Alert.alert('PIN Salah', 'PIN Setup Admin hanya untuk pemilik/admin.');
    }
  };

  // Kunci Posisi GPS Toko Saat Ini (Tanpa Ketik Angka)
  const kunciLokasiGpsToko = async (idToko) => {
    setLoadingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin GPS', 'Aktifkan izin GPS terlebih dahulu.');
        setLoadingGps(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const updated = daftarToko.map(t =>
        t.id === idToko
          ? { ...t, latitude: pos.coords.latitude, longitude: pos.coords.longitude }
          : t
      );
      await simpanTokoList(updated);
      setLoadingGps(false);
      Alert.alert('Lokasi Terkunci', `Titik GPS toko berhasil disimpan:\n${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
    } catch (e) {
      setLoadingGps(false);
      Alert.alert('Gagal GPS', 'Pastikan GPS HP aktif di lokasi toko.');
    }
  };

  // Tambah Toko Baru
  const tambahTokoBaru = async () => {
    if (!namaTokoBaru.trim() || !passTokoBaru.trim()) {
      Alert.alert('Lengkapi Data', 'Isi nama toko baru dan password-nya.');
      return;
    }
    const baru = {
      id: 'TOKO-' + Date.now(),
      nama: namaTokoBaru.trim(),
      password: passTokoBaru.trim(),
      latitude: -6.2789,
      longitude: 106.7745,
      radiusMeter: 50,
      karyawan: ['Karyawan 1', 'Karyawan 2']
    };
    await simpanTokoList([...daftarToko, baru]);
    setNamaTokoBaru('');
    setPassTokoBaru('');
    Alert.alert('Berhasil', `${baru.nama} berhasil ditambahkan.`);
  };

  // Hapus Toko
  const hapusToko = (idToko, namaToko) => {
    Alert.alert('Hapus Toko', `Yakin ingin menghapus ${namaToko}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive',
        onPress: async () => {
          const updated = daftarToko.filter(t => t.id !== idToko);
          await simpanTokoList(updated);
        }
      }
    ]);
  };
      // Tambah & Hapus Karyawan di Toko Tertentu
  const tambahKaryawanKeToko = async () => {
    if (!namaKaryawanBaru.trim()) {
      Alert.alert('Info', 'Ketik nama karyawan terlebih dahulu.');
      return;
    }
    const updated = daftarToko.map(t =>
      t.id === idTokoKelolaKaryawan
        ? { ...t, karyawan: [...(t.karyawan || []), namaKaryawanBaru.trim()] }
        : t
    );
    await simpanTokoList(updated);
    setNamaKaryawanBaru('');
    Alert.alert('Berhasil', 'Nama karyawan berhasil ditambahkan.');
  };

  const hapusKaryawanDariToko = async (idToko, indexKaryawan) => {
    const updated = daftarToko.map(t => {
      if (t.id === idToko) {
        const listBaru = t.karyawan.filter((_, idx) => idx !== indexKaryawan);
        return { ...t, karyawan: listBaru };
      }
      return t;
    });
    await simpanTokoList(updated);
  };

  // Ganti PIN Setup Admin
  const gantiPinAdmin = async () => {
    if (pinBaruInput.trim().length < 4) {
      Alert.alert('PIN Pendek', 'PIN minimal 4 angka.');
      return;
    }
    setPinAdmin(pinBaruInput.trim());
    await AsyncStorage.setItem('AURA_PIN_ADMIN_V2', pinBaruInput.trim());
    setPinBaruInput('');
    Alert.alert('Tersimpan', 'PIN Setup Admin berhasil diperbarui.');
  };

  // Validasi GPS & Mulai Kamera Belakang (Buka Toko / Closing)
  const mulaiFotoToko = async (jenis) => {
    if (!karyawanDipilih) {
      Alert.alert('Pilih Nama', 'Silakan pilih nama karyawan Anda terlebih dahulu.');
      return;
    }
    setLoadingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin GPS', 'GPS wajib aktif untuk foto Buka Toko & Closing.');
        setLoadingGps(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (pos.mocked) {
        Alert.alert('Peringatan', 'Terdeteksi lokasi palsu (Fake GPS)! Proses dibatalkan.');
        setLoadingGps(false);
        return;
      }

      const jarak = hitungJarakMeter(pos.coords.latitude, pos.coords.longitude, tokoAktif.latitude, tokoAktif.longitude);
      const alamatList = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      const alamatStr = alamatList
        ? `${alamatList.street || ''}, ${alamatList.district || ''}, ${alamatList.city || ''}`
        : `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;

      setInfoLokasi({
        jarak,
        dalamRadius: tokoAktif.isPengganti ? true : jarak <= tokoAktif.radiusMeter,
        alamat: alamatStr
      });
      setLoadingGps(false);

      if (!permissionKamera?.granted) {
        const res = await requestPermissionKamera();
        if (!res.granted) {
          Alert.alert('Izin Kamera', 'Kamera belakang wajib diizinkan.');
          return;
        }
      }
      setModeKamera(jenis); // 'BUKA_TOKO' atau 'CLOSING'
    } catch (e) {
      setLoadingGps(false);
      Alert.alert('Error GPS', 'Pastikan GPS HP aktif dan berada di area terbuka.');
    }
  };
    // Jepret Kamera Belakang (Buka Toko / Closing) & Tempel Watermark Permanen
  const jepretFotoToko = async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
    const jamStr = waktuSekarang.toTimeString().slice(0, 5);
    const tglStr = waktuSekarang.toLocaleDateString('id-ID');
    const bulanTahun = waktuSekarang.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const labelJenis = modeKamera === 'BUKA_TOKO' ? 'BUKA TOKO' : 'CLOSING TOKO';

    const recordBaru = {
      id: 'LOG-' + Date.now(),
      idToko: tokoAktif.id,
      namaToko: tokoAktif.nama,
      karyawan: karyawanDipilih,
      jenis: labelJenis,
      tanggal: tglStr,
      bulanTahun,
      jam: jamStr,
      jarakMeter: infoLokasi.jarak,
      statusRadius: infoLokasi.dalamRadius ? 'DALAM RADIUS' : 'LUAR RADIUS',
      alamat: infoLokasi.alamat,
      fotoUri: photo.uri
    };

    const updated = [recordBaru, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_ABSEN_LOG_V2', JSON.stringify(updated));
    setModeKamera(null);
    Alert.alert(`${labelJenis} Berhasil`, `Foto kamera belakang & watermark atas nama ${karyawanDipilih} tercatat jam ${jamStr}.`);
  };

  // Simpan Catatan Izin / Sakit / Libur
  const simpanCatatanIzin = async () => {
    if (!karyawanDipilih || !catatanIzin.trim()) {
      Alert.alert('Lengkapi Data', 'Pilih nama karyawan dan isi keterangan.');
      return;
    }
    const tglStr = waktuSekarang.toLocaleDateString('id-ID');
    const bulanTahun = waktuSekarang.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const recordIzin = {
      id: 'IZN-' + Date.now(),
      idToko: tokoAktif.id,
      namaToko: tokoAktif.nama,
      karyawan: karyawanDipilih,
      jenis: jenisCatatan,
      tanggal: tglStr,
      bulanTahun,
      jam: waktuSekarang.toTimeString().slice(0, 5),
      jarakMeter: 0,
      statusRadius: catatanIzin.trim(),
      alamat: '-',
      fotoUri: null
    };
    const updated = [recordIzin, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_ABSEN_LOG_V2', JSON.stringify(updated));
    setCatatanIzin('');
    Alert.alert('Tercatat', `Rincian ${jenisCatatan} untuk ${karyawanDipilih} berhasil disimpan.`);
  };

  // TAMPILAN KAMERA BELAKANG (BUKA TOKO & CLOSING)
  if (modeKamera) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView style={{ flex: 1 }} facing="back" ref={cameraRef}>
          <View style={styles.watermarkOverlay}>
            <Text style={styles.wmTitle}>
              AURA PERFUME - {modeKamera === 'BUKA_TOKO' ? 'BUKA TOKO (TERBUKA)' : 'CLOSING (TERTUTUP)'}
            </Text>
            <Text style={styles.wmText}>Toko: {tokoAktif.nama}</Text>
            <Text style={styles.wmText}>Karyawan: {karyawanDipilih}</Text>
            <Text style={styles.wmText}>Waktu: {waktuSekarang.toLocaleString('id-ID')}</Text>
            <Text style={styles.wmText}>Lokasi: {infoLokasi?.alamat} ({infoLokasi?.jarak}m)</Text>
          </View>
          <View style={styles.cameraControls}>
            <TouchableOpacity style={styles.btnBatalCam} onPress={() => setModeKamera(null)}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnJepret} onPress={jepretFotoToko}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                {modeKamera === 'BUKA_TOKO' ? 'JEPRET BUKA TOKO' : 'JEPRET CLOSING'}
              </Text>
            </TouchableOpacity>
          </View>
        </CameraView>
      </View>
    );
}
        // TAMPILAN MENU SETUP ADMIN (KHUSUS PEMILIK DENGAN PIN)
  if (bukaSetupAdmin) {
    const tokoKelola = daftarToko.find(t => t.id === idTokoKelolaKaryawan) || daftarToko;
    const bulanIniStr = waktuSekarang.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const logBulanIni = riwayatAbsen.filter(r => r.bulanTahun === bulanIniStr);

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.topUser}>⚙️ SETUP ADMIN</Text>
            <Text style={styles.topRole}>Pengaturan Toko, GPS, Karyawan & Rekap Bulanan</Text>
          </View>
          <TouchableOpacity style={styles.btnKeluar} onPress={() => setBukaSetupAdmin(false)}>
            <Text style={styles.logoutText}>Tutup</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.navBar}>
          <TouchableOpacity style={[styles.navBtn, tabAdmin === 'TOKO' && styles.navActive]} onPress={() => setTabAdmin('TOKO')}>
            <Text style={styles.navText}>Toko & GPS</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.navBtn, tabAdmin === 'KARYAWAN' && styles.navActive]} onPress={() => setTabAdmin('KARYAWAN')}>
            <Text style={styles.navText}>Karyawan</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.navBtn, tabAdmin === 'REKAP' && styles.navActive]} onPress={() => setTabAdmin('REKAP')}>
            <Text style={styles.navText}>Rekap Bulan</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ padding: 16 }}>
          {tabAdmin === 'TOKO' && (
            <View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Tambah Toko Baru</Text>
                <TextInput style={styles.input} placeholder="Nama Toko (misal: Toko 20 - Bintaro)" value={namaTokoBaru} onChangeText={setNamaTokoBaru} />
                <TextInput style={styles.input} placeholder="Password Masuk Toko (misal: 120)" value={passTokoBaru} onChangeText={setPassTokoBaru} />
                <TouchableOpacity style={styles.btnPrimary} onPress={tambahTokoBaru}>
                  <Text style={styles.btnText}>+ TAMBAH TOKO</Text>
                </TouchableOpacity>
              </View>

              {loadingGps && <ActivityIndicator size="large" color="#8c6239" style={{ marginVertical: 10 }} />}
              <Text style={styles.sectionTitle}>Daftar Toko ({daftarToko.length}) — Kunci GPS & Hapus</Text>
              {daftarToko.map(t => (
                <View key={t.id} style={styles.logCard}>
                  <Text style={styles.valueBold}>{t.nama} (Pass: {t.password})</Text>
                  <Text style={styles.descSmall}>GPS: {t.latitude.toFixed(5)}, {t.longitude.toFixed(5)}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity style={[styles.chip, styles.chipActive]} onPress={() => kunciLokasiGpsToko(t.id)}>
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: 'bold' }}>📍 Kunci GPS Toko Ini</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => hapusToko(t.id, t.nama)}>
                      <Text style={{ color: '#fff', fontSize: 11 }}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          {tabAdmin === 'KARYAWAN' && (
            <View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Pilih Toko untuk Atur Karyawan:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                  {daftarToko.map(t => (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.chip, { marginRight: 6 }, idTokoKelolaKaryawan === t.id && styles.chipActive]}
                      onPress={() => setIdTokoKelolaKaryawan(t.id)}
                    >
                      <Text style={{ color: idTokoKelolaKaryawan === t.id ? '#fff' : '#333', fontSize: 12 }}>{t.nama}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={styles.valueBold}>Karyawan di {tokoKelola?.nama}:</Text>
                {(tokoKelola?.karyawan || []).map((nama, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#eee' }}>
                    <Text style={styles.descSmall}>• {nama}</Text>
                    <TouchableOpacity onPress={() => hapusKaryawanDariToko(tokoKelola.id, idx)}>
                      <Text style={{ color: '#c0392b', fontSize: 12, fontWeight: 'bold' }}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                ))}

                <TextInput style={[styles.input, { marginTop: 12 }]} placeholder="Nama karyawan baru..." value={namaKaryawanBaru} onChangeText={setNamaKaryawanBaru} />
                <TouchableOpacity style={styles.btnPrimary} onPress={tambahKaryawanKeToko}>
                  <Text style={styles.btnText}>+ TAMBAH KARYAWAN KE TOKO INI</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Ganti PIN Setup Admin (Saat ini: {pinAdmin})</Text>
                <TextInput style={styles.input} placeholder="PIN Admin Baru (min 4 angka)" keyboardType="numeric" value={pinBaruInput} onChangeText={setPinBaruInput} />
                <TouchableOpacity style={styles.btnDark} onPress={gantiPinAdmin}>
                  <Text style={styles.btnText}>SIMPAN PIN BARU</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {tabAdmin === 'REKAP' && (
            <View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Ringkasan Laporan Bulan: {bulanIniStr}</Text>
                <Text style={styles.descSmall}>Total Buka Toko: {logBulanIni.filter(r => r.jenis === 'BUKA TOKO').length} kali</Text>
                <Text style={styles.descSmall}>Total Closing Toko: {logBulanIni.filter(r => r.jenis === 'CLOSING TOKO').length} kali</Text>
                <Text style={styles.descSmall}>Total Izin / Sakit / Libur: {logBulanIni.filter(r => ['IZIN', 'SAKIT', 'LIBUR'].includes(r.jenis)).length} catatan</Text>
              </View>

              <Text style={styles.sectionTitle}>Ringkasan per Toko ({bulanIniStr})</Text>
              {daftarToko.map(t => {
                const logT = logBulanIni.filter(r => r.idToko === t.id);
                return (
                  <View key={t.id} style={styles.logCard}>
                    <Text style={styles.valueBold}>{t.nama}</Text>
                    <Text style={styles.descSmall}>
                      Buka: {logT.filter(r => r.jenis === 'BUKA TOKO').length}x | Closing: {logT.filter(r => r.jenis === 'CLOSING TOKO').length}x | Izin/Libur: {logT.filter(r => ['IZIN', 'SAKIT', 'LIBUR'].includes(r.jenis)).length}x
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }
    // TAMPILAN DALAM TOKO SETELAH KARYAWAN MASUK
  if (tokoAktif) {
    const logTokoIni = riwayatAbsen.filter(r => r.idToko === tokoAktif.id);
    const fotoTerakhir = logTokoIni.find(r => r.fotoUri);

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.topUser}>{tokoAktif.nama}</Text>
            <Text style={styles.topRole}>Karyawan: {karyawanDipilih || 'Belum dipilih'}</Text>
          </View>
          <TouchableOpacity style={styles.btnKeluar} onPress={() => setTokoAktif(null)}>
            <Text style={styles.logoutText}>Keluar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.navBar}>
          <TouchableOpacity style={[styles.navBtn, tabToko === 'ABSEN' && styles.navActive]} onPress={() => setTabToko('ABSEN')}>
            <Text style={styles.navText}>Absen Toko</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.navBtn, tabToko === 'RINCIAN' && styles.navActive]} onPress={() => setTabToko('RINCIAN')}>
            <Text style={styles.navText}>Rincian & Izin</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ padding: 16 }}>
          {tabToko === 'ABSEN' && (
            <View>
              <View style={styles.card}>
                <Text style={styles.clockBig}>{waktuSekarang.toLocaleTimeString('id-ID')}</Text>
                <Text style={styles.dateSub}>{waktuSekarang.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Text>

                <Text style={styles.labelSmall}>PILIH NAMA KARYAWAN:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 }}>
                  {(tokoAktif.karyawan || []).map((nama, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.chip, karyawanDipilih === nama && styles.chipActive]}
                      onPress={() => setKaryawanDipilih(nama)}
                    >
                      <Text style={{ color: karyawanDipilih === nama ? '#fff' : '#333', fontWeight: 'bold', fontSize: 12 }}>{nama}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {loadingGps && <ActivityIndicator size="large" color="#8c6239" style={{ marginVertical: 10 }} />}

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                  <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={() => mulaiFotoToko('BUKA_TOKO')}>
                    <Text style={styles.btnText}>📷 BUKA TOKO</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => mulaiFotoToko('CLOSING')}>
                    <Text style={styles.btnText}>📷 CLOSING</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {fotoTerakhir && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Bukti Foto Terakhir ({fotoTerakhir.jenis})</Text>
                  <View style={{ position: 'relative' }}>
                    <Image source={{ uri: fotoTerakhir.fotoUri }} style={{ width: '100%', height: 260, borderRadius: 8 }} />
                    <View style={styles.watermarkSaved}>
                      <Text style={styles.wmTitle}>AURA PERFUME - {fotoTerakhir.jenis}</Text>
                      <Text style={styles.wmText}>{fotoTerakhir.namaToko} | {fotoTerakhir.karyawan}</Text>
                      <Text style={styles.wmText}>{fotoTerakhir.tanggal} {fotoTerakhir.jam} | {fotoTerakhir.alamat}</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          )}

          {tabToko === 'RINCIAN' && (
            <View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Catat Rincian Izin / Sakit / Libur</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                  {['IZIN', 'SAKIT', 'LIBUR'].map(j => (
                    <TouchableOpacity key={j} style={[styles.chip, jenisCatatan === j && styles.chipActive]} onPress={() => setJenisCatatan(j)}>
                      <Text style={{ color: jenisCatatan === j ? '#fff' : '#333', fontSize: 12 }}>{j}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput style={styles.input} placeholder="Tulis keterangan..." value={catatanIzin} onChangeText={setCatatanIzin} />
                <TouchableOpacity style={styles.btnPrimary} onPress={simpanCatatanIzin}>
                  <Text style={styles.btnText}>SIMPAN RINCIAN</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionTitle}>Rincian Riwayat {tokoAktif.nama}</Text>
              {logTokoIni.length === 0 ? (
                <Text style={styles.descSmall}>Belum ada rincian absensi di toko ini.</Text>
              ) : (
                logTokoIni.map(item => (
                  <View key={item.id} style={styles.logCard}>
                    <Text style={styles.valueBold}>{item.jenis} — {item.karyawan}</Text>
                    <Text style={styles.descSmall}>{item.tanggal} | Jam: {item.jam} | {item.statusRadius}</Text>
                    {item.alamat !== '-' && <Text style={styles.descSmall}>GPS: {item.alamat} ({item.jarakMeter}m)</Text>}
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
                  }
      // TAMPILAN AWAL: KOLOM-KOLOM TOKO 1-19 + PENGGANTI & GERIGI SETUP ADMIN POJOK BAWAH
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topUser}>AURA PERFUME</Text>
          <Text style={styles.topRole}>Pilih Toko untuk Absen Buka & Closing</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.gridContainer}>
        {daftarToko.map(toko => (
          <TouchableOpacity
            key={toko.id}
            style={[styles.tokoBox, toko.isPengganti && { backgroundColor: '#f3e5d8', borderColor: '#8c6239' }]}
            onPress={() => { setModalToko(toko); setInputPassToko(''); }}
          >
            <Text style={styles.tokoBoxTitle}>{toko.nama}</Text>
            <Text style={styles.tokoBoxSub}>{(toko.karyawan || []).length} Karyawan</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Tombol Gerigi Setup Admin di Pojok Kanan Bawah */}
      <TouchableOpacity style={styles.gearFab} onPress={() => { setModalPinAdmin(true); setInputPinAdmin(''); }}>
        <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>⚙️ Setup Admin</Text>
      </TouchableOpacity>

      {/* Popup Password Toko */}
      <Modal visible={!!modalToko} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>{modalToko?.nama}</Text>
            <Text style={[styles.descSmall, { marginBottom: 10 }]}>Masukkan password toko untuk masuk:</Text>
            <TextInput style={styles.input} placeholder="Password Toko" secureTextEntry value={inputPassToko} onChangeText={setInputPassToko} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => setModalToko(null)}>
                <Text style={styles.btnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={bukaTokoDenganPassword}>
                <Text style={styles.btnText}>Masuk</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Popup PIN Setup Admin */}
      <Modal visible={modalPinAdmin} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>⚙️ Setup Admin (Khusus Pemilik)</Text>
            <Text style={[styles.descSmall, { marginBottom: 10 }]}>Masukkan PIN rahasia (Default: 9999):</Text>
            <TextInput style={styles.input} placeholder="PIN Admin" keyboardType="numeric" secureTextEntry value={inputPinAdmin} onChangeText={setInputPinAdmin} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => setModalPinAdmin(false)}>
                <Text style={styles.btnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={bukaMenuSetupAdmin}>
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
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16,
    backgroundColor: '#8c6239'
  },
  topUser: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  topRole: { color: '#f3e5d8', fontSize: 12, marginTop: 2 },
  btnKeluar: { backgroundColor: '#6d4b2a', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  logoutText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 14, paddingBottom: 80 },
  tokoBox: { width: '48%', backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e5dcd2', elevation: 2 },
  tokoBoxTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  tokoBoxSub: { fontSize: 11, color: '#8c6239' },
  gearFab: { position: 'absolute', bottom: 20, right: 20, backgroundColor: '#2c2520', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 30, elevation: 5 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: '#fff', padding: 20, borderRadius: 12 },
  navBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  navBtn: { flex: 1, padding: 12, alignItems: 'center' },
  navActive: { borderBottomWidth: 3, borderColor: '#8c6239' },
  navText: { fontWeight: 'bold', fontSize: 13, color: '#333' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  clockBig: { fontSize: 32, fontWeight: 'bold', textAlign: 'center', color: '#2c2520' },
  dateSub: { fontSize: 13, color: '#777', textAlign: 'center', marginBottom: 14 },
  labelSmall: { fontSize: 11, color: '#8c6239', fontWeight: 'bold' },
  valueBold: { fontSize: 14, fontWeight: 'bold', color: '#222', marginVertical: 2 },
  descSmall: { fontSize: 12, color: '#555' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 12 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#eee' },
  chipActive: { backgroundColor: '#8c6239' },
  watermarkOverlay: { position: 'absolute', bottom: 100, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.65)', padding: 10, borderRadius: 8 },
  watermarkSaved: { position: 'absolute', bottom: 8, left: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.7)', padding: 8, borderRadius: 6 },
  wmTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 12 },
  wmText: { color: '#fff', fontSize: 11 },
  cameraControls: { position: 'absolute', bottom: 25, left: 20, right: 20, flexDirection: 'row', gap: 12 },
  btnBatalCam: { backgroundColor: '#555', padding: 14, borderRadius: 8, flex: 1, alignItems: 'center' },
  btnJepret: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, flex: 2, alignItems: 'center' }
});
              
