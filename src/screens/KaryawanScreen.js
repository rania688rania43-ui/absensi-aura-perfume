import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, SafeAreaView
} from 'react-native';
import * as Location from 'expo-location';
import { useCameraPermissions } from 'expo-camera';
import KameraAbsen from '../components/KameraAbsen';
import TabLiburKaryawan from './TabLiburKaryawan';
import NotifikasiModal from '../components/NotifikasiModal';
import { hitungJarakMeter, evaluasiWaktuAbsen, cekStatusAbsenHariIni } from '../utils/absenHelper';

export default function KaryawanScreen({
  karyawan,
  lokasiAktif,
  daftarLokasi,
  riwayatAbsen,
  daftarLibur,
  waktuSekarang,
  onSimpanAbsen,
  onAjukanBanyakLibur,
  onAjukanHapusLibur,
  onKeluar
}) {
  const [tab, setTab] = useState('ABSEN');
  const [shiftDipilih, setShiftDipilih] = useState(1);
  const [modeKantor, setModeKantor] = useState('KANTOR');
  const [tokoRenovasiId, setTokoRenovasiId] = useState('TOKO-01');
  const [loadingGps, setLoadingGps] = useState(false);
  const [dataKamera, setDataKamera] = useState(null);
  const [modalNotif, setModalNotif] = useState(false);
  const [permissionKamera, requestPermissionKamera] = useCameraPermissions();

  const opsiShift = new Array(1, 2);
  const tglStr = waktuSekarang.toLocaleDateString('id-ID');
  const isKantor = lokasiAktif.tipe === 'KANTOR';
  const targetLokasiId = isKantor && modeKantor === 'RENOVASI' ? tokoRenovasiId : lokasiAktif.id;
  const statusHariIni = cekStatusAbsenHariIni(
    riwayatAbsen, karyawan.id, tglStr, targetLokasiId, isKantor ? modeKantor : 'TOKO'
  );

  const bukaKameraSetelahValidasi = async (jenisAksi, targetLok, jarak, alamatStr, infoWaktu) => {
    if (!permissionKamera?.granted) {
      const res = await requestPermissionKamera();
      if (!res.granted) return Alert.alert('Izin Kamera', 'Kamera wajib diizinkan.');
    }
    setDataKamera({ jenisAksi, targetLok, jarak, alamatStr, infoTelat: infoWaktu });
  };

  const mulaiProsesAbsen = async (jenisAksi) => {
    setLoadingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLoadingGps(false);
        return Alert.alert('Izin GPS', 'Aktifkan izin lokasi terlebih dahulu.');
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (pos.mocked) {
        setLoadingGps(false);
        return Alert.alert('Fake GPS Terdeteksi', 'Matikan aplikasi lokasi palsu!');
      }

      const targetLok = daftarLokasi.find((l) => l.id === targetLokasiId) || lokasiAktif;
      const jarak = hitungJarakMeter(pos.coords.latitude, pos.coords.longitude, targetLok.latitude, targetLok.longitude);
      if (jarak > (targetLok.radiusMeter || 50)) {
        setLoadingGps(false);
        return Alert.alert('Di Luar Radius', `Jarak Anda ${jarak}m dari ${targetLok.nama} (maks ${targetLok.radiusMeter}m).`);
      }

      const alamatList = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      const firstAlamat = alamatList && alamatList.length > 0 ? alamatList.at(0) : null;
      const alamatStr = firstAlamat ? `${firstAlamat.street || ''}, ${firstAlamat.district || ''}` : `${jarak}m dari titik`;

      const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);
      const jamBukaJadwal = shiftDipilih === 2 ? targetLok.jamBuka2 : targetLok.jamBuka1;
      const jamTutupJadwal = shiftDipilih === 2 ? targetLok.jamTutup2 : targetLok.jamTutup1;
      const infoWaktu = evaluasiWaktuAbsen(jenisAksi, jamSekarang, jamBukaJadwal, jamTutupJadwal);

      setLoadingGps(false);

      if (infoWaktu.diLuarJam) {
        Alert.alert(
          '⚠️ Di Luar Jam Operasional',
          `Saat ini pukul ${jamSekarang}, di luar jam jadwal (${jamBukaJadwal} - ${jamTutupJadwal}). Tetap lanjutkan absen?`,
          [
            { text: 'Batal', style: 'cancel' },
            { text: 'Ya, Lanjutkan', onPress: () => bukaKameraSetelahValidasi(jenisAksi, targetLok, jarak, alamatStr, infoWaktu) }
          ]
        );
        return;
      }

      bukaKameraSetelahValidasi(jenisAksi, targetLok, jarak, alamatStr, infoWaktu);
    } catch (e) {
      setLoadingGps(false);
      Alert.alert('Gagal GPS', 'Pastikan GPS HP Anda aktif.');
    }
  };

  const handleSelesaiFoto = (fotoTokoUri, fotoWajahUri) => {
    const jamStr = waktuSekarang.toTimeString().slice(0, 5);
    const bulanTahun = waktuSekarang.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    onSimpanAbsen({
      id: 'LOG-' + Date.now(),
      karyawanId: karyawan.id,
      karyawan: karyawan.nama,
      roleKaryawan: karyawan.role,
      lokasiId: dataKamera.targetLok.id,
      namaLokasi: dataKamera.targetLok.nama,
      jenis: dataKamera.jenisAksi,
      shift: isKantor ? modeKantor : `Shift ${shiftDipilih}`,
      tanggal: tglStr,
      bulanTahun,
      jam: jamStr,
      telatMenit: dataKamera.infoTelat.telatMenit,
      statusTelat: dataKamera.infoTelat.status,
      statusRadius: `DALAM RADIUS (${dataKamera.jarak}m)`,
      alamat: dataKamera.alamatStr,
      fotoUri: fotoTokoUri,
      fotoWajahUri,
      dikoreksiAdmin: false
    });
    setDataKamera(null);
    Alert.alert('Berhasil', `${dataKamera.jenisAksi} tercatat jam ${jamStr}\nStatus: ${dataKamera.infoTelat.status}`);
  };
  if (dataKamera) {
    return (
      <KameraAbsen
        judulJenis={dataKamera.jenisAksi}
        namaLokasi={dataKamera.targetLok.nama}
        namaKaryawan={karyawan.nama}
        waktuSekarang={waktuSekarang}
        alamatLokasi={dataKamera.alamatStr}
        statusTelat={dataKamera.infoTelat.status}
        onBatal={() => setDataKamera(null)}
        onSelesaiFoto={handleSelesaiFoto}
      />
    );
  }

  const riwayatSaya = riwayatAbsen.filter((r) => r.karyawanId === karyawan.id);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>
            {String(karyawan.nama).replace(/\s*\(Jaga dari Pusat\)/gi, '')}
          </Text>
          <Text style={styles.topSub}>Jadwal: {lokasiAktif.jamBuka1} - {lokasiAktif.jamTutup1}</Text>
        </View>
        <TouchableOpacity style={styles.btnNotif} onPress={() => setModalNotif(true)}>
          <Text style={styles.btnText}>🔔</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnKeluar} onPress={onKeluar}>
          <Text style={styles.btnText}>Keluar</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.navBar}>
        {['ABSEN', 'LIBUR', 'RIWAYAT'].map((t) => (
          <TouchableOpacity key={t} style={[styles.navBtn, tab === t && styles.navActive]} onPress={() => setTab(t)}>
            <Text style={[styles.navText, tab === t && styles.navTextActive]}>
              {t === 'ABSEN' ? 'Halaman Absen' : t === 'LIBUR' ? 'Jadwal & Libur' : 'Riwayat'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {tab === 'ABSEN' && (
          <View style={styles.card}>
            <View style={styles.storeBanner}>
              <Text style={styles.storeBannerLabel}>LOKASI BERTUGAS SAAT INI</Text>
              <Text style={styles.storeBannerTitle}>{lokasiAktif.nama}</Text>
            </View>

            <Text style={styles.clockBig}>{waktuSekarang.toLocaleTimeString('id-ID')}</Text>
            <Text style={styles.dateSub}>{tglStr}</Text>

            {!isKantor && lokasiAktif.jumlahShift === 2 && (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
                {opsiShift.map((s) => (
                  <TouchableOpacity key={s} style={[styles.chip, shiftDipilih === s && styles.chipActive]} onPress={() => setShiftDipilih(s)}>
                    <Text style={{ color: shiftDipilih === s ? '#fff' : '#333', fontWeight: 'bold', fontSize: 13 }}>
                      Shift {s} ({s === 1 ? `${lokasiAktif.jamBuka1}-${lokasiAktif.jamTutup1}` : `${lokasiAktif.jamBuka2}-${lokasiAktif.jamTutup2}`})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {isKantor && (
              <View style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                  {['KANTOR', 'RENOVASI'].map((m) => (
                    <TouchableOpacity key={m} style={[styles.chip, modeKantor === m && styles.chipActive]} onPress={() => setModeKantor(m)}>
                      <Text style={{ color: modeKantor === m ? '#fff' : '#333', fontWeight: 'bold', fontSize: 13 }}>
                        {m === 'KANTOR' ? '🏢 Standby Pusat' : '🛠️ Renovasi Toko'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {modeKantor === 'RENOVASI' && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {daftarLokasi.filter((l) => l.tipe === 'TOKO').map((t) => (
                      <TouchableOpacity key={t.id} style={[styles.chip, { marginRight: 6 }, tokoRenovasiId === t.id && styles.chipActive]} onPress={() => setTokoRenovasiId(t.id)}>
                        <Text style={{ color: tokoRenovasiId === t.id ? '#fff' : '#333', fontSize: 12 }}>{t.nama}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
              </View>
            )}

            {loadingGps && <ActivityIndicator size="large" color="#8c6239" style={{ marginVertical: 10 }} />}

            {isKantor && modeKantor === 'RENOVASI' ? (
              <TouchableOpacity
                style={[styles.btnPrimary, statusHariIni.sudahMasuk && styles.btnDisabled]}
                disabled={statusHariIni.sudahMasuk}
                onPress={() => mulaiProsesAbsen('RENOVASI TOKO')}
              >
                <Text style={styles.btnText}>
                  {statusHariIni.sudahMasuk ? '✅ SUDAH ABSEN RENOVASI TOKO INI' : '📷 FOTO PROGRES RENOVASI'}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={[styles.btnPrimary, { flex: 1 }, statusHariIni.sudahMasuk && styles.btnDisabled]}
                  disabled={statusHariIni.sudahMasuk}
                  onPress={() => mulaiProsesAbsen(isKantor ? 'MASUK KANTOR' : 'BUKA TOKO')}
                >
                  <Text style={styles.btnText}>
                    {statusHariIni.sudahMasuk ? `✅ MASUK (${statusHariIni.logMasuk?.jam})` : isKantor ? '📷 MASUK PUSAT' : '📷 BUKA TOKO'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btnDark, { flex: 1 }, (!statusHariIni.sudahMasuk || statusHariIni.sudahPulang) && styles.btnDisabled]}
                  disabled={!statusHariIni.sudahMasuk || statusHariIni.sudahPulang}
                  onPress={() => mulaiProsesAbsen(isKantor ? 'PULANG KANTOR' : 'CLOSING TOKO')}
                >
                  <Text style={styles.btnText}>
                    {statusHariIni.sudahPulang ? '✅ SUDAH CLOSING' : isKantor ? '📷 PULANG PUSAT' : '📷 CLOSING'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {karyawan.role === 'PENGGANTI' && (
              <View style={styles.bannerPengganti}>
                <Text style={styles.bannerPenggantiTitle}>ℹ️ Status: Jaga dari Pusat / Pengganti</Text>
                <Text style={styles.bannerPenggantiText}>
                  Pastikan Anda sudah memilih toko yang Anda jaga sekarang sebelum menekan tombol absen.
                </Text>
              </View>
            )}
          </View>
        )}

        {tab === 'LIBUR' && (
          <TabLiburKaryawan
            karyawan={karyawan}
            lokasiAktif={lokasiAktif}
            daftarLibur={daftarLibur}
            waktuSekarang={waktuSekarang}
            onAjukanBanyakLibur={onAjukanBanyakLibur}
            onAjukanHapusLibur={onAjukanHapusLibur}
          />
        )}

        {tab === 'RIWAYAT' && (
          <View>
            {riwayatSaya.length === 0 ? <Text style={styles.dateSub}>Belum ada riwayat absensi.</Text> : riwayatSaya.map((item) => (
              <View key={item.id} style={styles.logCard}>
                <Text style={{ fontWeight: 'bold', color: '#222', fontSize: 14 }}>{item.jenis} — {item.namaLokasi}</Text>
                <Text style={{ fontSize: 12, color: '#555', marginTop: 2 }}>{item.tanggal} | Jam {item.jam} | {item.statusTelat}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <NotifikasiModal
        visible={modalNotif}
        modeAdmin={false}
        karyawanId={karyawan.id}
        daftarLokasi={daftarLokasi}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        waktuSekarang={waktuSekarang}
        onTutup={() => setModalNotif(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  topBar: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 40, backgroundColor: '#8c6239' },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 22, lineHeight: 28, paddingRight: 8 },
  topSub: { color: '#f3e5d8', fontSize: 13, marginTop: 2 },
  bannerPengganti: {
    marginTop: 14,
    backgroundColor: '#fdf6ee',
    borderWidth: 1,
    borderColor: '#e0c3a1',
    borderLeftWidth: 4,
    borderLeftColor: '#8c6239',
    borderRadius: 8,
    padding: 10
  },
  bannerPenggantiTitle: { fontSize: 12, fontWeight: 'bold', color: '#8c6239', marginBottom: 2 },
  bannerPenggantiText: { fontSize: 12, color: '#4a3b2c', lineHeight: 17 },
  btnNotif: { backgroundColor: '#2c2520', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginRight: 8 },
  btnKeluar: { backgroundColor: '#6d4b2a', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  navBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  navBtn: { flex: 1, paddingVertical: 13, alignItems: 'center' },
  navActive: { borderBottomWidth: 3, borderColor: '#8c6239' },
  navText: { fontWeight: 'bold', fontSize: 13, color: '#777' },
  navTextActive: { color: '#8c6239' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, elevation: 2 },
  storeBanner: { backgroundColor: '#f3e5d8', padding: 14, borderRadius: 10, alignItems: 'center', marginBottom: 14, borderWidth: 1, borderColor: '#d4b48c' },
  storeBannerLabel: { fontSize: 11, fontWeight: 'bold', color: '#8c6239', letterSpacing: 1 },
  storeBannerTitle: { fontSize: 22, fontWeight: 'bold', color: '#2c2520', marginTop: 2, textAlign: 'center' },
  clockBig: { fontSize: 34, fontWeight: 'bold', textAlign: 'center', color: '#2c2520' },
  dateSub: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 14 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#eee' },
  chipActive: { backgroundColor: '#8c6239' },
  btnPrimary: { backgroundColor: '#8c6239', padding: 15, borderRadius: 10, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 15, borderRadius: 10, alignItems: 'center' },
  btnDisabled: { backgroundColor: '#aaa' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' }
});
