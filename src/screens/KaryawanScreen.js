import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import * as Location from 'expo-location';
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
import JadwalLiburKaryawan from '../../JadwalLiburKaryawan';
import { PanelRaporAdmin } from './AdminRaporDanExcel';

export default function KaryawanScreen({
  karyawan,
  lokasiAktif,
  daftarLokasi,
  daftarKaryawan = [],
  riwayatAbsen,
  daftarLibur,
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
  const [shiftDipilih, setShiftDipilih] = useState(1);
  const [modePusat, setModePusat] = useState(false);

  const tombolKeluar = onKembali || onKeluar || (() => {});
  const simpanAbsen = onTambahAbsen || onSimpanAbsen;

  const tglHariIni = formatTanggalBaku(waktuSekarang);
  const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);
  const isKantor = lokasiAktif.tipe === 'KANTOR';
  const rapor = hitungRaporKaryawan(karyawan, riwayatAbsen, daftarLibur);

  const buka1 = formatJamBersih(lokasiAktif.jamBuka1 || lokasiAktif.jamBuka, '10:00');
  const tutup1 = formatJamBersih(lokasiAktif.jamTutup1 || lokasiAktif.jamTutup, '22:00');
  const buka2 = formatJamBersih(lokasiAktif.jamBuka2, '13:00');
  const tutup2 = formatJamBersih(lokasiAktif.jamTutup2, '22:00');

  const jadwalAktif =
    Number(shiftDipilih) === 2 && Number(lokasiAktif.jumlahShift) === 2
      ? { buka: buka2, tutup: tutup2 }
      : { buka: buka1, tutup: tutup1 };

  const namaBersihKaryawan = String(karyawan.nama || '').replace(/\s*\(Jaga dari [^)]+\)/gi, '').trim();
  const dKemarin = new Date(waktuSekarang.getFullYear(), waktuSekarang.getMonth(), waktuSekarang.getDate() - 1);
  const tglEfektifCek = waktuSekarang.getHours() < 7 ? formatTanggalBaku(dKemarin) : tglHariIni;
  const logHariIniDiLokasi = (riwayatAbsen || []).filter(
    (r) =>
      normalisasiTanggalStr(r.tanggal) === tglEfektifCek &&
      (String(r.lokasiId) === String(lokasiAktif.id) ||
        String(r.namaLokasi || r.lokasiNama) === String(lokasiAktif.nama))
  );

  const isDuaShiftToko = Number(lokasiAktif.jumlahShift) === 2;
  const logSesuaiShift = isDuaShiftToko
    ? logHariIniDiLokasi.filter((r) => Number(r.shift || 1) === Number(shiftDipilih))
    : logHariIniDiLokasi;
  const sudahBuka = logSesuaiShift.some(
    (r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR'
  );
  const sudahTutup = logSesuaiShift.some(
    (r) => r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR'
  );

  const mulaiProsesAbsen = async (jenis) => {
    if ((jenis === 'BUKA TOKO' || jenis === 'MASUK KANTOR') && sudahBuka) {
      Alert.alert('Sudah Absen Masuk', 'Absen buka/masuk untuk shift ini sudah tercatat dan terkunci.');
      return;
    }
    if ((jenis === 'CLOSING TOKO' || jenis === 'PULANG KANTOR') && sudahTutup) {
      Alert.alert('Sudah Closing', 'Absen closing/pulang untuk shift ini sudah tercatat dan terkunci.');
      return;
    }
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
      const toleransiCabang = Number(lokasiAktif.toleransiTelat) || 0;
      const infoWaktu = evaluasiWaktuAbsen(jenis, jamSaatIni, jadwalAktif.buka, jadwalAktif.tutup, toleransiCabang);

      const waktuAbsenObj = new Date();
      const isClosingLewatTengahMalam =
        (jenis === 'CLOSING TOKO' || jenis === 'PULANG KANTOR') &&
        waktuAbsenObj.getHours() < 7;
      if (isClosingLewatTengahMalam) {
        waktuAbsenObj.setDate(waktuAbsenObj.getDate() - 1);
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
        shift: Number(shiftDipilih),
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

  const konfirmasiAjukanReset = (item) => {
    Alert.alert(
      'Ajukan Reset Kunci Absen?',
      `Kirim permintaan reset untuk ${item.jenis} (${item.lokasiNama || item.namaLokasi}) ke Admin agar Anda bisa absen ulang?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Kirim ke Admin',
          onPress: () => {
            if (onAjukanResetAbsen) onAjukanResetAbsen(item.id);
          }
        }
      ]
    );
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
        <TouchableOpacity
          style={[styles.subTabBtn, tabAktif === 'ABSEN' && styles.subTabBtnAktif]}
          onPress={() => setTabAktif('ABSEN')}
        >
          <Text style={[styles.subTabText, tabAktif === 'ABSEN' && styles.subTabTextAktif]}>
            📸 Absen
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.subTabBtn, tabAktif === 'LIBUR' && styles.subTabBtnAktif]}
          onPress={() => setTabAktif('LIBUR')}
        >
          <Text style={[styles.subTabText, tabAktif === 'LIBUR' && styles.subTabTextAktif]}>
            📅 Libur
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.subTabBtn, tabAktif === 'RAPOR' && styles.subTabBtnAktif]}
          onPress={() => setTabAktif('RAPOR')}
        >
          <Text style={[styles.subTabText, tabAktif === 'RAPOR' && styles.subTabTextAktif]}>
            🏆 Rapor
          </Text>
        </TouchableOpacity>
      </View>

      {tabAktif === 'LIBUR' ? (
        <JadwalLiburKaryawan
          karyawanAktif={karyawan}
          daftarLokasi={daftarLokasi}
          daftarLibur={daftarLibur}
          waktuSekarang={waktuSekarang}
          onAjukanBanyakLibur={onAjukanBanyakLibur}
          onAjukanHapusLibur={onAjukanHapusLibur}
        />
      ) : tabAktif === 'RAPOR' ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <PanelRaporAdmin
            daftarKaryawan={daftarKaryawan}
            daftarLokasi={daftarLokasi}
            riwayatAbsen={riwayatAbsen}
            daftarLibur={daftarLibur}
            bobotPoin={bobotPoin}
            karyawanLoginId={karyawan.id}
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.cardProfil}>
            <Text style={styles.subLokasi}>
              📍 {lokasiAktif.nama} • Jadwal {jadwalAktif.buka} - {jadwalAktif.tutup}
            </Text>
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
            </View>
          </View>

          {Number(lokasiAktif.jumlahShift) === 2 && (
            <View style={styles.shiftRow}>
              {Array.of(1, 2).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.shiftBtn, shiftDipilih === s && styles.shiftBtnAktif]}
                  onPress={() => setShiftDipilih(s)}
                >
                  <Text style={[styles.shiftText, shiftDipilih === s && { color: '#fff' }]}>
                    Shift {s} ({s === 1 ? buka1 : buka2})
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
              {(() => {
                const mSkrgCek = waktuSekarang.getHours() * 60 + waktuSekarang.getMinutes();
                const mTutupCek = keMenit(jadwalAktif.tutup);
                const bolehJamClosing =
                  mTutupCek >= 1080 && mSkrgCek < 420
                    ? true
                    : mSkrgCek >= mTutupCek - 30;
                const kunciClosing = !sudahBuka || sudahTutup || !bolehJamClosing;
                const ketClosing = sudahTutup
                  ? 'Sudah Closing'
                  : !sudahBuka
                  ? 'Wajib Buka Toko Dulu'
                  : !bolehJamClosing
                  ? `Aktif 30 Mnt Sebelum ${jadwalAktif.tutup}`
                  : `Jadwal ${jadwalAktif.tutup}`;
                return (
                  <TouchableOpacity
                    style={[styles.btnAbsen, { backgroundColor: kunciClosing ? '#94a3b8' : '#8c6239' }]}
                    disabled={kunciClosing}
                    onPress={() => mulaiProsesAbsen(isKantor ? 'PULANG KANTOR' : 'CLOSING TOKO')}
                  >
                    <Text style={styles.btnAbsenTitle}>{isKantor ? '🏠 PULANG KANTOR' : '🔒 CLOSING TOKO'}</Text>
                    <Text style={styles.btnAbsenSub}>{ketClosing}</Text>
                  </TouchableOpacity>
                );
              })()}
            </View>
          )}

          <Text style={styles.secTitle}>Riwayat Absen Anda</Text>
          {(riwayatAbsen || []).filter((r) => String(r.karyawanId) === String(karyawan.id)).slice(0, 8).map((item) => {
            const jamBersih = formatJamBersih(item.jamServer || item.jam, '00:00');
            const adalahHariIni = normalisasiTanggalStr(item.tanggal) === tglHariIni;
            const sedangAjukanReset = item.statusReset === 'AJUKAN_RESET';
            return (
              <View key={item.id} style={styles.logItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.logJenis}>{item.jenis} • {item.lokasiNama || item.namaLokasi}</Text>
                  <Text style={styles.logTgl}>{formatTanggalTampil(item.tanggal)} • Jam {jamBersih}</Text>
                  {adalahHariIni && !sedangAjukanReset && onAjukanResetAbsen && (
                    <TouchableOpacity style={styles.btnMintaReset} onPress={() => konfirmasiAjukanReset(item)}>
                      <Text style={styles.btnMintaResetText}>🙋 Salah Tekan / Ajukan Reset Kunci Absen</Text>
                    </TouchableOpacity>
                  )}
                  {sedangAjukanReset && (
                    <Text style={styles.textMenungguReset}>⏳ Menunggu persetujuan reset dari Admin</Text>
                  )}
                </View>
                <View style={[styles.badge, { backgroundColor: (Number(item.telatMenit) || 0) > 0 ? '#fef3c7' : '#dcfce7' }]}>
                  <Text style={[styles.badgeText, { color: (Number(item.telatMenit) || 0) > 0 ? '#b45309' : '#15803d' }]}>
                    {item.statusTelat || 'OK'}
                  </Text>
                </View>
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
  shiftRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  shiftBtn: { flex: 1, backgroundColor: '#fff', paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  shiftBtnAktif: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  shiftText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  togglePusat: { backgroundColor: '#fff', padding: 11, borderRadius: 10, marginBottom: 12, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  togglePusatAktif: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  togglePusatText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  loadingCard: { backgroundColor: '#fff', padding: 24, borderRadius: 16, alignItems: 'center', marginBottom: 14 },
  loadingText: { marginTop: 10, fontSize: 13, fontWeight: '700', color: '#8c6239', textAlign: 'center' },
  aksiGrid: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  btnAbsen: { flex: 1, padding: 16, borderRadius: 14, alignItems: 'center', elevation: 3 },
  btnAbsenTitle: { color: '#fff', fontWeight: '900', fontSize: 13 },
  btnAbsenSub: { color: 'rgba(255,255,255,0.9)', fontSize: 11, marginTop: 4 },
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
