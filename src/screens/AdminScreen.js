import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator, SafeAreaView, Modal, Platform, StatusBar
} from 'react-native';
import * as Location from 'expo-location';
import AdminRaporDanExcel from './AdminRaporDanExcel';
import { PanelCabangAdmin, PanelKoreksiPerTanggal } from './AdminCabangDanSetting';
import NotifikasiModal from '../components/NotifikasiModal';
import { ambilUrlSheets, simpanUrlSheets, kirimSemuaKeSheets } from '../utils/sheetsApi';

const DAFTAR_JAM_PRAKTIS = [
  '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
  '19:00', '19:30', '20:00', '20:30', '21:00', '21:30',
  '22:00', '22:30', '23:00', '23:30', '00:00'
];

const parseKoordinatMaps = (teks) => {
  if (!teks) return null;
  const angkaCocok = String(teks).replace(/,/g, '.').match(/-?\d+\.\d+/g);
  if (angkaCocok && angkaCocok.length >= 2) {
    return { lat: Number(angkaCocok.at(0)), lng: Number(angkaCocok.at(1)) };
  }
  return null;
};

export default function AdminScreen({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  pinAdmin,
  waktuSekarang,
  onUpdateLokasi,
  onUpdateKaryawan,
  onResponLibur,
  onResetLogAbsen,
  onKoreksiTelatLog,
  onTandaiTokoBukaNormal,
  onGantiPinAdmin,
  onSimpanSemuaAdmin,
  onTutupAdmin
}) {
  const [tab, setTab] = useState('CABANG');
  const [modeSetting, setModeSetting] = useState(false);
  const [subSetting, setSubSetting] = useState('LOKASI');
  const [modalNotif, setModalNotif] = useState(false);
  const [pesanBanner, setPesanBanner] = useState('');
  const [sedangUpload, setSedangUpload] = useState(false);
  const [urlSheetsInput, setUrlSheetsInput] = useState('');

  const [loadingGps, setLoadingGps] = useState(false);
  const [namaTokoBaru, setNamaTokoBaru] = useState('');
  const [editLok, setEditLok] = useState(null);
  const [fieldJamAktif, setFieldJamAktif] = useState(null);

  const [namaKry, setNamaKry] = useState('');
  const [pinKry, setPinKry] = useState('');
  const [lokasiKryId, setLokasiKryId] = useState('TOKO-01');
  const [kuotaLiburKry, setKuotaLiburKry] = useState(3);
  const [editKry, setEditKry] = useState(null);

  const opsiKuotaLibur = new Array(3, 4);
  const opsiShiftAdmin = new Array(1, 2);

  useEffect(() => {
    ambilUrlSheets().then((u) => setUrlSheetsInput(u || ''));
  }, []);

  const tampilkanInfo = (judul, isi) => {
    setPesanBanner(`${judul}: ${isi}`);
    setTimeout(() => setPesanBanner(''), 5000);
    if (Platform.OS !== 'web') {
      Alert.alert(judul, isi);
    }
  };
  const jalankanSaveDanUpload = async () => {
    setSedangUpload(true);
    try {
      if (onSimpanSemuaAdmin) {
        await onSimpanSemuaAdmin();
      }
      const suksesCloud = await kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur);
      setSedangUpload(false);
      if (suksesCloud) {
        tampilkanInfo('Berhasil Upload Online', 'Semua data lokasi, karyawan & jadwal berhasil diupload ke Google Sheets!');
      } else {
        tampilkanInfo('Tersimpan Lokal', 'Data tersimpan di perangkat. Pastikan URL Google Apps Script sudah diisi di Setting > Server & Excel.');
      }
    } catch (e) {
      setSedangUpload(false);
      tampilkanInfo('Gagal Upload', 'Terjadi kendala jaringan, data tetap aman tersimpan lokal.');
    }
  };

  const simpanLinkServer = async () => {
    if (!urlSheetsInput.trim().startsWith('http')) {
      return tampilkanInfo('URL Tidak Valid', 'Masukkan link Web App Google Apps Script yang diawali https://google.com...');
    }
    await simpanUrlSheets(urlSheetsInput.trim());
    tampilkanInfo('Link Server Tersimpan', 'URL Google Apps Script berhasil disimpan. Sekarang tekan tombol Simpan & Upload.');
  };

  const eksekusiKunciGps = async (idLok) => {
    setLoadingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLoadingGps(false);
        return tampilkanInfo('Izin GPS', 'Aktifkan izin lokasi terlebih dahulu.');
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const updated = daftarLokasi.map((l) =>
        l.id === idLok ? { ...l, latitude: pos.coords.latitude, longitude: pos.coords.longitude } : l
      );
      onUpdateLokasi(updated);
      setLoadingGps(false);
      tampilkanInfo('GPS Terkunci', `Koordinat baru: ${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
    } catch (e) {
      setLoadingGps(false);
      tampilkanInfo('Gagal GPS', 'Pastikan GPS perangkat aktif di lokasi.');
    }
  };

  const konfirmasiKunciGps = (lok) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Yakin ingin mengubah titik GPS "${lok.nama}" ke posisi perangkat ini?`)) {
        eksekusiKunciGps(lok.id);
      }
      return;
    }
    Alert.alert(
      'Konfirmasi Kunci GPS',
      `Yakin ingin mengubah titik GPS "${lok.nama}" ke posisi HP Anda saat ini?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ya, Kunci Sekarang', onPress: () => eksekusiKunciGps(lok.id) }
      ]
    );
  };

  const tambahLokasiBaru = () => {
    if (!namaTokoBaru.trim()) return tampilkanInfo('Info', 'Isi nama lokasi/toko baru.');
    const baru = {
      id: 'TOKO-' + Date.now(),
      nama: namaTokoBaru.trim(),
      tipe: 'TOKO',
      latitude: -6.2789,
      longitude: 106.7745,
      radiusMeter: 50,
      jumlahShift: 1,
      jamBuka1: '10:00',
      jamTutup1: '22:00',
      jamBuka2: '10:00',
      jamTutup2: '22:00'
    };
    onUpdateLokasi([...daftarLokasi, baru]);
    setNamaTokoBaru('');
    tampilkanInfo('Berhasil', `${baru.nama} berhasil ditambahkan.`);
  };
  const simpanEditLokasi = () => {
    if (!editLok.nama.trim()) return tampilkanInfo('Info', 'Nama lokasi tidak boleh kosong.');
    const hasilGps = parseKoordinatMaps(editLok.koordinatGabungan);
    if (!hasilGps) {
      return tampilkanInfo('Format GPS Salah', 'Tempel koordinat dari Google Maps, contoh: -6,2643967, 106,7758015');
    }
    const lokFinal = {
      ...editLok,
      latitude: hasilGps.lat,
      longitude: hasilGps.lng,
      radiusMeter: Number(editLok.radiusMeter) || 50
    };
    delete lokFinal.koordinatGabungan;
    onUpdateLokasi(daftarLokasi.map((l) => (l.id === lokFinal.id ? lokFinal : l)));
    setEditLok(null);
    tampilkanInfo('Tersimpan', `Lokasi & titik GPS (${hasilGps.lat.toFixed(6)}, ${hasilGps.lng.toFixed(6)}) diperbarui.`);
  };

  const hapusLokasi = (idLok, namaLok) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Yakin ingin menghapus "${namaLok}" secara permanen?`)) {
        onUpdateLokasi(daftarLokasi.filter((l) => l.id !== idLok));
      }
      return;
    }
    Alert.alert(
      'Konfirmasi Hapus Cabang',
      `Yakin ingin menghapus "${namaLok}" secara permanen dari daftar lokasi?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ya, Hapus', style: 'destructive', onPress: () => onUpdateLokasi(daftarLokasi.filter((l) => l.id !== idLok)) }
      ]
    );
  };

  const tambahKaryawanBaru = () => {
    if (!namaKry.trim() || pinKry.trim().length < 4) {
      return tampilkanInfo('Data Kurang', 'Isi nama karyawan dan PIN minimal 4 angka.');
    }
    if (daftarKaryawan.some((k) => String(k.pin) === pinKry.trim())) {
      return tampilkanInfo('PIN Sudah Dipakai', 'Gunakan angka PIN lain yang unik agar tidak tertukar.');
    }
    const lokTerpilih = daftarLokasi.find((l) => l.id === lokasiKryId);
    const baru = {
      id: 'KRY-' + Date.now(),
      nama: namaKry.trim(),
      pin: pinKry.trim(),
      lokasiId: lokasiKryId,
      role: lokTerpilih?.tipe === 'KANTOR' ? 'PENGGANTI' : 'TETAP',
      kuotaLibur: kuotaLiburKry,
      status: 'AKTIF'
    };
    onUpdateKaryawan([...daftarKaryawan, baru]);
    setNamaKry('');
    setPinKry('');
    tampilkanInfo('Berhasil', `${baru.nama} (PIN: ${baru.pin}, Libur: ${baru.kuotaLibur} hari) disimpan.`);
  };

  const simpanEditKaryawan = () => {
    if (!editKry.nama.trim() || String(editKry.pin).trim().length < 4) {
      return tampilkanInfo('Data Kurang', 'Nama dan PIN minimal 4 angka.');
    }
    const pinKembar = daftarKaryawan.some(
      (k) => k.id !== editKry.id && String(k.pin) === String(editKry.pin).trim()
    );
    if (pinKembar) {
      return tampilkanInfo('PIN Sudah Dipakai', 'Gunakan angka PIN unik yang lain.');
    }
    const lokBaru = daftarLokasi.find((l) => l.id === editKry.lokasiId);
    const updated = daftarKaryawan.map((k) =>
      k.id === editKry.id
        ? {
            ...editKry,
            nama: editKry.nama.trim(),
            pin: String(editKry.pin).trim(),
            role: lokBaru?.tipe === 'KANTOR' ? 'PENGGANTI' : 'TETAP'
          }
        : k
    );
    onUpdateKaryawan(updated);
    setEditKry(null);
    tampilkanInfo('Tersimpan', 'Data nama, PIN & penempatan karyawan diperbarui.');
  };
  const hapusKaryawan = (idKry, nama) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Yakin menghapus ${nama}?`)) {
        onUpdateKaryawan(daftarKaryawan.filter((k) => k.id !== idKry));
      }
      return;
    }
    Alert.alert('Hapus Karyawan', `Yakin menghapus ${nama}?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => onUpdateKaryawan(daftarKaryawan.filter((k) => k.id !== idKry)) }
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* KEPALA HALAMAN DI-FREEZE DI ATAS */}
      <View style={styles.frozenHeader}>
        {!modeSetting ? (
          <View>
            <View style={styles.topBar}>
              <View style={{ flex: 1 }}>
                <Text style={styles.topTitle}>⚙️ ADMIN PANEL</Text>
                <Text style={styles.topSub}>Kendali 20 Lokasi & Operasional</Text>
              </View>
              <TouchableOpacity style={styles.btnNotifHeader} onPress={() => setModalNotif(true)}>
                <Text style={styles.btnText}>🔔</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSimpanHeader} onPress={jalankanSaveDanUpload} disabled={sedangUpload}>
                <Text style={styles.btnText}>{sedangUpload ? '⏳...' : '💾 Save & Upload'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnKeluar} onPress={onTutupAdmin}>
                <Text style={styles.btnText}>Keluar</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.navBar}>
              {[
                { key: 'CABANG', label: '🏪 Cabang' },
                { key: 'LIBUR', label: '📅 Libur' },
                { key: 'RAPOR', label: '📊 Rapor' },
                { key: 'SETTING', label: '⚙️ Setting' }
              ].map((t) => (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.navBtn, tab === t.key && styles.navActive]}
                  onPress={() => {
                    if (t.key === 'SETTING') {
                      setModeSetting(true);
                    } else {
                      setTab(t.key);
                    }
                  }}
                >
                  <Text style={[styles.navText, tab === t.key && styles.navTextActive]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <View>
            <View style={[styles.topBar, { backgroundColor: '#2c2520' }]}>
              <TouchableOpacity style={styles.btnKembaliJelas} onPress={() => setModeSetting(false)}>
                <Text style={styles.btnKembaliText}>← Kembali</Text>
              </TouchableOpacity>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.topTitle}>MODE SETTING</Text>
                <Text style={styles.topSub}>Master Lokasi, Karyawan & Server</Text>
              </View>
              <TouchableOpacity style={styles.btnSimpanHeader} onPress={jalankanSaveDanUpload} disabled={sedangUpload}>
                <Text style={styles.btnText}>{sedangUpload ? '⏳...' : '💾 Save & Upload'}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.navBar}>
              {[
                { key: 'LOKASI', label: '📍 Lokasi' },
                { key: 'KARYAWAN', label: '👤 Karyawan' },
                { key: 'KOREKSI', label: '🔄 Koreksi' },
                { key: 'EXCEL_AMAN', label: '📊 Server & Excel' }
              ].map((s) => (
                <TouchableOpacity
                  key={s.key}
                  style={[styles.navBtn, subSetting === s.key && styles.navActive]}
                  onPress={() => setSubSetting(s.key)}
                >
                  <Text style={[styles.navText, subSetting === s.key && styles.navTextActive]}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {!!pesanBanner && (
          <View style={styles.bannerInfo}>
            <Text style={styles.bannerInfoText}>{pesanBanner}</Text>
          </View>
        )}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!modeSetting && tab === 'CABANG' && (
          <PanelCabangAdmin
            daftarLokasi={daftarLokasi}
            daftarKaryawan={daftarKaryawan}
            riwayatAbsen={riwayatAbsen}
            daftarLibur={daftarLibur}
            waktuSekarang={waktuSekarang}
            onKoreksiTepatWaktu={onKoreksiTelatLog}
            onResetAbsenLog={(idLog) => onResetLogAbsen(idLog, 'Karyawan')}
            onTandaiTokoBukaNormal={onTandaiTokoBukaNormal}
          />
        )}

        {!modeSetting && (tab === 'LIBUR' || tab === 'RAPOR') && (
          <AdminRaporDanExcel
            modeTab={tab}
            daftarLokasi={daftarLokasi}
            daftarKaryawan={daftarKaryawan}
            riwayatAbsen={riwayatAbsen}
            daftarLibur={daftarLibur}
            pinAdmin={pinAdmin}
            waktuSekarang={waktuSekarang}
            onResponLibur={onResponLibur}
            onResetLogAbsen={onResetLogAbsen}
            onKoreksiTelatLog={onKoreksiTelatLog}
            onImportMassal={(lokBaru, kryBaru) => { onUpdateLokasi(lokBaru); onUpdateKaryawan(kryBaru); }}
            onGantiPinAdmin={onGantiPinAdmin}
          />
        )}

        {modeSetting && subSetting === 'LOKASI' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Tambah Toko / Lokasi Baru</Text>
              <TextInput style={styles.input} placeholder="Nama Toko Baru..." value={namaTokoBaru} onChangeText={setNamaTokoBaru} />
              <TouchableOpacity style={styles.btnPrimary} onPress={tambahLokasiBaru}>
                <Text style={styles.btnText}>+ TAMBAH LOKASI</Text>
              </TouchableOpacity>
            </View>

            {loadingGps && <ActivityIndicator size="large" color="#8c6239" style={{ marginVertical: 10 }} />}
            <Text style={styles.sectionTitle}>Daftar Lokasi ({daftarLokasi.length})</Text>
            {daftarLokasi.map((l) => (
              <View key={l.id} style={styles.logCard}>
                <Text style={styles.valueBold}>{l.nama} ({l.jumlahShift} Shift)</Text>
                <Text style={styles.descSmall}>
                  Jam: {l.jamBuka1}-{l.jamTutup1} {l.jumlahShift === 2 ? `| Shift 2: ${l.jamBuka2}-${l.jamTutup2}` : ''} | Radius: {l.radiusMeter}m
                </Text>
                <Text style={styles.descSmall}>GPS: {Number(l.latitude).toFixed(6)}, {Number(l.longitude).toFixed(6)}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#8c6239' }]} onPress={() => konfirmasiKunciGps(l)}>
                    <Text style={styles.chipTextWhite}>📍 Kunci GPS HP Ini</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.chip, { backgroundColor: '#2980b9' }]}
                    onPress={() => setEditLok({
                      ...l,
                      koordinatGabungan: `${l.latitude}, ${l.longitude}`,
                      radiusMeter: String(l.radiusMeter)
                    })}
                  >
                    <Text style={styles.chipTextWhite}>⚙️ Atur Jam, Shift & GPS</Text>
                  </TouchableOpacity>
                  {l.tipe !== 'KANTOR' && (
                    <TouchableOpacity
                      style={[styles.chip, { backgroundColor: '#c0392b' }]}
                      onPress={() => hapusLokasi(l.id, l.nama)}
                    >
                      <Text style={styles.chipTextWhite}>🗑️ Hapus</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
        {modeSetting && subSetting === 'KARYAWAN' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Tambah Karyawan & PIN Unik</Text>
              <TextInput style={styles.input} placeholder="Nama Karyawan..." value={namaKry} onChangeText={setNamaKry} />
              <TextInput style={styles.input} placeholder="PIN Unik (4-6 angka)" keyboardType="numeric" maxLength={6} value={pinKry} onChangeText={setPinKry} />
              <Text style={styles.labelSmall}>JATAH LIBUR PER BULAN:</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {opsiKuotaLibur.map((jml) => (
                  <TouchableOpacity key={jml} style={[styles.chip, kuotaLiburKry === jml && { backgroundColor: '#8c6239' }]} onPress={() => setKuotaLiburKry(jml)}>
                    <Text style={{ color: kuotaLiburKry === jml ? '#fff' : '#333', fontSize: 12, fontWeight: 'bold' }}>{jml} Hari / Bulan</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.labelSmall}>PENEMPATAN AWAL:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {daftarLokasi.map((l) => (
                  <TouchableOpacity key={l.id} style={[styles.chip, { marginRight: 6 }, lokasiKryId === l.id && { backgroundColor: '#8c6239' }]} onPress={() => setLokasiKryId(l.id)}>
                    <Text style={{ color: lokasiKryId === l.id ? '#fff' : '#333', fontSize: 11 }}>{l.nama}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.btnPrimary} onPress={tambahKaryawanBaru}>
                <Text style={styles.btnText}>+ SIMPAN KARYAWAN</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Daftar Karyawan ({daftarKaryawan.length})</Text>
            {daftarKaryawan.map((k) => {
              const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
              return (
                <View key={k.id} style={[styles.logCard, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.valueBold}>
                      {k.nama} (PIN: {k.pin}) {k.status === 'RESIGN' ? '🚫 [RESIGN]' : ''}
                    </Text>
                    <Text style={styles.descSmall}>{lok?.nama || '-'} | Jatah Libur: {k.kuotaLibur} hari</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity onPress={() => setEditKry({ ...k })}>
                      <Text style={{ color: '#2980b9', fontWeight: 'bold', fontSize: 12 }}>✏️ Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => hapusKaryawan(k.id, k.nama)}>
                      <Text style={{ color: '#c0392b', fontWeight: 'bold', fontSize: 12 }}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {modeSetting && subSetting === 'KOREKSI' && (
          <PanelKoreksiPerTanggal
            daftarLokasi={daftarLokasi}
            riwayatAbsen={riwayatAbsen}
            waktuSekarang={waktuSekarang}
            onKoreksiTepatWaktu={onKoreksiTelatLog}
            onResetAbsenLog={(idLog) => onResetLogAbsen(idLog, 'Karyawan')}
            onTandaiTokoBukaNormal={onTandaiTokoBukaNormal}
          />
        )}

        {modeSetting && subSetting === 'EXCEL_AMAN' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>🌐 Link Server Google Apps Script (Online Sync)</Text>
              <Text style={[styles.descSmall, { marginBottom: 8 }]}>
                Tempel URL Web App Google Apps Script (https://google.com) agar Save & Upload serta foto karyawan langsung masuk ke Google Sheets & Drive:
              </Text>
              <TextInput
                style={styles.input}
                placeholder="https://google.com"
                value={urlSheetsInput}
                onChangeText={setUrlSheetsInput}
              />
              <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: '#2980b9' }]} onPress={simpanLinkServer}>
                <Text style={styles.btnText}>🔗 SIMPAN LINK GOOGLE APPS SCRIPT</Text>
              </TouchableOpacity>
            </View>
            <AdminRaporDanExcel
              modeTab="EXCEL_AMAN"
              daftarLokasi={daftarLokasi}
              daftarKaryawan={daftarKaryawan}
              riwayatAbsen={riwayatAbsen}
              daftarLibur={daftarLibur}
              pinAdmin={pinAdmin}
              waktuSekarang={waktuSekarang}
              onResponLibur={onResponLibur}
              onResetLogAbsen={onResetLogAbsen}
              onKoreksiTelatLog={onKoreksiTelatLog}
              onImportMassal={(lokBaru, kryBaru) => { onUpdateLokasi(lokBaru); onUpdateKaryawan(kryBaru); }}
              onGantiPinAdmin={onGantiPinAdmin}
            />
          </View>
        )}
      </ScrollView>

      <NotifikasiModal
        visible={modalNotif}
        modeAdmin={true}
        daftarLokasi={daftarLokasi}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        waktuSekarang={waktuSekarang}
        onTutup={() => setModalNotif(false)}
      />

      <Modal visible={!!editLok} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Atur Lokasi, GPS & Shift</Text>
            <TextInput style={styles.input} value={editLok?.nama} onChangeText={(v) => setEditLok({ ...editLok, nama: v })} placeholder="Nama Lokasi" />
            <Text style={styles.labelSmall}>TEMPEL KOORDINAT GOOGLE MAPS (1 KOTAK):</Text>
            <TextInput
              style={styles.input}
              value={editLok?.koordinatGabungan}
              onChangeText={(v) => setEditLok({ ...editLok, koordinatGabungan: v })}
              placeholder="Contoh: -6,2643967, 106,7758015"
            />
            <Text style={styles.labelSmall}>RADIUS ABSEN (METER):</Text>
            <TextInput
              style={styles.input}
              value={editLok?.radiusMeter}
              onChangeText={(v) => setEditLok({ ...editLok, radiusMeter: v })}
              keyboardType="numeric"
              placeholder="Contoh: 50"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              {opsiShiftAdmin.map((s) => (
                <TouchableOpacity key={s} style={[styles.chip, editLok?.jumlahShift === s && { backgroundColor: '#8c6239' }]} onPress={() => setEditLok({ ...editLok, jumlahShift: s })}>
                  <Text style={{ color: editLok?.jumlahShift === s ? '#fff' : '#333', fontSize: 12, fontWeight: 'bold' }}>{s} Shift</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.labelSmall}>JAM OPERASIONAL SHIFT 1 (KETUK UNTUK UBAH):</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <TouchableOpacity style={[styles.timeBtn, { flex: 1 }]} onPress={() => setFieldJamAktif('jamBuka1')}>
                <Text style={styles.timeBtnText}>🕒 Buka: {editLok?.jamBuka1}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.timeBtn, { flex: 1 }]} onPress={() => setFieldJamAktif('jamTutup1')}>
                <Text style={styles.timeBtnText}>🕒 Tutup: {editLok?.jamTutup1}</Text>
              </TouchableOpacity>
            </View>
            {editLok?.jumlahShift === 2 && (
              <View>
                <Text style={styles.labelSmall}>JAM OPERASIONAL SHIFT 2 (KETUK UNTUK UBAH):</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TouchableOpacity style={[styles.timeBtn, { flex: 1 }]} onPress={() => setFieldJamAktif('jamBuka2')}>
                    <Text style={styles.timeBtnText}>🕒 Buka S2: {editLok?.jamBuka2}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.timeBtn, { flex: 1 }]} onPress={() => setFieldJamAktif('jamTutup2')}>
                    <Text style={styles.timeBtnText}>🕒 Tutup S2: {editLok?.jamTutup2}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => setEditLok(null)}><Text style={styles.btnText}>Batal</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={simpanEditLokasi}><Text style={styles.btnText}>Simpan</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!fieldJamAktif} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Pilih Jam (Ketuk Salah Satu)</Text>
            <ScrollView style={{ maxHeight: 280 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                {DAFTAR_JAM_PRAKTIS.map((jamItem) => {
                  const terpilih = editLok && editLok[fieldJamAktif] === jamItem;
                  return (
                    <TouchableOpacity
                      key={jamItem}
                      style={[styles.jamPill, terpilih && { backgroundColor: '#8c6239', borderColor: '#8c6239' }]}
                      onPress={() => {
                        setEditLok({ ...editLok, [fieldJamAktif]: jamItem });
                        setFieldJamAktif(null);
                      }}
                    >
                      <Text style={{ color: terpilih ? '#fff' : '#2c2520', fontWeight: 'bold', fontSize: 13 }}>
                        {jamItem}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            <TouchableOpacity style={[styles.btnDark, { marginTop: 12 }]} onPress={() => setFieldJamAktif(null)}>
              <Text style={styles.btnText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={!!editKry} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>✏️ Edit Karyawan & PIN</Text>
            <Text style={styles.labelSmall}>NAMA KARYAWAN:</Text>
            <TextInput style={styles.input} value={editKry?.nama} onChangeText={(v) => setEditKry({ ...editKry, nama: v })} placeholder="Nama Karyawan" />
            <Text style={styles.labelSmall}>PIN PRIBADI (UNIK):</Text>
            <TextInput style={styles.input} value={String(editKry?.pin || '')} onChangeText={(v) => setEditKry({ ...editKry, pin: v })} keyboardType="numeric" maxLength={6} placeholder="PIN 4-6 Angka" />
            <Text style={styles.labelSmall}>JATAH LIBUR & STATUS:</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              {opsiKuotaLibur.map((jml) => (
                <TouchableOpacity key={jml} style={[styles.chip, editKry?.kuotaLibur === jml && { backgroundColor: '#8c6239' }]} onPress={() => setEditKry({ ...editKry, kuotaLibur: jml })}>
                  <Text style={{ color: editKry?.kuotaLibur === jml ? '#fff' : '#333', fontSize: 11, fontWeight: 'bold' }}>Libur {jml} Hari</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: editKry?.status === 'RESIGN' ? '#c0392b' : '#27ae60' }]}
                onPress={() => setEditKry({ ...editKry, status: editKry?.status === 'RESIGN' ? 'AKTIF' : 'RESIGN' })}
              >
                <Text style={styles.chipTextWhite}>{editKry?.status === 'RESIGN' ? 'RESIGN' : 'AKTIF'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.labelSmall}>PINDAH CABANG / PENEMPATAN:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {daftarLokasi.map((l) => (
                <TouchableOpacity key={l.id} style={[styles.chip, { marginRight: 6 }, editKry?.lokasiId === l.id && { backgroundColor: '#8c6239' }]} onPress={() => setEditKry({ ...editKry, lokasiId: l.id })}>
                  <Text style={{ color: editKry?.lokasiId === l.id ? '#fff' : '#333', fontSize: 11 }}>{l.nama}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnDark, { flex: 1 }]} onPress={() => setEditKry(null)}><Text style={styles.btnText}>Batal</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1 }]} onPress={simpanEditKaryawan}><Text style={styles.btnText}>Simpan</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  frozenHeader: { backgroundColor: '#fff', elevation: 6, zIndex: 10, borderBottomWidth: 1, borderColor: '#e5dcd2' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 12,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 14,
    backgroundColor: '#8c6239'
  },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  topSub: { color: '#f3e5d8', fontSize: 11 },
  btnNotifHeader: { backgroundColor: '#2c2520', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, marginRight: 6 },
  btnSimpanHeader: { backgroundColor: '#27ae60', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, marginRight: 6 },
  btnKeluar: { backgroundColor: '#6d4b2a', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  btnKembaliJelas: { backgroundColor: '#f5d08a', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  btnKembaliText: { color: '#2c2520', fontWeight: 'bold', fontSize: 12 },
  navBar: { flexDirection: 'row', backgroundColor: '#fff' },
  navBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  navActive: { borderBottomWidth: 3, borderColor: '#8c6239', backgroundColor: '#faf6f0' },
  navText: { fontWeight: 'bold', fontSize: 12, color: '#777' },
  navTextActive: { color: '#8c6239' },
  bannerInfo: { backgroundColor: '#27ae60', paddingVertical: 8, paddingHorizontal: 14 },
  bannerInfoText: { color: '#fff', fontSize: 12, fontWeight: 'bold', textAlign: 'center' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  labelSmall: { fontSize: 11, color: '#8c6239', fontWeight: 'bold', marginBottom: 4 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#eee' },
  chipTextWhite: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  timeBtn: { backgroundColor: '#faf8f5', borderWidth: 1.5, borderColor: '#8c6239', borderRadius: 8, padding: 11, alignItems: 'center' },
  timeBtnText: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  jamPill: { width: 72, paddingVertical: 10, borderRadius: 8, backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', alignItems: 'center' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 11, marginBottom: 10 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 13, borderRadius: 8, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 13, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: '#fff', padding: 20, borderRadius: 12 }
});
