import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import * as Location from 'expo-location';
import {
  hitungJarakMeter,
  evaluasiWaktuAbsen,
  hitungRaporKaryawan,
  formatTanggalBaku,
  formatTanggalTampil,
  normalisasiTanggalStr,
} from '../utils/absenHelper';
import KameraAbsen from '../components/KameraAbsen';

export default function KaryawanScreen({
  karyawan,
  lokasiAktif,
  daftarLokasi,
  riwayatAbsen,
  daftarLibur,
  waktuSekarang,
  jumlahAntreanOffline = 0,
  onTambahAbsen,
  onSimpanAbsen,
  onAjukanLibur,
  onAjukanBanyakLibur,
  onAjukanHapusLibur,
  onKembali,
  onKeluar,
}) {
  const [sedangCekGps, setSedangCekGps] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [dataSiapFoto, setDataSiapFoto] = useState(null);
  const [shiftDipilih, setShiftDipilih] = useState(1);
  const [modePusat, setModePusat] = useState(false);
  const [modalLibur, setModalLibur] = useState(false);
  const [tglLiburInput, setTglLiburInput] = useState('');
  const [alasanLibur, setAlasanLibur] = useState('');

  const tombolKeluar = onKembali || onKeluar || (() => {});
  const simpanAbsen = onTambahAbsen || onSimpanAbsen;

  const tglHariIni = formatTanggalBaku(waktuSekarang);
  const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);
  const isKantor = lokasiAktif.tipe === 'KANTOR';
  const rapor = hitungRaporKaryawan(karyawan, riwayatAbsen, daftarLibur);

  const jadwalAktif =
    shiftDipilih === 2 && lokasiAktif.jumlahShift === 2
      ? { buka: lokasiAktif.jamBuka2 || '13:00', tutup: lokasiAktif.jamTutup2 || '22:00' }
      : { buka: lokasiAktif.jamBuka1 || lokasiAktif.jamBuka || '10:00', tutup: lokasiAktif.jamTutup1 || lokasiAktif.jamTutup || '22:00' };

  const logHariIniDiLokasi = riwayatAbsen.filter(
    (r) =>
      normalisasiTanggalStr(r.tanggal) === tglHariIni &&
      r.lokasiId === lokasiAktif.id &&
      (r.shift || 1) === shiftDipilih
  );

  const sudahBuka = logHariIniDiLokasi.some(
    (r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR'
  );
  const sudahTutup = logHariIniDiLokasi.some(
    (r) => r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR'
  );
  const mulaiProsesAbsen = async (jenis) => {
    setSedangCekGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin GPS Ditolak', 'Aktifkan izin lokasi untuk melakukan absensi.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      if (pos.mocked) {
        Alert.alert('Lokasi Palsu Terdeteksi', 'Matikan aplikasi lokasi palsu terlebih dahulu.');
        return;
      }
      const latCabang = Number(lokasiAktif.latitude ?? lokasiAktif.lat ?? 0);
      const lngCabang = Number(lokasiAktif.longitude ?? lokasiAktif.lon ?? 0);
      const jarak = hitungJarakMeter(
        pos.coords.latitude,
        pos.coords.longitude,
        latCabang,
        lngCabang
      );
      const batasRadius = Number(lokasiAktif.radiusMeter) || 50;
      if (jarak > batasRadius) {
        Alert.alert(
          'Di Luar Radius Cabang',
          `Jarak Anda ${jarak} meter dari ${lokasiAktif.nama} (maksimal ${batasRadius}m). Mendekatlah ke area toko lalu coba lagi.`
        );
        return;
      }
      const jamSaatIni = new Date().toTimeString().slice(0, 5);
      const infoWaktu = evaluasiWaktuAbsen(jenis, jamSaatIni, jadwalAktif.buka, jadwalAktif.tutup);

      setDataSiapFoto({
        jenis,
        tanggal: formatTanggalBaku(new Date()),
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
        shift: shiftDipilih,
        telatMenit: infoWaktu.telatMenit,
        statusTelat: infoWaktu.statusTelat,
        statusRadius: `DALAM RADIUS (${jarak}m)`,
        keterangan: modePusat ? 'Bantuan / Lintas Cabang' : '',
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
    setSedangKirim(true);
    try {
      if (simpanAbsen) {
        await simpanAbsen(payload);
      }
      Alert.alert('Absen Berhasil ✅', 'Foto & catatan absen tersimpan (otomatis dikirim ke catatan Google).');
    } finally {
      setSedangKirim(false);
    }
  };

  const kirimPengajuanLibur = () => {
    const tglBaku = normalisasiTanggalStr(tglLiburInput);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglBaku)) {
      Alert.alert('Format Tanggal Salah', 'Gunakan format DD/MM/YYYY (contoh: 05/12/2026).');
      return;
    }
    if (rapor.sisaLibur <= 0) {
      Alert.alert('Jatah Libur Habis', 'Sisa kuota libur bulanan Anda sudah 0 hari.');
      return;
    }
    const itemLibur = {
      id: `LBR-${Date.now()}`,
      karyawanId: karyawan.id,
      karyawanNama: karyawan.nama,
      namaKaryawan: karyawan.nama,
      lokasiNama: lokasiAktif.nama,
      namaLokasiAsal: lokasiAktif.nama,
      tanggal: tglBaku,
      tanggalDiminta: formatTanggalTampil(tglBaku),
      alasan: alasanLibur.trim() || 'Libur Rutin',
      status: 'MENUNGGU',
    };
    if (onAjukanLibur) onAjukanLibur(itemLibur);
    else if (onAjukanBanyakLibur) onAjukanBanyakLibur([itemLibur]);
    setTglLiburInput('');
    setAlasanLibur('');
    setModalLibur(false);
    Alert.alert('Terkirim', 'Pengajuan libur berhasil dikirim ke pengurus.');
  };
  if (dataSiapFoto) {
    return (
      <KameraAbsen
        infoAbsen={dataSiapFoto}
        onSelesai={handleSelesaiFoto}
        onBatal={() => setDataSiapFoto(null)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={tombolKeluar} style={styles.btnBack}>
          <Text style={styles.btnBackText}>← Keluar</Text>
        </TouchableOpacity>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.headerJam}>{jamSekarang}</Text>
          <Text style={styles.headerTgl}>{formatTanggalTampil(tglHariIni)}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.cardProfil}>
          <Text style={styles.namaKry}>{karyawan.nama}</Text>
          <Text style={styles.subLokasi}>📍 {lokasiAktif.nama} • Jadwal {jadwalAktif.buka} - {jadwalAktif.tutup}</Text>
          {jumlahAntreanOffline > 0 && (
            <View style={styles.bannerOffline}>
              <Text style={styles.bannerOfflineText}>
                ⏳ {jumlahAntreanOffline} absen/foto menunggu sinyal untuk dikirim
              </Text>
            </View>
          )}
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{rapor.hariHadir} hr</Text>
              <Text style={styles.statLbl}>Hadir</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: rapor.kaliTelat > 0 ? '#d97706' : '#15803d' }]}>
                {rapor.kaliTelat}x
              </Text>
              <Text style={styles.statLbl}>Telat</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{rapor.sisaLibur} hr</Text>
              <Text style={styles.statLbl}>Sisa Libur</Text>
            </View>
          </View>
        </View>

        {lokasiAktif.jumlahShift === 2 && (
          <View style={styles.shiftRow}>
            {[1, 2].map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.shiftBtn, shiftDipilih === s && styles.shiftBtnAktif]}
                onPress={() => setShiftDipilih(s)}
              >
                <Text style={[styles.shiftText, shiftDipilih === s && { color: '#fff' }]}>
                  Shift {s} ({s === 1 ? (lokasiAktif.jamBuka1 || lokasiAktif.jamBuka) : lokasiAktif.jamBuka2})
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={[styles.togglePusat, modePusat && styles.togglePusatAktif]}
          onPress={() => setModePusat(!modePusat)}
        >
          <Text style={[styles.togglePusatText, modePusat && { color: '#fff' }]}>
            {modePusat ? '✓ Mode Bantuan / Lintas Cabang Aktif' : '🏢 Sedang Bantuan dari Pusat / Cabang Lain?'}
          </Text>
        </TouchableOpacity>

        {(sedangCekGps || sedangKirim) ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#8c6239" />
            <Text style={styles.loadingText}>
              {sedangCekGps ? 'Memeriksa titik lokasi cabang...' : 'Mengirim foto & catatan absen...'}
            </Text>
          </View>
        ) : (
          <View style={styles.aksiGrid}>
            <TouchableOpacity
              style={[styles.btnAbsen, { backgroundColor: sudahBuka ? '#94a3b8' : '#15803d' }]}
              disabled={sudahBuka}
              onPress={() => mulaiProsesAbsen(isKantor ? 'MASUK KANTOR' : 'BUKA TOKO')}
            >
              <Text style={styles.btnAbsenTitle}>{isKantor ? '🏢 MASUK KANTOR' : '🔓 BUKA TOKO'}</Text>
              <Text style={styles.btnAbsenSub}>{sudahBuka ? 'Sudah Absen Masuk' : `Jadwal ${jadwalAktif.buka}`}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnAbsen, { backgroundColor: !sudahBuka || sudahTutup ? '#94a3b8' : '#8c6239' }]}
              disabled={!sudahBuka || sudahTutup}
              onPress={() => mulaiProsesAbsen(isKantor ? 'PULANG KANTOR' : 'CLOSING TOKO')}
            >
              <Text style={styles.btnAbsenTitle}>{isKantor ? '🏠 PULANG KANTOR' : '🔒 CLOSING TOKO'}</Text>
              <Text style={styles.btnAbsenSub}>{sudahTutup ? 'Sudah Closing' : `Jadwal ${jadwalAktif.tutup}`}</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.btnLibur} onPress={() => setModalLibur(true)}>
          <Text style={styles.btnLiburText}>📅 Ajukan / Kelola Jadwal Libur ({rapor.sisaLibur} Sisa)</Text>
        </TouchableOpacity>

        <Text style={styles.secTitle}>Riwayat Absen Anda</Text>
        {riwayatAbsen.filter((r) => r.karyawanId === karyawan.id).slice(0, 8).map((item) => (
          <View key={item.id} style={styles.logItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.logJenis}>{item.jenis} • {item.lokasiNama || item.namaLokasi}</Text>
              <Text style={styles.logTgl}>{formatTanggalTampil(item.tanggal)} • Jam {item.jamServer || item.jam}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: (item.telatMenit || 0) > 0 ? '#fef3c7' : '#dcfce7' }]}>
              <Text style={[styles.badgeText, { color: (item.telatMenit || 0) > 0 ? '#b45309' : '#15803d' }]}>
                {item.statusTelat || 'OK'}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <Modal visible={modalLibur} transparent animationType="slide" onRequestClose={() => setModalLibur(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>📅 Pengajuan Libur Karyawan</Text>
            <TextInput
              style={styles.input}
              placeholder="Tanggal Libur (DD/MM/YYYY, misal 05/12/2026)"
              value={tglLiburInput}
              onChangeText={setTglLiburInput}
            />
            <TextInput
              style={styles.input}
              placeholder="Keterangan / Alasan Libur"
              value={alasanLibur}
              onChangeText={setAlasanLibur}
            />
            <TouchableOpacity style={styles.btnSubmit} onPress={kirimPengajuanLibur}>
              <Text style={styles.btnSubmitText}>Kirim Pengajuan Libur</Text>
            </TouchableOpacity>
            {daftarLibur.filter((l) => l.karyawanId === karyawan.id).map((l) => (
              <View key={l.id} style={styles.liburRow}>
                <Text style={{ fontSize: 12, fontWeight: '700' }}>{formatTanggalTampil(l.tanggal || l.tanggalDiminta)} ({l.status})</Text>
                {l.status === 'DISETUJUI' && (
                  <TouchableOpacity onPress={() => onAjukanHapusLibur && onAjukanHapusLibur(l.id)}>
                    <Text style={{ color: '#dc2626', fontSize: 12, fontWeight: '700' }}>Ajukan Batal</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={{ marginTop: 12, alignItems: 'center' }} onPress={() => setModalLibur(false)}>
              <Text style={{ color: '#64748b', fontWeight: '700' }}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  header: { backgroundColor: '#8c6239', paddingTop: 46, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnBack: { backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
  btnBackText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  headerJam: { color: '#fff', fontSize: 20, fontWeight: '900' },
  headerTgl: { color: '#f3e5d8', fontSize: 12, fontWeight: '600' },
  scroll: { padding: 16, paddingBottom: 32 },
  cardProfil: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14, elevation: 2 },
  namaKry: { fontSize: 18, fontWeight: '900', color: '#2c2520' },
  subLokasi: { fontSize: 12, color: '#6b5b4f', marginTop: 4 },
  bannerOffline: { backgroundColor: '#fef3c7', padding: 8, borderRadius: 8, marginTop: 10 },
  bannerOfflineText: { color: '#92400e', fontSize: 11, fontWeight: '700' },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  statBox: { alignItems: 'center', flex: 1 },
  statVal: { fontSize: 16, fontWeight: '900', color: '#8c6239' },
  statLbl: { fontSize: 11, color: '#64748b', marginTop: 2 },
  shiftRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  shiftBtn: { flex: 1, backgroundColor: '#fff', paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  shiftBtnAktif: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  shiftText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  togglePusat: { backgroundColor: '#fff', padding: 11, borderRadius: 10, marginBottom: 14, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  togglePusatAktif: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  togglePusatText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  loadingCard: { backgroundColor: '#fff', padding: 24, borderRadius: 16, alignItems: 'center', marginBottom: 14 },
  loadingText: { marginTop: 10, fontSize: 13, fontWeight: '700', color: '#8c6239', textAlign: 'center' },
  aksiGrid: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  btnAbsen: { flex: 1, padding: 18, borderRadius: 16, alignItems: 'center', elevation: 3 },
  btnAbsenTitle: { color: '#fff', fontWeight: '900', fontSize: 14 },
  btnAbsenSub: { color: 'rgba(255,255,255,0.9)', fontSize: 11, marginTop: 4 },
  btnLibur: { backgroundColor: '#fff', padding: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#8c6239', marginBottom: 18 },
  btnLiburText: { color: '#8c6239', fontWeight: '800', fontSize: 13 },
  secTitle: { fontSize: 14, fontWeight: '800', color: '#2c2520', marginBottom: 10 },
  logItem: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  logJenis: { fontSize: 13, fontWeight: '800', color: '#2c2520' },
  logTgl: { fontSize: 11, color: '#64748b', marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#2c2520', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, marginBottom: 10, fontSize: 13 },
  btnSubmit: { backgroundColor: '#8c6239', padding: 12, borderRadius: 10, alignItems: 'center', marginBottom: 12 },
  btnSubmitText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  liburRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
});
