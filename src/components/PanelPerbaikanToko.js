import React, { useState, useRef } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView, Image, Modal, TextInput, Alert
} from 'react-native';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { hitungJarakMeter, formatTanggalBaku, formatTanggalTampil } from '../utils/absenHelper';

export default function PanelPerbaikanToko({
  modeAdmin = false,
  bolehKelolaAdmin = true,
  karyawanAktif = null,
  lokasiAktif = null,
  daftarLokasi = [],
  daftarPerbaikan = [],
  waktuSekarang = new Date(),
  onTambahPerbaikan,
  onUpdatePerbaikan,
  onHapusPerbaikan,
}) {
  const [tiketSelesaiModal, setTiketSelesaiModal] = useState(null);
  const [catatanHasil, setCatatanHasil] = useState('');
  const [fotoSesudahUri, setFotoSesudahUri] = useState('');
  const [modeKameraSesudah, setModeKameraSesudah] = useState(false);
  const [sedangCekLokasi, setSedangCekLokasi] = useState(false);
  const [filterStatus, setFilterStatus] = useState('AKTIF');
  const [modalForm, setModalForm] = useState(false);
  const [judulRusak, setJudulRusak] = useState('');
  const [deskripsiRusak, setDeskripsiRusak] = useState('');
  const [urgensi, setUrgensi] = useState('BIASA');
  const [lokasiPilihanId, setLokasiPilihanId] = useState(lokasiAktif?.id || '');
  const [modalPilihToko, setModalPilihToko] = useState(false);
  const [fotoSebelumUri, setFotoSebelumUri] = useState('');
  const [kameraTerbuka, setKameraTerbuka] = useState(false);
  const [fotoDetailModal, setFotoDetailModal] = useState(null);
  const [idDipilihGabung, setIdDipilihGabung] = useState([]);
  const [izinKamera, mintaIzinKamera] = useCameraPermissions();
  const kameraRef = useRef(null);

  const kompresFotoOtomatis = async (uriAsli) => {
    try {
      const hasilKompres = await ImageManipulator.manipulateAsync(
        uriAsli,
        [{ resize: { width: 800 } }],
        { compress: 0.45, format: ImageManipulator.SaveFormat.JPEG }
      );
      return hasilKompres?.uri || uriAsli;
    } catch (e) {
      return uriAsli;
    }
  };

  const bukaKameraRusak = async (untukSesudah = false) => {
    if (!izinKamera?.granted) {
      const res = await mintaIzinKamera();
      if (!res?.granted) {
        Alert.alert('Izin Kamera Ditolak', 'Aktifkan izin kamera untuk memotret.');
        return;
      }
    }
    setModeKameraSesudah(untukSesudah === true);
    setKameraTerbuka(true);
  };

  const pilihFotoDariGaleri = async (untukSesudah = false) => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'image/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const uriDipilih = res.assets.at(0)?.uri;
      if (!uriDipilih) return;
      const uriKecil = await kompresFotoOtomatis(uriDipilih);
      if (untukSesudah === true) setFotoSesudahUri(uriKecil);
      else setFotoSebelumUri(uriKecil);
    } catch (e) {
      Alert.alert('Gagal Memilih Foto', 'Pastikan file yang dipilih berupa gambar.');
    }
  };

  const jepretFotoRusak = async () => {
    if (!kameraRef.current) return;
    try {
      const hasil = await kameraRef.current.takePictureAsync({ quality: 0.5 });
      if (hasil?.uri) {
        const uriKecil = await kompresFotoOtomatis(hasil.uri);
        if (modeKameraSesudah) setFotoSesudahUri(uriKecil);
        else setFotoSebelumUri(uriKecil);
        setKameraTerbuka(false);
      }
    } catch (e) {
      Alert.alert('Gagal Memotret', 'Silakan coba ketuk tombol potret sekali lagi.');
    }
  };
  const ambilKerjaanIni = (item) => {
    if (!onUpdatePerbaikan || !karyawanAktif) return;
    onUpdatePerbaikan({
      ...item,
      status: 'DIKERJAKAN',
      teknisiId: String(karyawanAktif.id),
      teknisiNama: karyawanAktif.nama,
    });
    Alert.alert('Kerjaan Diambil 🔧', `Tiket "${item.judul}" (${item.lokasiNama}) sedang Anda kerjakan.`);
  };

  const mulaiSelesaikanTiket = (item) => {
    setCatatanHasil('');
    setFotoSesudahUri('');
    setTiketSelesaiModal(item);
  };

  const kirimPenyelesaianTiket = () => {
    if (!tiketSelesaiModal || !onUpdatePerbaikan) return;
    if (!catatanHasil.trim()) {
      Alert.alert('Catatan Wajib Diisi', 'Tuliskan hasil perbaikan yang telah dikerjakan.');
      return;
    }
    if (!fotoSesudahUri) {
      Alert.alert('Foto Sesudah Wajib', 'Ambil foto hasil akhir setelah diperbaiki.');
      return;
    }
    onUpdatePerbaikan({
      ...tiketSelesaiModal,
      status: 'SELESAI',
      teknisiId: modeAdmin ? 'ADMIN' : String(karyawanAktif?.id || ''),
      teknisiNama: modeAdmin ? 'Admin / Vendor' : (karyawanAktif?.nama || 'Tim Lapangan'),
      tanggalSelesai: formatTanggalBaku(waktuSekarang),
      jamSelesai: waktuSekarang.toTimeString().slice(0, 5),
      catatanSelesai: catatanHasil.trim(),
      fotoSesudahUri,
    });
    setTiketSelesaiModal(null);
    Alert.alert('Perbaikan Selesai ✅', 'Foto sesudah & catatan terkirim! Status tugas diperbarui menjadi Selesai.');
  };

  const bukaModalPengajuan = () => {
    setJudulRusak('');
    setDeskripsiRusak('');
    setUrgensi('BIASA');
    setFotoSebelumUri('');
    const daftarToko = (daftarLokasi || []).filter((l) => String(l.tipe || '').toUpperCase() !== 'KANTOR');
    const defaultLok = lokasiAktif?.id || (daftarToko.at(0)?.id || (daftarLokasi.at(0)?.id || ''));
    setLokasiPilihanId(defaultLok);
    setModalForm(true);
  };

  const kirimPengajuanBaru = () => {
    if (!judulRusak.trim()) {
      Alert.alert('Judul Wajib Diisi', 'Tuliskan bagian/alat yang rusak (contoh: Lampu Etalase Mati).');
      return;
    }
    if (!fotoSebelumUri) {
      Alert.alert('Foto Sebelum Wajib', 'Ambil foto kondisi kerusakan terlebih dahulu agar tim pusat bisa menyiapkan alat.');
      return;
    }
    const lokObj =
      daftarLokasi.find((l) => String(l.id) === String(lokasiPilihanId)) ||
      lokasiAktif ||
      { id: '0', nama: 'Cabang' };

    const tiketBaru = {
      id: `PRB-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tanggalLapor: formatTanggalBaku(waktuSekarang),
      jamLapor: waktuSekarang.toTimeString().slice(0, 5),
      lokasiId: lokObj.id,
      lokasiNama: lokObj.nama,
      pelaporId: modeAdmin ? 'ADMIN' : String(karyawanAktif?.id || ''),
      pelaporNama: modeAdmin ? 'Staf Admin' : String(karyawanAktif?.nama || 'Karyawan'),
      judul: judulRusak.trim(),
      deskripsi: deskripsiRusak.trim(),
      urgensi,
      status: 'MENUNGGU_ACC',
      fotoSebelumUri,
      teknisiId: '',
      teknisiNama: '',
      tanggalSelesai: '',
      jamSelesai: '',
      catatanSelesai: '',
      fotoSesudahUri: '',
    };

    if (onTambahPerbaikan) onTambahPerbaikan(tiketBaru);
    setModalForm(false);
    Alert.alert(
      'Pengajuan Terkirim ✅',
      'Laporan terkirim ke Notifikasi Admin untuk diperiksa, digabung (jika perlu), dan diterbitkan Surat Perintahnya.'
    );
  };
  const accSatuanAdmin = (item) => {
    if (!onUpdatePerbaikan) return;
    onUpdatePerbaikan({ ...item, status: 'MENUNGGU' });
    setIdDipilihGabung((prev) => prev.filter((x) => x !== item.id));
    Alert.alert('Tugas Diterbitkan ✅', `"${item.judul}" siap dikerjakan tim lapangan.`);
  };

  const togglePilihGabung = (item) => {
    setIdDipilihGabung((prev) =>
      prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
    );
  };

  const gabungkanTiketTerpilih = () => {
    const dipilihList = (daftarPerbaikan || []).filter((p) => idDipilihGabung.includes(p.id));
    if (dipilihList.length < 2) {
      Alert.alert('Pilih Minimal 2 Laporan', 'Centang minimal 2 laporan di toko yang sama untuk digabungkan.');
      return;
    }
    const idLokPertama = String(dipilihList.at(0).lokasiId);
    const bedaToko = dipilihList.some((p) => String(p.lokasiId) !== idLokPertama);
    if (bedaToko) {
      Alert.alert('Harus Toko yang Sama', 'Penggabungan tugas hanya berlaku untuk laporan di 1 cabang toko yang sama.');
      return;
    }
    const utama = dipilihList.at(0);
    const judulGabung = `${dipilihList.length} Perbaikan Ringan: ${dipilihList.map((x) => x.judul).join(' + ')}`;
    const descGabung = dipilihList
      .map((x, i) => `${i + 1}. ${x.judul}${x.deskripsi ? ` (${x.deskripsi})` : ''} [Pelapor: ${x.pelaporNama}]`)
      .join('\n');
    const adaUrgent = dipilihList.some((x) => String(x.urgensi || '').toUpperCase() === 'URGENT');

    const tiketGabungan = {
      ...utama,
      id: `PRB-GBG-${Date.now()}`,
      judul: judulGabung,
      deskripsi: descGabung,
      urgensi: adaUrgent ? 'URGENT' : 'BIASA',
      status: 'MENUNGGU_ACC',
      pelaporNama: `Gabungan (${dipilihList.length} Laporan)`,
    };

    if (onTambahPerbaikan) onTambahPerbaikan(tiketGabungan);
    if (onHapusPerbaikan) {
      dipilihList.forEach((lama) => onHapusPerbaikan(lama.id));
    }
    setIdDipilihGabung([]);
    Alert.alert(
      'Berhasil Digabung ✅',
      `${dipilihList.length} laporan digabungkan. Ketuk "✅ Setujui Surat Perintah" untuk menerbitkannya.`
    );
  };
  const konfirmasiHapus = (item) => {
    Alert.alert(
      'Hapus Laporan Perbaikan?',
      `Hapus tiket "${item.judul}" (${item.lokasiNama})?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: () => onHapusPerbaikan && onHapusPerbaikan(item.id) },
      ]
    );
  };

  const daftarTampak = (daftarPerbaikan || []).filter((p) => {
    const st = String(p.status || 'MENUNGGU').toUpperCase();
    if (modeAdmin) return true;
    if (st !== 'MENUNGGU_ACC') return true;
    return String(p.lokasiId) === String(lokasiAktif?.id) || String(p.pelaporId) === String(karyawanAktif?.id);
  });

  const listTerfilter = daftarTampak.filter((p) => {
    const st = String(p.status || 'MENUNGGU').toUpperCase();
    return filterStatus === 'SELESAI' ? st === 'SELESAI' : st !== 'SELESAI';
  });

  const jumlahMenungguAcc = (daftarPerbaikan || []).filter(
    (p) => String(p.status || '').toUpperCase() === 'MENUNGGU_ACC'
  ).length;
  const jumlahMenunggu = daftarTampak.filter(
    (p) => String(p.status || 'MENUNGGU').toUpperCase() === 'MENUNGGU'
  ).length;

  return (
    <View style={styles.wrap}>
      <View style={styles.topCard}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.headerTitle}>🛠️ Pengajuan & Perbaikan Toko</Text>
            <Text style={styles.sub}>
              {modeAdmin && jumlahMenungguAcc > 0
                ? `Ada ${jumlahMenungguAcc} pengajuan baru menunggu ACC Admin`
                : jumlahMenunggu > 0
                ? `Ada ${jumlahMenunggu} tugas siap dikerjakan tim lapangan`
                : 'Semua laporan kerusakan terpantau rapi (Before - After)'}
            </Text>
          </View>
          <TouchableOpacity style={styles.btnAjukan} onPress={bukaModalPengajuan}>
            <Text style={styles.btnAjukanText}>+ Lapor Rusak</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterBtn, filterStatus === 'AKTIF' && styles.filterBtnAktif]}
            onPress={() => setFilterStatus('AKTIF')}
          >
            <Text style={[styles.filterText, filterStatus === 'AKTIF' && styles.filterTextAktif]}>
              🔔 Aktif ({daftarTampak.filter((p) => p.status !== 'SELESAI').length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterBtn, filterStatus === 'SELESAI' && styles.filterBtnAktif]}
            onPress={() => setFilterStatus('SELESAI')}
          >
            <Text style={[styles.filterText, filterStatus === 'SELESAI' && styles.filterTextAktif]}>
              ✅ Riwayat Selesai ({daftarTampak.filter((p) => p.status === 'SELESAI').length})
            </Text>
          </TouchableOpacity>
        </View>

        {modeAdmin && idDipilihGabung.length > 0 && (
          <View style={{ marginTop: 10, backgroundColor: '#fef3c7', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#d97706' }}>
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400e', marginBottom: 6 }}>
              Terpilih {idDipilihGabung.length} laporan untuk digabung menjadi 1 tugas kunjungan:
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#15803d', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                onPress={gabungkanTiketTerpilih}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 11 }}>🔗 Gabungkan Jadi 1 Tugas</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ backgroundColor: '#e2e8f0', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 }}
                onPress={() => setIdDipilihGabung([])}
              >
                <Text style={{ color: '#334155', fontWeight: 'bold', fontSize: 11 }}>Batal</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {listTerfilter.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.sub}>
            {filterStatus === 'AKTIF'
              ? 'Belum ada laporan kerusakan toko yang menunggu perbaikan.'
              : 'Belum ada riwayat perbaikan yang selesai.'}
          </Text>
        </View>
      ) : (
        listTerfilter.map((item) => {
          const stUpper = String(item.status || 'MENUNGGU').toUpperCase();
          const isUrgent = String(item.urgensi || '').toUpperCase() === 'URGENT';
          const terpilihGabung = idDipilihGabung.includes(item.id);
          const warnaBadge =
            stUpper === 'SELESAI'
              ? '#15803d'
              : stUpper === 'DIKERJAKAN'
              ? '#2563eb'
              : stUpper === 'MENUNGGU_ACC'
              ? '#7c3aed'
              : '#d97706';
          const labelBadge =
            stUpper === 'SELESAI'
              ? '✅ SELESAI'
              : stUpper === 'DIKERJAKAN'
              ? `🔧 DIKERJAKAN (${item.teknisiNama || 'Tim'})`
              : stUpper === 'MENUNGGU_ACC'
              ? '⏳ MENUNGGU ACC ADMIN'
              : '📋 SURAT PERINTAH TERBIT';
          return (
            <View
              key={item.id}
              style={[
                styles.tiketCard,
                { borderLeftWidth: 4, borderLeftColor: isUrgent && stUpper !== 'SELESAI' ? '#dc2626' : warnaBadge },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.tiketLokasi}>🏪 {item.lokasiNama}</Text>
                  <Text style={styles.tiketJudul}>{item.judul}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: warnaBadge }]}>
                  <Text style={styles.statusBadgeText}>{labelBadge}</Text>
                </View>
              </View>

              {isUrgent && stUpper !== 'SELESAI' && (
                <Text style={styles.urgentTag}>🚨 PRIORITAS MENDESAK (URGENT)</Text>
              )}

              {item.deskripsi ? <Text style={styles.tiketDesc}>{item.deskripsi}</Text> : null}

              <Text style={styles.metaText}>
                Dilaporkan oleh {item.pelaporNama} • {formatTanggalTampil(item.tanggalLapor)} ({item.jamLapor || '-'})
              </Text>

              <View style={styles.fotoCompareRow}>
                {item.fotoSebelumUri ? (
                  <TouchableOpacity
                    style={styles.fotoBox}
                    onPress={() => setFotoDetailModal({ uri: item.fotoSebelumUri, judul: `SEBELUM — ${item.judul}` })}
                  >
                    <Image source={{ uri: item.fotoSebelumUri }} style={styles.thumbFoto} />
                    <Text style={styles.fotoCap}>📸 Foto Sebelum</Text>
                  </TouchableOpacity>
                ) : null}

                {item.fotoSesudahUri ? (
                  <TouchableOpacity
                    style={styles.fotoBox}
                    onPress={() => setFotoDetailModal({ uri: item.fotoSesudahUri, judul: `SESUDAH — ${item.judul}` })}
                  >
                    <Image source={{ uri: item.fotoSesudahUri }} style={styles.thumbFoto} />
                    <Text style={[styles.fotoCap, { color: '#15803d' }]}>✅ Foto Sesudah</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {stUpper === 'SELESAI' && (
                <View style={styles.selesaiBox}>
                  <Text style={styles.selesaiTitle}>
                    🛠️ Dikerjakan oleh: {item.teknisiNama || '-'} ({formatTanggalTampil(item.tanggalSelesai)})
                  </Text>
                  {item.catatanSelesai ? (
                    <Text style={styles.selesaiKet}>📝 Hasil: {item.catatanSelesai}</Text>
                  ) : null}
                </View>
              )}

              <View style={styles.actionRow}>
                {modeAdmin && bolehKelolaAdmin && stUpper === 'MENUNGGU_ACC' && (
                  <>
                    <TouchableOpacity
                      style={[styles.btnKerjakan, { backgroundColor: '#15803d' }]}
                      onPress={() => accSatuanAdmin(item)}
                    >
                      <Text style={styles.btnKerjakanText}>✅ ACC Terbitkan</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.btnKerjakan,
                        { backgroundColor: terpilihGabung ? '#b45309' : '#f3e5d8' },
                      ]}
                      onPress={() => togglePilihGabung(item)}
                    >
                      <Text style={[styles.btnKerjakanText, { color: terpilihGabung ? '#fff' : '#2c2520' }]}>
                        {terpilihGabung ? '☑️ Terpilih Gabung' : '⬜ Pilih Gabung'}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                {!modeAdmin && stUpper === 'MENUNGGU' && (
                  <TouchableOpacity style={[styles.btnKerjakan, { backgroundColor: '#2563eb' }]} onPress={() => ambilKerjaanIni(item)}>
                    <Text style={styles.btnKerjakanText}>🔧 Ambil Kerjaan Ini</Text>
                  </TouchableOpacity>
                )}

                {!modeAdmin && (stUpper === 'MENUNGGU' || stUpper === 'DIKERJAKAN') && (
                  <TouchableOpacity
                    style={styles.btnKerjakan}
                    onPress={() => mulaiSelesaikanTiket(item)}
                  >
                    <Text style={styles.btnKerjakanText}>✅ Selesaikan Perbaikan (Foto Sesudah)</Text>
                  </TouchableOpacity>
                )}

                {modeAdmin && bolehKelolaAdmin && (stUpper === 'MENUNGGU' || stUpper === 'DIKERJAKAN') && (
                  <TouchableOpacity
                    style={styles.btnKerjakan}
                    onPress={() => mulaiSelesaikanTiket(item)}
                  >
                    <Text style={styles.btnKerjakanText}>✅ Selesaikan (Admin / Vendor)</Text>
                  </TouchableOpacity>
                )}

                {modeAdmin && onHapusPerbaikan && (
                  <TouchableOpacity style={styles.btnHapus} onPress={() => konfirmasiHapus(item)}>
                    <Text style={styles.btnHapusText}>🗑️ Hapus</Text>
                  </TouchableOpacity>
                )}
                )}
              </View>
            </View>
          );
        })
      )}
      <Modal visible={modalForm} transparent animationType="slide" onRequestClose={() => setModalForm(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <ScrollView>
              <Text style={styles.modalTitle}>🛠️ Laporkan Kerusakan / Perbaikan Toko</Text>

              {modeAdmin && (
                <View style={{ marginBottom: 10 }}>
                  <Text style={styles.label}>PILIH CABANG TOKO:</Text>
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: '#cbd5e1',
                      borderRadius: 8,
                      padding: 11,
                      backgroundColor: '#faf8f5',
                    }}
                    onPress={() => setModalPilihToko(true)}
                  >
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2c2520' }}>
                      🏪 {daftarLokasi.find((l) => String(l.id) === String(lokasiPilihanId))?.nama || 'Pilih Cabang Toko'}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#8c6239', fontWeight: 'bold' }}>Pilih ▼</Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.label}>JUDUL KERUSAKAN:</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Lampu Etalase Bibit Mati / Pintu Macet"
                value={judulRusak}
                onChangeText={setJudulRusak}
              />

              <Text style={styles.label}>KETERANGAN DETAIL (OPSIONAL):</Text>
              <TextInput
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                placeholder="Jelaskan posisi atau jumlah komponen yang rusak..."
                multiline
                value={deskripsiRusak}
                onChangeText={setDeskripsiRusak}
              />

              <Text style={styles.label}>TINGKAT URGENSI:</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {Array.of(['BIASA', '🟡 Biasa'], ['URGENT', '🚨 Mendesak (Urgent)']).map(([kode, lbl]) => {
                  const aktif = urgensi === kode;
                  return (
                    <TouchableOpacity
                      key={kode}
                      style={[
                        styles.urgBtn,
                        aktif && { backgroundColor: kode === 'URGENT' ? '#dc2626' : '#8c6239', borderColor: 'transparent' },
                      ]}
                      onPress={() => setUrgensi(kode)}
                    >
                      <Text style={{ fontWeight: 'bold', fontSize: 12, color: aktif ? '#fff' : '#2c2520' }}>
                        {lbl}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>FOTO KONDISI RUSAK (SEBELUM DIPERBAIKI):</Text>
              {fotoSebelumUri ? (
                <View style={{ marginBottom: 10 }}>
                  <Image source={{ uri: fotoSebelumUri }} style={{ width: '100%', height: 160, borderRadius: 10 }} />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    <TouchableOpacity style={[styles.btnFotoUlang, { flex: 1, marginTop: 0 }]} onPress={() => bukaKameraRusak(false)}>
                      <Text style={styles.btnFotoUlangText}>📸 Kamera Ulang</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.btnFotoUlang, { flex: 1, marginTop: 0 }]} onPress={() => pilihFotoDariGaleri(false)}>
                      <Text style={styles.btnFotoUlangText}>🖼️ Galeri Ulang</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TouchableOpacity style={[styles.btnAmbilFoto, { flex: 1, marginBottom: 0 }]} onPress={() => bukaKameraRusak(false)}>
                    <Text style={styles.btnAmbilFotoText}>📸 Kamera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnAmbilFoto, { flex: 1, marginBottom: 0, backgroundColor: '#eff6ff', borderColor: '#2563eb' }]} onPress={() => pilihFotoDariGaleri(false)}>
                    <Text style={[styles.btnAmbilFotoText, { color: '#1d4ed8' }]}>🖼️ Dari Galeri</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  style={{ flex: 1, backgroundColor: '#e9dfd4', padding: 12, borderRadius: 10 }}
                  onPress={() => { setKameraTerbuka(false); setModalForm(false); }}
                >
                  <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#2c2520' }}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, backgroundColor: '#15803d', padding: 12, borderRadius: 10 }}
                  onPress={kirimPengajuanBaru}
                >
                  <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#fff' }}>Kirim Laporan ✅</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
        {kameraTerbuka && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000', zIndex: 99 }}>
            <CameraView ref={kameraRef} style={{ flex: 1 }} facing="back" />
            <View style={{ position: 'absolute', top: 44, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.7)', padding: 12, borderRadius: 10 }}>
              <Text style={{ color: '#f5d08a', fontWeight: 'bold', fontSize: 15, textAlign: 'center' }}>
                📸 Foto Kondisi Rusak (Sebelum Perbaikan)
              </Text>
            </View>
            <View style={{ position: 'absolute', bottom: 32, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => setKameraTerbuka(false)} style={{ backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>✕ Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={jepretFotoRusak} style={{ backgroundColor: '#16a34a', paddingVertical: 14, paddingHorizontal: 26, borderRadius: 30, borderWidth: 3, borderColor: '#fff' }}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>📸 POTRET</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Modal>

      <Modal visible={!!tiketSelesaiModal} transparent animationType="slide" onRequestClose={() => { setKameraTerbuka(false); setTiketSelesaiModal(null); }}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <ScrollView>
              <Text style={styles.modalTitle}>✅ Selesaikan Perbaikan: {tiketSelesaiModal?.lokasiNama}</Text>
              <Text style={styles.label}>CATATAN HASIL PERBAIKAN:</Text>
              <TextInput
                style={[styles.input, { minHeight: 75, textAlignVertical: 'top' }]}
                placeholder="Contoh: Lampu sorot sudah diganti baru dan menyala normal..."
                multiline
                value={catatanHasil}
                onChangeText={setCatatanHasil}
              />
              <Text style={styles.label}>FOTO HASIL AKHIR (SESUDAH DIPERBAIKI):</Text>
              {fotoSesudahUri ? (
                <View style={{ marginBottom: 10 }}>
                  <Image source={{ uri: fotoSesudahUri }} style={{ width: '100%', height: 160, borderRadius: 10 }} />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    <TouchableOpacity style={[styles.btnFotoUlang, { flex: 1, marginTop: 0 }]} onPress={() => bukaKameraRusak(true)}>
                      <Text style={styles.btnFotoUlangText}>📸 Kamera Ulang</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.btnFotoUlang, { flex: 1, marginTop: 0 }]} onPress={() => pilihFotoDariGaleri(true)}>
                      <Text style={styles.btnFotoUlangText}>🖼️ Galeri Ulang</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TouchableOpacity style={[styles.btnAmbilFoto, { flex: 1, marginBottom: 0 }]} onPress={() => bukaKameraRusak(true)}>
                    <Text style={styles.btnAmbilFotoText}>📸 Kamera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnAmbilFoto, { flex: 1, marginBottom: 0, backgroundColor: '#eff6ff', borderColor: '#2563eb' }]} onPress={() => pilihFotoDariGaleri(true)}>
                    <Text style={[styles.btnAmbilFotoText, { color: '#1d4ed8' }]}>🖼️ Dari Galeri</Text>
                  </TouchableOpacity>
                </View>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#e9dfd4', padding: 12, borderRadius: 10 }} onPress={() => { setKameraTerbuka(false); setTiketSelesaiModal(null); }}>
                  <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#2c2520' }}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#15803d', padding: 12, borderRadius: 10 }} onPress={kirimPenyelesaianTiket}>
                  <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#fff' }}>Simpan Selesai ✅</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
        {kameraTerbuka && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000', zIndex: 99 }}>
            <CameraView ref={kameraRef} style={{ flex: 1 }} facing="back" />
            <View style={{ position: 'absolute', top: 44, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.7)', padding: 12, borderRadius: 10 }}>
              <Text style={{ color: '#f5d08a', fontWeight: 'bold', fontSize: 15, textAlign: 'center' }}>
                ✅ Foto Hasil Akhir (Sesudah Perbaikan)
              </Text>
            </View>
            <View style={{ position: 'absolute', bottom: 32, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => setKameraTerbuka(false)} style={{ backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>✕ Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={jepretFotoRusak} style={{ backgroundColor: '#16a34a', paddingVertical: 14, paddingHorizontal: 26, borderRadius: 30, borderWidth: 3, borderColor: '#fff' }}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>📸 POTRET</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Modal>
      <Modal visible={kameraTerbuka} animationType="slide" onRequestClose={() => setKameraTerbuka(false)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <CameraView ref={kameraRef} style={{ flex: 1 }} facing="back" />
          <View style={{ position: 'absolute', top: 44, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.7)', padding: 12, borderRadius: 10 }}>
            <Text style={{ color: '#f5d08a', fontWeight: 'bold', fontSize: 15, textAlign: 'center' }}>
              {modeKameraSesudah ? '✅ Foto Hasil Akhir (Sesudah Perbaikan)' : '📸 Foto Kondisi Rusak (Sebelum Perbaikan)'}
            </Text>
          </View>
          <View style={{ position: 'absolute', bottom: 32, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => setKameraTerbuka(false)} style={{ backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 }}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>✕ Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={jepretFotoRusak} style={{ backgroundColor: '#16a34a', paddingVertical: 14, paddingHorizontal: 26, borderRadius: 30, borderWidth: 3, borderColor: '#fff' }}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>📸 POTRET</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={!!fotoDetailModal} transparent animationType="fade" onRequestClose={() => setFotoDetailModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{fotoDetailModal?.judul}</Text>
            {fotoDetailModal?.uri ? (
              <Image source={{ uri: fotoDetailModal.uri }} style={{ width: '100%', height: 280, borderRadius: 10, marginVertical: 10 }} />
            ) : null}
            <TouchableOpacity
              style={{ backgroundColor: '#e9dfd4', padding: 11, borderRadius: 8 }}
              onPress={() => setFotoDetailModal(null)}
            >
              <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#2c2520' }}>Tutup Foto</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={modalPilihToko} transparent animationType="fade" onRequestClose={() => setModalPilihToko(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🏪 Pilih Cabang Toko</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {[...(daftarLokasi || [])]
                .filter((l) => String(l.tipe || '').toUpperCase() !== 'KANTOR')
                .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { numeric: true }))
                .map((l) => {
                  const aktif = String(l.id) === String(lokasiPilihanId);
                  return (
                    <TouchableOpacity
                      key={l.id}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                        borderRadius: 9,
                        marginBottom: 7,
                        backgroundColor: aktif ? '#8c6239' : '#faf8f5',
                        borderWidth: 1,
                        borderColor: aktif ? '#8c6239' : '#e2d8ce',
                      }}
                      onPress={() => {
                        setLokasiPilihanId(l.id);
                        setModalPilihToko(false);
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: aktif ? '#fff' : '#2c2520' }}>
                        {aktif ? '✅ ' : '🏪 '}{l.nama}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
            <TouchableOpacity
              style={{ backgroundColor: '#e9dfd4', padding: 11, borderRadius: 8, marginTop: 8 }}
              onPress={() => setModalPilihToko(false)}
            >
              <Text style={{ textAlign: 'center', fontWeight: 'bold', color: '#2c2520' }}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  topCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, elevation: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  btnAjukan: { backgroundColor: '#b45309', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 9 },
  btnAjukanText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  filterRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  filterBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f3e5d8', alignItems: 'center' },
  filterBtnAktif: { backgroundColor: '#8c6239' },
  filterText: { fontSize: 11, fontWeight: 'bold', color: '#2c2520' },
  filterTextAktif: { color: '#fff' },
  emptyBox: { backgroundColor: '#fff', padding: 20, borderRadius: 12, alignItems: 'center' },
  tiketCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 2 },
  tiketLokasi: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  tiketJudul: { fontSize: 14, fontWeight: 'bold', color: '#2c2520', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusBadgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  urgentTag: { fontSize: 10, fontWeight: 'bold', color: '#dc2626', marginTop: 4 },
  tiketDesc: { fontSize: 12, color: '#334155', marginTop: 6 },
  metaText: { fontSize: 10, color: '#64748b', marginTop: 6 },
  fotoCompareRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  fotoBox: { flex: 1 },
  thumbFoto: { width: '100%', height: 120, borderRadius: 8, backgroundColor: '#eee' },
  fotoCap: { fontSize: 10, fontWeight: 'bold', color: '#475569', marginTop: 3, textAlign: 'center' },
  selesaiBox: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', borderRadius: 8, padding: 10, marginTop: 10 },
  selesaiTitle: { fontSize: 11, fontWeight: 'bold', color: '#15803d' },
  selesaiKet: { fontSize: 11, color: '#166534', marginTop: 3 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btnKerjakan: { flex: 1, backgroundColor: '#15803d', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center' },
  btnKerjakanText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  btnHapus: { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#dc2626', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  btnHapusText: { color: '#dc2626', fontWeight: 'bold', fontSize: 11 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, maxHeight: '88%' },
  modalTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 10 },
  label: { fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#faf8f5', marginBottom: 10, fontSize: 13 },
  chipLok: { backgroundColor: '#f3e5d8', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, marginRight: 6 },
  chipLokAktif: { backgroundColor: '#8c6239' },
  chipLokText: { fontSize: 11, fontWeight: 'bold', color: '#2c2520' },
  urgBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', backgroundColor: '#faf8f5' },
  btnAmbilFoto: { backgroundColor: '#fef3c7', borderWidth: 1.5, borderColor: '#d97706', borderStyle: 'dashed', padding: 14, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  btnAmbilFotoText: { color: '#b45309', fontWeight: 'bold', fontSize: 13 },
  btnFotoUlang: { backgroundColor: '#e9dfd4', padding: 8, borderRadius: 8, alignItems: 'center', marginTop: 6 },
  btnFotoUlangText: { color: '#2c2520', fontWeight: 'bold', fontSize: 11 },
});
