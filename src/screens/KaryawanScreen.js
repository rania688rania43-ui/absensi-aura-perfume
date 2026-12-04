import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet,
  Alert, ActivityIndicator, Platform, StatusBar, Image, Modal, TextInput
} from 'react-native';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import {
  hitungJarakMeter,
  evaluasiWaktuAbsen,
  hitungRaporKaryawan,
  formatTanggalBaku,
  formatTanggalTampil,
  formatJamBersih,
  normalisasiTanggalStr,
  keMenit,
  DEFAULT_BOBOT_POIN,
} from '../utils/absenHelper';
import KameraAbsen from '../components/KameraAbsen';
import PanelPerbaikanToko from '../components/PanelPerbaikanToko';
import JadwalLiburKaryawan from '../../JadwalLiburKaryawan';
import { PanelRaporAdmin } from './AdminRaporDanExcel';

const DAFTAR_AREA_BERSIH = [
  { key: 'mejaRacik', label: '1. Meja Racik', ikon: '🧪' },
  { key: 'etalaseBibit', label: '2. Etalase Bibit', ikon: '🧴' },
];

export default function KaryawanScreen({
  karyawan,
  lokasiAktif,
  shiftAwal = 1,
  daftarLokasi,
  daftarKaryawan = [],
  riwayatAbsen,
  daftarLibur,
  daftarPerbaikan = [],
  tiketPerbaikanAktif = null,
  onSimpanPerbaikan,
  onKerjakanPerbaikan,
  bobotPoin = DEFAULT_BOBOT_POIN,
  waktuSekarang,
  jumlahAntreanOffline = 0,
  onTambahAbsen,
  onSimpanAbsen,
  onAjukanResetAbsen,
  onAjukanBanyakLibur,
  onAjukanHapusLibur,
  onKembali,
  onKeluar,
}) {
  const [tabAktif, setTabAktif] = useState('ABSEN');
  const [sedangCekGps, setSedangCekGps] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [dataSiapFoto, setDataSiapFoto] = useState(null);
  const [modeTugas, setModeTugas] = useState(null); // null | 'RENOVASI' | 'CEK_STOK' | 'BANTUAN'
  const [modalPilihTugas, setModalPilihTugas] = useState(false);
  const [modalLaporanRenovasi, setModalLaporanRenovasi] = useState(false);
  const [catatanRenovasi, setCatatanRenovasi] = useState('');
  const modeRenovasi = Boolean(modeTugas);
  const [izinKamera, mintaIzinKamera] = useCameraPermissions();
  const kameraBersihRef = React.useRef(null);
  const [areaKameraAktif, setAreaKameraAktif] = useState(null); // { key, label, berurutan }
  const [fotoKebersihan, setFotoKebersihan] = useState({
    mejaRacik: '',
    etalaseBibit: '',
    ruangTengah: '',
    ruangCustomer: '',
  });
  const isShiftLembur = shiftAwal === '1_LEMBUR';
  const shiftAngka = isShiftLembur ? 1 : Number(shiftAwal) === 2 ? 2 : 1;

  useEffect(() => {
    setFotoKebersihan({ mejaRacik: '', etalaseBibit: '', ruangTengah: '', ruangCustomer: '' });
    if (tiketPerbaikanAktif && String(tiketPerbaikanAktif.lokasiId) === String(lokasiAktif?.id)) {
      setModeTugas('RENOVASI');
      setTabAktif('ABSEN');
    }
  }, [lokasiAktif?.id, shiftAwal, tiketPerbaikanAktif?.id]);

  const tombolKeluar = onKembali || onKeluar || (() => {});
  const simpanAbsen = onTambahAbsen || onSimpanAbsen;

  const tglHariIni = formatTanggalBaku(waktuSekarang);
  const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);
  const isKantor = lokasiAktif.tipe === 'KANTOR';
  const rapor = hitungRaporKaryawan(karyawan, riwayatAbsen, daftarLibur, null, bobotPoin, daftarPerbaikan);

  const buka1 = formatJamBersih(lokasiAktif.jamBuka1 || lokasiAktif.jamBuka, '10:00');
  const tutup1 = formatJamBersih(lokasiAktif.jamTutup1 || lokasiAktif.jamTutup, '22:00');
  const buka2 = formatJamBersih(lokasiAktif.jamBuka2, '13:00');
  const tutup2 = formatJamBersih(lokasiAktif.jamTutup2, '22:00');

  const isDuaShiftToko = Number(lokasiAktif.jumlahShift) === 2;
  const jadwalAktif = isShiftLembur
    ? { buka: buka1, tutup: tutup2 }
    : shiftAngka === 2 && isDuaShiftToko
    ? { buka: buka2, tutup: tutup2 }
    : { buka: buka1, tutup: tutup1 };

  const namaBersihKaryawan = String(karyawan.nama || '').replace(/\s*\(Jaga dari [^)]+\)/gi, '').trim();
  const dKemarin = new Date(waktuSekarang.getFullYear(), waktuSekarang.getMonth(), waktuSekarang.getDate() - 1);
  const tglEfektifCek = waktuSekarang.getHours() < 7 ? formatTanggalBaku(dKemarin) : tglHariIni;
  const logKaryawanHariIniSemuaCabang = (riwayatAbsen || []).filter(
    (r) =>
      normalisasiTanggalStr(r.tanggal) === tglEfektifCek &&
      String(r.karyawanId) === String(karyawan.id) &&
      (r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR')
  );

  const logHariIniDiLokasi = (riwayatAbsen || []).filter(
    (r) =>
      normalisasiTanggalStr(r.tanggal) === tglEfektifCek &&
      !r.modeRenovasi &&
      (!isKantor || String(r.karyawanId) === String(karyawan.id)) &&
      (String(r.lokasiId) === String(lokasiAktif.id) ||
        String(r.namaLokasi || r.lokasiNama) === String(lokasiAktif.nama))
  );

  const logRenovasiHariIniSemua = logKaryawanHariIniSemuaCabang.filter(
    (r) => r.modeRenovasi && String(r.statusTelat || '').toUpperCase().includes('RENOVASI')
  );
  const logRenovasiLokasiIni = logRenovasiHariIniSemua.filter(
    (r) =>
      String(r.lokasiId) === String(lokasiAktif.id) ||
      String(r.namaLokasi || r.lokasiNama) === String(lokasiAktif.nama)
  );
  const adaRenovasiDiLokasiIni = logRenovasiLokasiIni.length > 0;
  const sudahClosingRenovasiLokasiIni = (riwayatAbsen || []).some(
    (r) =>
      normalisasiTanggalStr(r.tanggal) === tglEfektifCek &&
      String(r.karyawanId) === String(karyawan.id) &&
      (r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR') &&
      (String(r.lokasiId) === String(lokasiAktif.id) ||
        String(r.namaLokasi || r.lokasiNama) === String(lokasiAktif.nama))
  );

  const sudahMasukDiCabangLain =
    !isShiftLembur &&
    modeTugas !== 'CEK_STOK' &&
    logKaryawanHariIniSemuaCabang.some(
      (r) =>
        String(r.lokasiId) !== String(lokasiAktif.id) &&
        String(r.namaLokasi || r.lokasiNama) !== String(lokasiAktif.nama)
    );

  const sudahAbsenModeIniDiLokasi =
    modeRenovasi &&
    modeTugas !== 'CEK_STOK' &&
    logKaryawanHariIniSemuaCabang.some(
      (r) =>
        String(r.lokasiId) === String(lokasiAktif.id) ||
        String(r.namaLokasi || r.lokasiNama) === String(lokasiAktif.nama)
    );

  const logSesuaiShift = isDuaShiftToko
    ? logHariIniDiLokasi.filter((r) => Number(r.shift || 1) === shiftAngka || r.isShiftLembur)
    : logHariIniDiLokasi;
  const sudahBuka =
    sudahMasukDiCabangLain ||
    sudahAbsenModeIniDiLokasi ||
    (!modeRenovasi &&
      logSesuaiShift.some((r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR'));
  const sudahTutup = adaRenovasiDiLokasiIni
    ? sudahClosingRenovasiLokasiIni
    : !modeRenovasi &&
      logSesuaiShift.some(
        (r) =>
          (r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR') &&
          (isShiftLembur ? Number(r.shift || 1) === 2 || r.isShiftLembur : Number(r.shift || 1) === shiftAngka)
      );

  const wajibFotoKebersihan = !isKantor && !modeRenovasi && shiftAngka === 1 && !sudahBuka;
  const jumlahFotoKebersihan = DAFTAR_AREA_BERSIH.filter((a) => Boolean(fotoKebersihan[a.key])).length;
  const kebersihanLengkap = !wajibFotoKebersihan || jumlahFotoKebersihan === 2;
  const bukaKameraArea = async (areaObj, berurutan = false) => {
    if (Platform.OS === 'web') {
      try {
        const res = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
        if (res.canceled || !res.assets || res.assets.length === 0) return;
        const uri = res.assets.at(0)?.uri || '';
        if (!uri) return;
        setFotoKebersihan((prev) => ({ ...prev, [areaObj.key]: uri }));
      } catch (e) {
        if (typeof window !== 'undefined') window.alert('Gagal membuka kamera HP. Pastikan memori HP tidak penuh.');
      }
      return;
    }
    if (!izinKamera?.granted) {
      const res = await mintaIzinKamera();
      if (!res?.granted) {
        Alert.alert('Izin Kamera Ditolak', 'Aktifkan izin kamera untuk mengambil foto kebersihan toko.');
        return;
      }
    }
    setAreaKameraAktif({ ...areaObj, berurutan });
  };

  const ambilFotoKebersihanDariKameraHp = async () => {
    if (!areaKameraAktif) return;
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const uri = res.assets.at(0)?.uri || '';
      if (!uri) return;
      const mapBaru = { ...fotoKebersihan, [areaKameraAktif.key]: uri };
      setFotoKebersihan(mapBaru);
      if (areaKameraAktif.berurutan) {
        const berikut = DAFTAR_AREA_BERSIH.find((a) => !mapBaru[a.key]);
        if (berikut) {
          setAreaKameraAktif({ ...berikut, berurutan: true });
          return;
        }
      }
      setAreaKameraAktif(null);
    } catch (e) {
      Alert.alert('Gagal Memilih Foto', 'Silakan coba lagi.');
    }
  };

  const ambilSatuFotoKebersihan = (keyArea) => {
    const found = DAFTAR_AREA_BERSIH.find((a) => a.key === keyArea);
    if (found) bukaKameraArea(found, false);
  };

  const mulaiFotoKebersihanBerurutan = () => {
    const pertamaKosong = DAFTAR_AREA_BERSIH.find((a) => !fotoKebersihan[a.key]) || DAFTAR_AREA_BERSIH.at(0);
    if (pertamaKosong) bukaKameraArea(pertamaKosong, true);
  };

  const jepretFotoKebersihanSekarang = async () => {
    if (!kameraBersihRef.current || !areaKameraAktif) return;
    try {
      const hasil = await kameraBersihRef.current.takePictureAsync({ quality: 0.55 });
      const uri = hasil?.uri || '';
      if (!uri) return;
      const mapBaru = { ...fotoKebersihan, [areaKameraAktif.key]: uri };
      setFotoKebersihan(mapBaru);
      if (areaKameraAktif.berurutan) {
        const berikut = DAFTAR_AREA_BERSIH.find((a) => !mapBaru[a.key]);
        if (berikut) {
          setAreaKameraAktif({ ...berikut, berurutan: true });
          return;
        }
      }
      setAreaKameraAktif(null);
    } catch (e) {
      Alert.alert('Gagal Memotret', 'Coba ketuk tombol potret sekali lagi.');
    }
  };

  const mulaiProsesAbsen = async (jenis) => {
    const isJenisBuka = jenis === 'BUKA TOKO' || jenis === 'MASUK KANTOR';
    if (isJenisBuka && !kebersihanLengkap) {
      Alert.alert(
        'Foto Kebersihan Belum Lengkap',
        `Wajib ambil 2 foto kebersihan area toko terlebih dahulu (${jumlahFotoKebersihan}/2 selesai).`
      );
      return;
    }
    if (isJenisBuka && sudahBuka) {
      Alert.alert('Sudah Absen Masuk', 'Absen buka/masuk untuk shift ini sudah tercatat dan terkunci.');
      return;
    }
    if (!isJenisBuka && sudahTutup) {
      Alert.alert('Sudah Closing', 'Absen closing/pulang untuk shift ini sudah tercatat dan terkunci.');
      return;
    }
    setSedangCekGps(true);
    try {
      let latUser = 0;
      let lngUser = 0;
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        const posWeb = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 10000,
          });
        });
        latUser = posWeb.coords.latitude;
        lngUser = posWeb.coords.longitude;
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Izin GPS Ditolak', 'Aktifkan izin lokasi untuk melakukan absensi.');
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (pos.mocked) {
          Alert.alert('Lokasi Palsu Terdeteksi', 'Matikan aplikasi lokasi palsu terlebih dahulu.');
          return;
        }
        latUser = pos.coords.latitude;
        lngUser = pos.coords.longitude;
      }
      const latCabang = Number(lokasiAktif.latitude ?? lokasiAktif.lat ?? 0);
      const lngCabang = Number(lokasiAktif.longitude ?? lokasiAktif.lon ?? 0);
      const jarak = hitungJarakMeter(latUser, lngUser, latCabang, lngCabang);
      const batasRadius = Number(lokasiAktif.radiusMeter) || 50;
      if (jarak > batasRadius) {
        Alert.alert(
          'Di Luar Radius Cabang',
          `Jarak Anda ${jarak} meter dari ${lokasiAktif.nama} (maksimal ${batasRadius}m). Mendekatlah ke area toko lalu coba lagi.`
        );
        return;
      }
      const isClosingRenovasi = !isJenisBuka && (modeTugas === 'RENOVASI' || adaRenovasiDiLokasiIni);
      if (isClosingRenovasi && !catatanRenovasi.trim()) {
        setSedangCekGps(false);
        setModalLaporanRenovasi(true);
        return;
      }

      const jamSaatIni = new Date().toTimeString().slice(0, 5);
      const toleransiCabang = Number(lokasiAktif.toleransiTelat) || 0;
      const labelStatusTugas =
        modeTugas === 'RENOVASI' || isClosingRenovasi
          ? 'DINAS: RENOVASI'
          : modeTugas === 'CEK_STOK'
          ? 'DINAS: CEK STOK'
          : modeTugas === 'BANTUAN'
          ? 'DINAS: BANTUAN TOKO'
          : 'DINAS / TUGAS LAPANGAN';
      const infoWaktu =
        modeRenovasi || isClosingRenovasi
          ? { telatMenit: 0, statusTelat: labelStatusTugas, diLuarJam: false }
          : evaluasiWaktuAbsen(jenis, jamSaatIni, jadwalAktif.buka, jadwalAktif.tutup, toleransiCabang);

      const waktuAbsenObj = new Date();
      const isClosingLewatTengahMalam =
        (jenis === 'CLOSING TOKO' || jenis === 'PULANG KANTOR') && waktuAbsenObj.getHours() < 7;
      if (isClosingLewatTengahMalam) {
        waktuAbsenObj.setDate(waktuAbsenObj.getDate() - 1);
      }

      const ketList = [];
      if (isShiftLembur) ketList.push('Shift 1 + Lembur');
      if (modeTugas === 'RENOVASI' || isClosingRenovasi) ketList.push('Mode Renovasi');
      else if (modeTugas === 'CEK_STOK') ketList.push('Mode Cek Stok (Auto-Closing)');
      else if (modeTugas === 'BANTUAN') ketList.push('Mode Bantuan Toko (Auto-Closing)');
      if (isClosingRenovasi && catatanRenovasi.trim()) {
        ketList.push(`Laporan: ${catatanRenovasi.trim()}`);
      }

      setDataSiapFoto({
        jenis,
        tanggal: formatTanggalBaku(waktuAbsenObj),
        jam: jamSaatIni,
        jamJadwalBuka: jadwalAktif.buka,
        jamJadwalTutup: jadwalAktif.tutup,
        jarakMeter: jarak,
        lokasiId: lokasiAktif.id,
        lokasiNama: lokasiAktif.nama,
        namaLokasi: lokasiAktif.nama,
        karyawanId: karyawan.id,
        karyawanNama: karyawan.nama,
        karyawan: karyawan.nama,
        shift: shiftAngka,
        isShiftLembur,
        modeRenovasi: modeRenovasi || isClosingRenovasi,
        telatMenit: infoWaktu.telatMenit,
        statusTelat: infoWaktu.statusTelat,
        statusRadius:
          modeRenovasi || isClosingRenovasi ? `${labelStatusTugas} (${jarak}m)` : `DALAM RADIUS (${jarak}m)`,
        keterangan: ketList.join(' • '),
        fotoMejaRacik: isJenisBuka ? fotoKebersihan.mejaRacik : '',
        fotoEtalaseBibit: isJenisBuka ? fotoKebersihan.etalaseBibit : '',
        fotoRuangTengah: isJenisBuka ? fotoKebersihan.ruangTengah : '',
        fotoRuangCustomer: isJenisBuka ? fotoKebersihan.ruangCustomer : '',
      });
    } catch (e) {
      Alert.alert('GPS Tidak Terbaca', 'Pastikan GPS HP aktif dan berada di area terbuka.');
    } finally {
      setSedangCekGps(false);
    }
  };
  const handleSelesaiFoto = async ({ fotoTokoUri, fotoWajahUri }) => {
    if (!dataSiapFoto) return;
    const payload = {
      ...dataSiapFoto,
      id: `ABS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      fotoTokoUri,
      fotoWajahUri,
    };
    setDataSiapFoto(null);
    if (simpanAbsen) {
      Promise.resolve(simpanAbsen(payload)).catch(() => {});
    }

    if (onSimpanPerbaikan && (payload.modeRenovasi || tiketPerbaikanAktif)) {
      const tiketCocok =
        tiketPerbaikanAktif ||
        (daftarPerbaikan || []).find(
          (p) =>
            p.status !== 'SELESAI' &&
            (String(p.lokasiId) === String(lokasiAktif.id) || String(p.lokasiNama) === String(lokasiAktif.nama))
        );
      if (tiketCocok) {
        const isMasuk = payload.jenis === 'BUKA TOKO' || payload.jenis === 'MASUK KANTOR';
        onSimpanPerbaikan({
          ...tiketCocok,
          status: isMasuk ? 'DIKERJAKAN' : 'SELESAI',
          teknisiId: String(karyawan.id),
          teknisiNama: karyawan.nama,
          tanggalSelesai: isMasuk ? tiketCocok.tanggalSelesai : payload.tanggal,
          jamSelesai: isMasuk ? tiketCocok.jamSelesai : payload.jam,
          catatanSelesai: isMasuk ? tiketCocok.catatanSelesai : (catatanRenovasi.trim() || 'Perbaikan selesai'),
          fotoSesudahUri: isMasuk ? tiketCocok.fotoSesudahUri : fotoTokoUri,
        });
      }
    }

    setTimeout(() => {
      Alert.alert(
        'Absen Berhasil ✅',
        'Catatan & foto tersimpan di HP dan sedang dikirim ke Google di latar belakang.'
      );
    }, 150);
  };

  const konfirmasiAjukanReset = (item) => {
    Alert.alert(
      'Ajukan Reset Kunci Absen?',
      `Kirim permintaan reset untuk ${item.jenis} (${item.lokasiNama || item.namaLokasi}) ke Admin agar Anda bisa absen ulang?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Kirim ke Admin', onPress: () => { if (onAjukanResetAbsen) onAjukanResetAbsen(item.id); } }
      ]
    );
  };
  if (areaKameraAktif) {
    return (
      <View style={{ flex: 1, minHeight: '100%', backgroundColor: '#000' }}>
        <CameraView ref={kameraBersihRef} style={{ flex: 1, width: '100%', height: '100%' }} facing="back" />
        <View style={{ position: 'absolute', top: 44, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.7)', padding: 12, borderRadius: 10 }}>
          <Text style={{ color: '#f5d08a', fontWeight: 'bold', fontSize: 15, textAlign: 'center' }}>
            {areaKameraAktif.ikon} Foto Kebersihan: {areaKameraAktif.label}
          </Text>
          <Text style={{ color: '#fff', fontSize: 11, textAlign: 'center', marginTop: 3 }}>
            Arahkan kamera lalu ketuk POTRET (atau Kamera HP jika layar hitam)
          </Text>
        </View>
        <View style={{ position: 'absolute', bottom: 32, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity onPress={() => setAreaKameraAktif(null)} style={{ backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10 }}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>✕ Batal</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={ambilFotoKebersihanDariKameraHp} style={{ backgroundColor: '#2563eb', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10 }}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>📁 Kamera HP</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={jepretFotoKebersihanSekarang} style={{ backgroundColor: '#16a34a', paddingVertical: 14, paddingHorizontal: 22, borderRadius: 30, borderWidth: 3, borderColor: '#fff' }}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>📸 POTRET</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
  if (dataSiapFoto) {
    return <KameraAbsen infoAbsen={dataSiapFoto} onSelesai={handleSelesaiFoto} onBatal={() => setDataSiapFoto(null)} />;
  }

  const labelShiftBadge = isShiftLembur
    ? `🔥 Shift 1 + Lembur (${jadwalAktif.buka} - ${jadwalAktif.tutup})`
    : isDuaShiftToko
    ? `${shiftAngka === 2 ? '🌙 Shift 2' : '☀️ Shift 1'} (${jadwalAktif.buka} - ${jadwalAktif.tutup})`
    : `⏰ Jadwal ${jadwalAktif.buka} - ${jadwalAktif.tutup}`;

  const wajibClosingRenovasi = modeTugas === 'RENOVASI' || adaRenovasiDiLokasiIni;
  const isAutoClosingMode = isKantor || modeTugas === 'CEK_STOK' || modeTugas === 'BANTUAN';
  const mSkrgCek = waktuSekarang.getHours() * 60 + waktuSekarang.getMinutes();
  const mTutupCek = keMenit(jadwalAktif.tutup);
  const bolehJamClosing =
    wajibClosingRenovasi || (mTutupCek >= 1080 && mSkrgCek < 420 ? true : mSkrgCek >= mTutupCek - 30);
  const kunciBuka = sudahBuka || !kebersihanLengkap;
  const kunciClosing = isAutoClosingMode
    ? true
    : wajibClosingRenovasi
    ? !adaRenovasiDiLokasiIni || sudahTutup
    : !sudahBuka || sudahTutup || !bolehJamClosing;
  const ketClosing = isAutoClosingMode
    ? 'Auto-Closing Malam Ini'
    : sudahTutup
    ? 'Sudah Closing'
    : wajibClosingRenovasi
    ? adaRenovasiDiLokasiIni
      ? 'Wajib Foto & Keterangan Akhir'
      : 'Absen Masuk Renovasi Dulu'
    : !sudahBuka
    ? 'Wajib Buka Toko Dulu'
    : !bolehJamClosing
    ? `Aktif 30 Mnt Sebelum ${jadwalAktif.tutup}`
    : `Jadwal ${jadwalAktif.tutup}`;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={tombolKeluar} style={styles.btnBack}>
          <Text style={styles.btnBackText}>← Keluar</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginHorizontal: 10 }}>
          <Text style={styles.headerNama} numberOfLines={1}>👤 {namaBersihKaryawan}</Text>
          <Text style={styles.headerLokasi} numberOfLines={1}>📍 {lokasiAktif.nama}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.headerJam}>{jamSekarang}</Text>
          <Text style={styles.headerTgl}>{formatTanggalTampil(tglHariIni)}</Text>
        </View>
      </View>
      <View style={styles.subTabBar}>
        {Array.of(
          ['ABSEN', '📸 Absen', 0],
          ['LIBUR', '📅 Libur', 0],
          [
            'PERBAIKAN',
            '🛠️ Perbaikan',
            (daftarPerbaikan || []).filter((p) => {
              const st = String(p.status || '').toUpperCase();
              return st === 'MENUNGGU' || st === 'DIKERJAKAN';
            }).length,
          ],
          ['RAPOR', '🏆 Rapor', 0]
        ).map(([kode, lbl, jmlBadge]) => (
          <TouchableOpacity key={kode} style={[styles.subTabBtn, tabAktif === kode && styles.subTabBtnAktif]} onPress={() => setTabAktif(kode)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={[styles.subTabText, tabAktif === kode && styles.subTabTextAktif]}>{lbl}</Text>
              {jmlBadge > 0 && (
                <View style={{ backgroundColor: '#dc2626', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>{jmlBadge}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {tabAktif === 'LIBUR' ? (
        <JadwalLiburKaryawan karyawanAktif={karyawan} daftarLokasi={daftarLokasi} daftarLibur={daftarLibur} waktuSekarang={waktuSekarang} onAjukanBanyakLibur={onAjukanBanyakLibur} onAjukanHapusLibur={onAjukanHapusLibur} />
      ) : tabAktif === 'PERBAIKAN' ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <PanelPerbaikanToko
            modeAdmin={false}
            karyawanAktif={karyawan}
            lokasiAktif={lokasiAktif}
            daftarLokasi={daftarLokasi}
            daftarPerbaikan={daftarPerbaikan}
            waktuSekarang={waktuSekarang}
            onTambahPerbaikan={onSimpanPerbaikan}
            onUpdatePerbaikan={onSimpanPerbaikan}
          />
        </ScrollView>
      ) : tabAktif === 'RAPOR' ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <PanelRaporAdmin daftarKaryawan={daftarKaryawan} daftarLokasi={daftarLokasi} riwayatAbsen={riwayatAbsen} daftarLibur={daftarLibur} daftarPerbaikan={daftarPerbaikan} bobotPoin={bobotPoin} karyawanLoginId={karyawan.id} />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.cardProfil}>
            <Text style={styles.subLokasi}>📍 {lokasiAktif.nama} • {labelShiftBadge}</Text>
            {jumlahAntreanOffline > 0 && <View style={styles.bannerOffline}><Text style={styles.bannerOfflineText}>⏳ {jumlahAntreanOffline} absen/foto menunggu sinyal untuk dikirim</Text></View>}
            <View style={styles.statRow}>
              <View style={styles.statBox}><Text style={styles.statVal}>{rapor.hariHadir} hr</Text><Text style={styles.statLbl}>Hadir</Text></View>
              <View style={styles.statBox}><Text style={[styles.statVal, { color: rapor.kaliTelat > 0 ? '#d97706' : '#15803d' }]}>{rapor.kaliTelat}x</Text><Text style={styles.statLbl}>Telat</Text></View>
              <View style={styles.statBox}><Text style={[styles.statVal, { color: '#7c3aed' }]}>{rapor.totalPoin}</Text><Text style={styles.statLbl}>Poin</Text></View>
            </View>
          </View>

          {!isKantor && (
            <TouchableOpacity
              style={[styles.togglePusat, modeRenovasi && { backgroundColor: '#b45309', borderColor: '#b45309' }]}
              onPress={() => {
                if (modeRenovasi) {
                  setModeTugas(null);
                } else {
                  setModalPilihTugas(true);
                }
              }}
            >
              <Text style={[styles.togglePusatText, modeRenovasi && { color: '#fff' }]}>
                {modeTugas === 'RENOVASI'
                  ? '✓ Mode Renovasi Aktif (Wajib Closing + Laporan Kerja) • Ketuk Batal'
                  : modeTugas === 'CEK_STOK'
                  ? '✓ Mode Cek Stok / Keliling Aktif (Multi-Toko & Auto-Closing) • Ketuk Batal'
                  : modeTugas === 'BANTUAN'
                  ? '✓ Mode Bantuan Toko Aktif (Auto-Closing Malam) • Ketuk Batal'
                  : '🚗 Dinas / Tugas Lapangan? (Renovasi, Cek Stok, Bantuan Toko)'}
              </Text>
            </TouchableOpacity>
          )}
          <Modal visible={modalPilihTugas} transparent animationType="fade" onRequestClose={() => setModalPilihTugas(false)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
              <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 16 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 }}>
                  🚗 Pilih Jenis Tugas Lapangan
                </Text>
                <Text style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>
                  Pilih sesuai kegiatan hari ini agar aturan absen & closing menyesuaikan:
                </Text>

                {[
                  {
                    kode: 'RENOVASI',
                    judul: '🛠️ Renovasi Toko',
                    ket: 'Absen masuk & wajib closing di toko yang sama + isi foto & catatan hasil kerja.',
                  },
                  {
                    kode: 'CEK_STOK',
                    judul: '📦 Cek Stok / Keliling / Belanja',
                    ket: 'Bisa absen kunjungan berkali-kali di beberapa toko berbeda, otomatis ter-closing malam.',
                  },
                  {
                    kode: 'BANTUAN',
                    judul: '🤝 Bantuan Pusat / Toko',
                    ket: 'Membantu jaga di 1 toko, otomatis ter-closing malam tanpa perlu pencet closing.',
                  },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.kode}
                    style={{
                      backgroundColor: '#faf8f5',
                      borderWidth: 1,
                      borderColor: '#e5dcd2',
                      borderLeftWidth: 4,
                      borderLeftColor: '#b45309',
                      borderRadius: 10,
                      padding: 12,
                      marginBottom: 8,
                    }}
                    onPress={() => {
                      setModeTugas(item.kode);
                      setModalPilihTugas(false);
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2c2520' }}>{item.judul}</Text>
                    <Text style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{item.ket}</Text>
                  </TouchableOpacity>
                ))}

                <TouchableOpacity
                  style={{ backgroundColor: '#e9dfd4', padding: 10, borderRadius: 8, marginTop: 4 }}
                  onPress={() => setModalPilihTugas(false)}
                >
                  <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#2c2520' }}>Tutup</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <Modal visible={modalLaporanRenovasi} transparent animationType="fade" onRequestClose={() => setModalLaporanRenovasi(false)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
              <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 16 }}>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 }}>
                  🛠️ Laporan Penyelesaian Renovasi
                </Text>
                <Text style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
                  Tulis ringkasan hasil pengerjaan renovasi hari ini sebelum mengambil foto hasil akhir:
                </Text>
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: '#cbd5e1',
                    borderRadius: 8,
                    padding: 10,
                    minHeight: 80,
                    textAlignVertical: 'top',
                    backgroundColor: '#faf8f5',
                    marginBottom: 12,
                  }}
                  placeholder="Contoh: Pemasangan rak bibit selesai, lanjut perapian kabel besok..."
                  multiline
                  value={catatanRenovasi}
                  onChangeText={setCatatanRenovasi}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={{ flex: 1, backgroundColor: '#e9dfd4', padding: 11, borderRadius: 8 }}
                    onPress={() => setModalLaporanRenovasi(false)}
                  >
                    <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#2c2520' }}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ flex: 1, backgroundColor: '#15803d', padding: 11, borderRadius: 8 }}
                    onPress={() => {
                      if (!catatanRenovasi.trim()) {
                        Alert.alert('Keterangan Wajib Diisi', 'Tuliskan keterangan pekerjaan renovasi terlebih dahulu.');
                        return;
                      }
                      setModalLaporanRenovasi(false);
                      mulaiProsesAbsen(isKantor ? 'PULANG KANTOR' : 'CLOSING TOKO');
                    }}
                  >
                    <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#fff' }}>Lanjut Foto Akhir 📸</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
          {wajibFotoKebersihan && (
            <View style={styles.cleanCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={styles.cleanTitle}>🧹 Foto Kebersihan Toko ({jumlahFotoKebersihan}/2)</Text>
                <TouchableOpacity style={styles.cleanAllBtn} onPress={mulaiFotoKebersihanBerurutan}>
                  <Text style={styles.cleanAllBtnText}>📸 Foto Berurutan</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.cleanGrid}>
                {DAFTAR_AREA_BERSIH.map((area) => {
                  const uriArea = fotoKebersihan[area.key];
                  return (
                    <TouchableOpacity key={area.key} style={[styles.cleanSlot, uriArea && styles.cleanSlotDone]} onPress={() => ambilSatuFotoKebersihan(area.key)}>
                      {uriArea ? <Image source={{ uri: uriArea }} style={styles.cleanThumb} /> : <Text style={{ fontSize: 22 }}>{area.ikon}</Text>}
                      <Text style={styles.cleanSlotLabel}>{area.label}</Text>
                      <Text style={[styles.cleanSlotStatus, { color: uriArea ? '#15803d' : '#b45309' }]}>{uriArea ? '✅ Sudah Difoto' : 'Ketuk Foto'}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {(sedangCekGps || sedangKirim) ? (
            <View style={styles.loadingCard}><ActivityIndicator size="large" color="#8c6239" /><Text style={styles.loadingText}>{sedangCekGps ? 'Memeriksa titik lokasi cabang...' : 'Mengirim foto & catatan absen...'}</Text></View>
          ) : (
            <View style={styles.aksiGrid}>
              <TouchableOpacity style={[styles.btnAbsen, { backgroundColor: kunciBuka ? '#94a3b8' : '#15803d' }]} disabled={kunciBuka} onPress={() => mulaiProsesAbsen(isKantor ? 'MASUK KANTOR' : 'BUKA TOKO')}>
                <Text style={styles.btnAbsenTitle}>{isKantor ? '🏢 MASUK KANTOR' : '🔓 BUKA TOKO'}</Text>
                <Text style={styles.btnAbsenSub}>{sudahBuka ? 'Sudah Absen Masuk' : !kebersihanLengkap ? `Foto Kebersihan (${jumlahFotoKebersihan}/2)` : `Jadwal ${jadwalAktif.buka}`}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnAbsen, { backgroundColor: kunciClosing ? '#94a3b8' : '#8c6239' }]} disabled={kunciClosing} onPress={() => mulaiProsesAbsen(isKantor ? 'PULANG KANTOR' : 'CLOSING TOKO')}>
                <Text style={styles.btnAbsenTitle}>{isKantor ? '🏠 PULANG KANTOR' : '🔒 CLOSING TOKO'}</Text>
                <Text style={styles.btnAbsenSub}>{ketClosing}</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={styles.secTitle}>Riwayat Absen Anda</Text>
          {(riwayatAbsen || []).filter((r) => String(r.karyawanId) === String(karyawan.id)).slice(0, 8).map((item) => {
            const jamBersih = formatJamBersih(item.jamServer || item.jam, '00:00');
            return (
              <View key={item.id} style={styles.logItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.logJenis}>{item.jenis} • {item.lokasiNama || item.namaLokasi}</Text>
                  <Text style={styles.logTgl}>{formatTanggalTampil(item.tanggal)} • Jam {jamBersih}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: (Number(item.telatMenit) || 0) > 0 ? '#fef3c7' : '#dcfce7' }]}><Text style={[styles.badgeText, { color: (Number(item.telatMenit) || 0) > 0 ? '#b45309' : '#15803d' }]}>{item.statusTelat || 'OK'}</Text></View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  header: {
    backgroundColor: '#8c6239',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 46,
    paddingBottom: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  btnBack: { backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  btnBackText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  headerNama: { color: '#fff', fontSize: 15, fontWeight: '900' },
  headerLokasi: { color: '#f3e5d8', fontSize: 11, fontWeight: '600', marginTop: 1 },
  headerJam: { color: '#fff', fontSize: 18, fontWeight: '900' },
  headerTgl: { color: '#f3e5d8', fontSize: 11, fontWeight: '600' },
  subTabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5dcd2' },
  subTabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  subTabBtnAktif: { borderBottomWidth: 3, borderColor: '#8c6239', backgroundColor: '#faf6f0' },
  subTabText: { fontSize: 13, fontWeight: '800', color: '#777' },
  subTabTextAktif: { color: '#8c6239' },
  scroll: { padding: 14, paddingBottom: 100 },
  cardProfil: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, elevation: 2 },
  subLokasi: { fontSize: 12, color: '#6b5b4f', fontWeight: '700' },
  bannerOffline: { backgroundColor: '#fef3c7', padding: 8, borderRadius: 8, marginTop: 10 },
  bannerOfflineText: { color: '#92400e', fontSize: 11, fontWeight: '700' },
  statRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  statBox: { alignItems: 'center', flex: 1 },
  statVal: { fontSize: 15, fontWeight: '900', color: '#8c6239' },
  statLbl: { fontSize: 11, color: '#64748b', marginTop: 2 },
  togglePusat: { backgroundColor: '#fff', padding: 11, borderRadius: 10, marginBottom: 10, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  togglePusatAktif: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  togglePusatText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  cleanCard: { backgroundColor: '#fff', borderRadius: 14, padding: 12, marginBottom: 14, borderWidth: 1.5, borderColor: '#d97706', elevation: 2 },
  cleanTitle: { fontSize: 13, fontWeight: 'bold', color: '#92400e' },
  cleanAllBtn: { backgroundColor: '#d97706', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  cleanAllBtnText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  cleanGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  cleanSlot: { width: '48%', backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, alignItems: 'center' },
  cleanSlotDone: { backgroundColor: '#f0fdf4', borderColor: '#16a34a' },
  cleanThumb: { width: 54, height: 54, borderRadius: 8, marginBottom: 4 },
  cleanSlotLabel: { fontSize: 11, fontWeight: 'bold', color: '#2c2520', marginTop: 4, textAlign: 'center' },
  cleanSlotStatus: { fontSize: 10, fontWeight: '700', marginTop: 2 },
  loadingCard: { backgroundColor: '#fff', padding: 24, borderRadius: 16, alignItems: 'center', marginBottom: 14 },
  loadingText: { marginTop: 10, fontSize: 13, fontWeight: '700', color: '#8c6239', textAlign: 'center' },
  aksiGrid: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  btnAbsen: { flex: 1, padding: 16, borderRadius: 14, alignItems: 'center', elevation: 3 },
  btnAbsenTitle: { color: '#fff', fontWeight: '900', fontSize: 13 },
  btnAbsenSub: { color: 'rgba(255,255,255,0.9)', fontSize: 11, marginTop: 4, textAlign: 'center' },
  secTitle: { fontSize: 14, fontWeight: '800', color: '#2c2520', marginBottom: 8 },
  logItem: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  logJenis: { fontSize: 13, fontWeight: '800', color: '#2c2520' },
  logTgl: { fontSize: 11, color: '#64748b', marginTop: 2 },
  btnMintaReset: { marginTop: 6, backgroundColor: '#fee2e2', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' },
  btnMintaResetText: { fontSize: 11, fontWeight: '800', color: '#b91c1c' },
  textMenungguReset: { marginTop: 5, fontSize: 11, fontWeight: '700', color: '#b45309' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '800' },
});
