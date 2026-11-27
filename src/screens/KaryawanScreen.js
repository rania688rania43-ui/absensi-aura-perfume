import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, SafeAreaView
} from 'react-native';
import * as Location from 'expo-location';
import { useCameraPermissions } from 'expo-camera';
import KameraAbsen from '../components/KameraAbsen';
import TabLiburKaryawan from './TabLiburKaryawan';
import { hitungJarakMeter, hitungKeterlambatan, cekStatusAbsenHariIni } from '../utils/absenHelper';

export default function KaryawanScreen({
  karyawan,
  lokasiAktif,
  daftarLokasi,
  riwayatAbsen,
  daftarLibur,
  waktuSekarang,
  onSimpanAbsen,
  onAjukanLibur,
  onAjukanHapusLibur,
  onKeluar
}) {
  const [tab, setTab] = useState('ABSEN');
  const [shiftDipilih, setShiftDipilih] = useState(1);
  const [modeKantor, setModeKantor] = useState('KANTOR');
  const [tokoRenovasiId, setTokoRenovasiId] = useState('TOKO-01');
  const [loadingGps, setLoadingGps] = useState(false);
  const [dataKamera, setDataKamera] = useState(null);
  const [permissionKamera, requestPermissionKamera] = useCameraPermissions();

  const opsiShift = new Array(1, 2);
  const tglStr = waktuSekarang.toLocaleDateString('id-ID');
  const isKantor = lokasiAktif.tipe === 'KANTOR';
  const targetLokasiId = isKantor && modeKantor === 'RENOVASI' ? tokoRenovasiId : lokasiAktif.id;
  const statusHariIni = cekStatusAbsenHariIni(
    riwayatAbsen, karyawan.id, tglStr, targetLokasiId, isKantor ? modeKantor : 'TOKO'
  );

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
      const jamJadwal = shiftDipilih === 2 ? targetLok.jamBuka2 : targetLok.jamBuka1;
      const infoTelat = ['BUKA TOKO', 'MASUK KANTOR'].includes(jenisAksi)
        ? hitungKeterlambatan(jamSekarang, jamJadwal)
        : { telatMenit: 0, status: 'SELESAI SHIFT' };

      setLoadingGps(false);
      if (!permissionKamera?.granted) {
        const res = await requestPermissionKamera();
        if (!res.granted) return Alert.alert('Izin Kamera', 'Kamera wajib diizinkan.');
      }
      setDataKamera({ jenisAksi, targetLok, jarak, alamatStr, infoTelat });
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
    Alert.alert('Berhasil', `${dataKamera.jenisAksi} tercatat jam ${jamStr} (${dataKamera.infoTelat.status}).`);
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
          <Text style={styles.topTitle}>{karyawan.nama}</Text>
          <Text style={styles.topSub}>Lokasi: {lokasiAktif.nama}</Text>
        </View>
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
            <Text style={styles.clockBig}>{waktuSekarang.toLocaleTimeString('id-ID')}</Text>
            <Text style={styles.dateSub}>{tglStr}</Text>

            {!isKantor && lokasiAktif.jumlahShift === 2 && (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {opsiShift.map((s) => (
                  <TouchableOpacity key={s} style={[styles.chip, shiftDipilih === s && styles.chipActive]} onPress={() => setShiftDipilih(s)}>
                    <Text style={{ color: shiftDipilih === s ? '#fff' : '#333', fontWeight: 'bold', fontSize: 12 }}>
                      Shift {s} ({s === 1 ? `${lokasiAktif.jamBuka1}-${lokasiAktif.jamTutup1}` : `${lokasiAktif.jamBuka2}-${lokasiAktif.jamTutup2}`})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {isKantor && (
              <View style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                  {['KANTOR', 'RENOVASI'].map((m) => (
                    <TouchableOpacity key={m} style={[styles.chip, modeKantor === m && styles.chipActive]} onPress={() => setModeKantor(m)}>
                      <Text style={{ color: modeKantor === m ? '#fff' : '#333', fontWeight: 'bold', fontSize: 12 }}>
                        {m === 'KANTOR' ? '🏢 Standby Pusat' : '🛠️ Renovasi Toko'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {modeKantor === 'RENOVASI' && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {daftarLokasi.filter((l) => l.tipe === 'TOKO').map((t) => (
                      <TouchableOpacity key={t.id} style={[styles.chip, { marginRight: 6 }, tokoRenovasiId === t.id && styles.chipActive]} onPress={() => setTokoRenovasiId(t.id)}>
                        <Text style={{ color: tokoRenovasiId === t.id ? '#fff' : '#333', fontSize: 11 }}>{t.nama}</Text>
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
          </View>
        )}

        {tab === 'LIBUR' && (
          <TabLiburKaryawan
            karyawan={karyawan}
            lokasiAktif={lokasiAktif}
            daftarLibur={daftarLibur}
            waktuSekarang={waktuSekarang}
            onAjukanLibur={onAjukanLibur}
            onAjukanHapusLibur={onAjukanHapusLibur}
          />
        )}

        {tab === 'RIWAYAT' && (
          <View>
            {riwayatSaya.length === 0 ? <Text style={styles.dateSub}>Belum ada riwayat absensi.</Text> : riwayatSaya.map((item) => (
              <View key={item.id} style={styles.logCard}>
                <Text style={{ fontWeight: 'bold', color: '#222' }}>{item.jenis} — {item.namaLokasi}</Text>
                <Text style={{ fontSize: 12, color: '#555' }}>{item.tanggal} | Jam {item.jam} | {item.statusTelat}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  topBar: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 40, backgroundColor: '#8c6239' },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  topSub: { color: '#f3e5d8', fontSize: 12 },
  btnKeluar: { backgroundColor: '#6d4b2a', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  navBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  navBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  navActive: { borderBottomWidth: 3, borderColor: '#8c6239' },
  navText: { fontWeight: 'bold', fontSize: 12, color: '#777' },
  navTextActive: { color: '#8c6239' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, elevation: 2 },
  clockBig: { fontSize: 32, fontWeight: 'bold', textAlign: 'center', color: '#2c2520' },
  dateSub: { fontSize: 13, color: '#777', textAlign: 'center', marginBottom: 14 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#eee' },
  chipActive: { backgroundColor: '#8c6239' },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnDisabled: { backgroundColor: '#aaa' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' }
});
