import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
  BackHandler,
} from 'react-native';
import * as Location from 'expo-location';
import { TabMonitoringCabang, TabSettingMaster } from './AdminCabangDanSetting';
import { TabLogDanKoreksi, TabManajemenLibur, TabRaporDisiplin } from './AdminRaporDanExcel';

export default function AdminScreen({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  waktuSekarang,
  sedangSync,
  onSyncManual,
  onUpdateLokasi,
  onUpdateKaryawan,
  onImportMassal,
  onResponLibur,
  onResetLogAbsen,
  onKoreksiTelat,
  onTandaiBukaNormal,
  onGantiPinAdmin,
  onKeluarAdmin,
}) {
  const [tabAktif, setTabAktif] = useState('CABANG');
  const [cabangDipilih, setCabangDipilih] = useState(null);

  const [namaLok, setNamaLok] = useState('');
  const [tipeLok, setTipeLok] = useState('TOKO');
  const [coordTeks, setCoordTeks] = useState('');
  const [radiusLok, setRadiusLok] = useState('50');
  const [shiftLok, setShiftLok] = useState(1);
  const [jamBuka1, setJamBuka1] = useState('09:00');
  const [jamTutup1, setJamTutup1] = useState('21:00');
  const [jamBuka2, setJamBuka2] = useState('13:00');
  const [jamTutup2, setJamTutup2] = useState('22:00');
  const [sedangKunciGps, setSedangKunciGps] = useState(false);

  const [namaKry, setNamaKry] = useState('');
  const [pinKry, setPinKry] = useState('');
  const [lokasiKryId, setLokasiKryId] = useState(daftarLokasi[0]?.id || 'TOKO-01');
  const [jatahLiburKry, setJatahLiburKry] = useState(3);

  useEffect(() => {
    const onBackPress = () => {
      if (cabangDipilih) {
        setCabangDipilih(null);
        return true;
      }
      if (tabAktif !== 'CABANG') {
        setTabAktif('CABANG');
        return true;
      }
      onKeluarAdmin();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [cabangDipilih, tabAktif, onKeluarAdmin]);

  const kunciGpsHpIni = async () => {
    setSedangKunciGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin Ditolak', 'Aktifkan izin GPS terlebih dahulu.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setCoordTeks(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
      Alert.alert('GPS Terkunci', 'Koordinat lokasi HP saat ini berhasil diambil.');
    } catch (e) {
      Alert.alert('Gagal GPS', 'Pastikan GPS aktif dan sinyal memadai.');
    } finally {
      setSedangKunciGps(false);
    }
  };
  const parseKoordinatMaps = (teks) => {
    const bersih = String(teks || '').replace(/(\d+),(\d+)/g, '$1.$2');
    const cocok = bersih.match(/-?\d+\.\d+/g);
    if (!cocok || cocok.length < 2) return null;
    return { lat: Number(cocok), lon: Number(cocok) };
  };

  const tambahLokasiBaru = () => {
    if (!namaLok.trim()) {
      Alert.alert('Nama Kosong', 'Isi nama cabang atau kantor.');
      return;
    }
    const gps = parseKoordinatMaps(coordTeks);
    if (!gps) {
      Alert.alert('Koordinat Tidak Valid', 'Tempel koordinat dari Google Maps atau tekan Kunci GPS HP Ini.');
      return;
    }
    const baru = {
      id: `${tipeLok}-${Date.now()}`,
      nama: namaLok.trim(),
      tipe: tipeLok,
      lat: gps.lat,
      lon: gps.lon,
      radiusMeter: Number(radiusLok) || 50,
      jumlahShift: shiftLok,
      jamBuka: jamBuka1,
      jamTutup: jamTutup1,
      jamBuka2: jamBuka2,
      jamTutup2: jamTutup2,
    };
    onUpdateLokasi([...daftarLokasi, baru]);
    setNamaLok('');
    setCoordTeks('');
    Alert.alert('Tersimpan', `${baru.nama} berhasil ditambahkan & dikirim ke Spreadsheet.`);
  };

  const hapusLokasi = (lok) => {
    Alert.alert('Hapus Lokasi', `Yakin menghapus ${lok.nama}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          const sisaLokasi = daftarLokasi.filter((l) => l.id !== lok.id);
          onUpdateLokasi(sisaLokasi);
          const fallbackId = sisaLokasi[0]?.id || '';
          const kryUpdated = daftarKaryawan.map((k) =>
            k.lokasiId === lok.id ? { ...k, lokasiId: fallbackId } : k
          );
          onUpdateKaryawan(kryUpdated);
        },
      },
    ]);
  };

  const tambahKaryawanBaru = () => {
    if (!namaKry.trim() || !/^\d{4,6}$/.test(pinKry.trim())) {
      Alert.alert('Data Belum Lengkap', 'Isi nama lengkap dan PIN unik 4–6 angka.');
      return;
    }
    if (daftarKaryawan.some((k) => String(k.pin) === pinKry.trim())) {
      Alert.alert('PIN Kembar', 'PIN tersebut sudah dipakai karyawan lain. Gunakan angka berbeda.');
      return;
    }
    const targetLokasiId =
      daftarLokasi.some((l) => l.id === lokasiKryId) ? lokasiKryId : daftarLokasi[0]?.id || '';
    const baru = {
      id: `KRY-${Date.now()}`,
      nama: namaKry.trim(),
      pin: pinKry.trim(),
      lokasiId: targetLokasiId,
      jatahLibur: jatahLiburKry,
      status: 'AKTIF',
    };
    onUpdateKaryawan([...daftarKaryawan, baru]);
    setNamaKry('');
    setPinKry('');
    Alert.alert('Tersimpan', `${baru.nama} berhasil ditambahkan & dikirim ke Spreadsheet.`);
  };

  const toggleStatusKaryawan = (kry) => {
    const statusBaru = kry.status === 'RESIGN' ? 'AKTIF' : 'RESIGN';
    const updated = daftarKaryawan.map((k) =>
      k.id === kry.id ? { ...k, status: statusBaru } : k
    );
    onUpdateKaryawan(updated);
  };
  const renderFormLokasi = () => (
    <View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>➕ Tambah Cabang / Kantor Baru</Text>
        <View style={styles.rowGap}>
          {['TOKO', 'KANTOR'].map((tp) => (
            <TouchableOpacity
              key={tp}
              style={[styles.pillBtn, tipeLok === tp && styles.pillBtnAktif]}
              onPress={() => setTipeLok(tp)}
            >
              <Text style={[styles.pillText, tipeLok === tp && { color: '#fff' }]}>{tp}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput style={styles.input} placeholder="Nama Cabang (misal: Aura Ciputat)" value={namaLok} onChangeText={setNamaLok} />
        <TextInput style={styles.input} placeholder="Koordinat Maps (-6.2643, 106.7758)" value={coordTeks} onChangeText={setCoordTeks} />
        <TouchableOpacity style={styles.btnGps} onPress={kunciGpsHpIni} disabled={sedangKunciGps}>
          {sedangKunciGps ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnGpsText}>📍 Kunci GPS HP Ini Sekarang</Text>}
        </TouchableOpacity>

        <View style={styles.rowGap}>
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Radius (m)" keyboardType="numeric" value={radiusLok} onChangeText={setRadiusLok} />
          <TouchableOpacity
            style={[styles.pillBtn, { flex: 1, justifyContent: 'center' }, shiftLok === 2 && styles.pillBtnAktif]}
            onPress={() => setShiftLok(shiftLok === 1 ? 2 : 1)}
          >
            <Text style={[styles.pillText, shiftLok === 2 && { color: '#fff' }]}>{shiftLok} Shift</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.rowGap}>
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Buka S1 (09:00)" value={jamBuka1} onChangeText={setJamBuka1} />
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Tutup S1 (21:00)" value={jamTutup1} onChangeText={setJamTutup1} />
        </View>
        {shiftLok === 2 && (
          <View style={styles.rowGap}>
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Buka S2 (13:00)" value={jamBuka2} onChangeText={setJamBuka2} />
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Tutup S2 (22:00)" value={jamTutup2} onChangeText={setJamTutup2} />
          </View>
        )}
        <TouchableOpacity style={styles.btnPrimary} onPress={tambahLokasiBaru}>
          <Text style={styles.btnPrimaryText}>Simpan Lokasi Baru</Text>
        </TouchableOpacity>
      </View>

      {daftarLokasi.map((lok) => (
        <View key={lok.id} style={[styles.card, styles.rowBetween]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{lok.nama} ({lok.tipe})</Text>
            <Text style={styles.subText}>Radius {lok.radiusMeter}m • {lok.jamBuka}-{lok.jamTutup}</Text>
          </View>
          <TouchableOpacity onPress={() => hapusLokasi(lok)} style={styles.btnHapus}>
            <Text style={styles.btnHapusText}>Hapus</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );

  const renderFormKaryawan = () => (
    <View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>➕ Tambah Karyawan Baru</Text>
        <TextInput style={styles.input} placeholder="Nama Lengkap Karyawan" value={namaKry} onChangeText={setNamaKry} />
        <TextInput style={styles.input} placeholder="PIN Rahasia (4–6 Angka)" keyboardType="numeric" maxLength={6} value={pinKry} onChangeText={setPinKry} />
        <Text style={styles.label}>Pilih Penempatan Cabang:</Text>
        <View style={styles.wrapRow}>
          {daftarLokasi.map((l) => (
            <TouchableOpacity
              key={l.id}
              style={[styles.chipBtn, lokasiKryId === l.id && styles.chipBtnAktif]}
              onPress={() => setLokasiKryId(l.id)}
            >
              <Text style={[styles.chipText, lokasiKryId === l.id && { color: '#fff' }]}>{l.nama}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.btnPrimary} onPress={tambahKaryawanBaru}>
          <Text style={styles.btnPrimaryText}>Simpan Karyawan Baru</Text>
        </TouchableOpacity>
      </View>
      {daftarKaryawan.map((k) => {
        const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
        return (
          <View key={k.id} style={[styles.card, styles.rowBetween]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{k.nama} (PIN: {k.pin})</Text>
              <Text style={styles.subText}>{lok ? lok.nama : '-'} • Status: {k.status || 'AKTIF'}</Text>
            </View>
            <TouchableOpacity
              onPress={() => toggleStatusKaryawan(k)}
              style={[styles.btnHapus, { backgroundColor: k.status === 'RESIGN' ? '#dcfce7' : '#fee2e2' }]}
            >
              <Text style={[styles.btnHapusText, { color: k.status === 'RESIGN' ? '#15803d' : '#dc2626' }]}>
                {k.status === 'RESIGN' ? 'Aktifkan' : 'Resign'}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={styles.container}>
      {tabAktif !== 'SETTING' && (
        <View style={styles.topHeader}>
          <View style={styles.rowBetween}>
            <Text style={styles.headerTitle}>👑 Admin Aura Perfume</Text>
            <TouchableOpacity style={styles.btnKeluar} onPress={onKeluarAdmin}>
              <Text style={styles.btnKeluarText}>Keluar</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.navBar}>
            {[
              { id: 'CABANG', label: '🏪 Cabang' },
              { id: 'LOG', label: '📋 Log' },
              { id: 'LIBUR', label: '📅 Libur' },
              { id: 'RAPOR', label: '📊 Rapor' },
              { id: 'SETTING', label: '⚙️ Setting' },
            ].map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.navBtn, tabAktif === t.id && styles.navBtnAktif]}
                onPress={() => { setCabangDipilih(null); setTabAktif(t.id); }}
              >
                <Text style={[styles.navText, tabAktif === t.id && { color: '#1e3a8a' }]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <View style={{ flex: 1, paddingTop: tabAktif === 'SETTING' ? 36 : 0 }}>
        {tabAktif === 'CABANG' && (
          <TabMonitoringCabang
            daftarLokasi={daftarLokasi}
            daftarKaryawan={daftarKaryawan}
            riwayatAbsen={riwayatAbsen}
            waktuSekarang={waktuSekarang}
            cabangDipilih={cabangDipilih}
            setCabangDipilih={setCabangDipilih}
            onSyncManual={onSyncManual}
            sedangSync={sedangSync}
          />
        )}
        {tabAktif === 'LOG' && (
          <TabLogDanKoreksi
            daftarLokasi={daftarLokasi}
            riwayatAbsen={riwayatAbsen}
            waktuSekarang={waktuSekarang}
            onKoreksiTelat={onKoreksiTelat}
            onResetLogAbsen={onResetLogAbsen}
            onTandaiBukaNormal={onTandaiBukaNormal}
          />
        )}
        {tabAktif === 'LIBUR' && (
          <TabManajemenLibur daftarLibur={daftarLibur} onResponLibur={onResponLibur} />
        )}
        {tabAktif === 'RAPOR' && (
          <TabRaporDisiplin
            daftarKaryawan={daftarKaryawan}
            daftarLokasi={daftarLokasi}
            riwayatAbsen={riwayatAbsen}
            daftarLibur={daftarLibur}
          />
        )}
        {tabAktif === 'SETTING' && (
          <TabSettingMaster
            daftarLokasi={daftarLokasi}
            daftarKaryawan={daftarKaryawan}
            riwayatAbsen={riwayatAbsen}
            daftarLibur={daftarLibur}
            onUpdateLokasi={onUpdateLokasi}
            onUpdateKaryawan={onUpdateKaryawan}
            onImportMassal={onImportMassal}
            onGantiPinAdmin={onGantiPinAdmin}
            onKembaliKeUtama={() => setTabAktif('CABANG')}
            renderFormLokasi={renderFormLokasi}
            renderFormKaryawan={renderFormKaryawan}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  topHeader: { backgroundColor: '#1e3a8a', paddingTop: 44, paddingBottom: 10, paddingHorizontal: 12 },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '900' },
  btnKeluar: { backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 5, paddingHorizontal: 12, borderRadius: 8 },
  btnKeluarText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  navBar: { flexDirection: 'row', gap: 4, marginTop: 12 },
  navBtn: { flex: 1, backgroundColor: 'rgba(255,255,255,0.16)', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  navBtnAktif: { backgroundColor: '#fff' },
  navText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  subText: { fontSize: 12, color: '#64748b' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 10 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, marginTop: 8, fontSize: 13, backgroundColor: '#f8fafc' },
  pillBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: '#f1f5f9', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  pillBtnAktif: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  pillText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  chipBtn: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  chipBtnAktif: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  btnGps: { backgroundColor: '#0f766e', padding: 11, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  btnGpsText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  btnPrimary: { backgroundColor: '#1e3a8a', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 12 },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  btnHapus: { backgroundColor: '#fee2e2', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  btnHapusText: { color: '#dc2626', fontWeight: '800', fontSize: 12 },
});
