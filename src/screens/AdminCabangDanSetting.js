import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
  Image,
  Modal,
} from 'react-native';
import {
  formatTanggalBaku,
  formatTanggalTampil,
  normalisasiTanggalStr,
  keMenit,
} from '../utils/absenHelper';
import { eksporLaporanDanMasterExcel, imporMasterDariExcel } from '../utils/excelHelper';

export function TabMonitoringCabang({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  waktuSekarang,
  cabangDipilih,
  setCabangDipilih,
  onSyncManual,
  sedangSync,
}) {
  const [fotoModal, setFotoModal] = useState(null);
  const tglHariIni = formatTanggalBaku(waktuSekarang);
  const menitSekarang = keMenit(waktuSekarang.toTimeString().slice(0, 5));

  const cekStatusCabang = (lok) => {
    const logHariIni = riwayatAbsen.filter(
      (r) => normalisasiTanggalStr(r.tanggal) === tglHariIni && r.lokasiId === lok.id
    );
    const logBuka = logHariIni.find(
      (r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR'
    );
    const logTutup = logHariIni.find(
      (r) => r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR'
    );
    const menitBukaJadwal = keMenit(lok.jamBuka || '09:00');
    const isTelat =
      logBuka &&
      ((Number(logBuka.telatMenit) || 0) > 0 ||
        String(logBuka.statusTelat || '').toUpperCase().includes('TERLAMBAT'));

    if (!logBuka) {
      if (menitSekarang > menitBukaJadwal + 5) {
        return { warna: '#dc2626', label: 'Belum Buka', logBuka: null, logTutup: null };
      }
      return { warna: '#94a3b8', label: 'Menunggu Jadwal', logBuka: null, logTutup: null };
    }
    if (isTelat) {
      return {
        warna: '#f59e0b',
        label: `Telat ${Number(logBuka.telatMenit) || ''}m`,
        logBuka,
        logTutup,
      };
    }
    if (!logTutup) {
      return { warna: '#16a34a', label: 'Buka Tepat Waktu', logBuka, logTutup: null };
    }
    return { warna: '#16a34a', label: 'Normal & Closing', logBuka, logTutup };
  };

  if (cabangDipilih) {
    const lok = daftarLokasi.find((l) => l.id === cabangDipilih) || daftarLokasi[0];
    const status = cekStatusCabang(lok);
    const kryCabang = daftarKaryawan.filter((k) => k.lokasiId === lok.id && k.status !== 'RESIGN');
    const logCabang = riwayatAbsen
      .filter((r) => r.lokasiId === lok.id)
      .slice(0, 10);

    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity style={styles.btnKembaliCabang} onPress={() => setCabangDipilih(null)}>
          <Text style={styles.btnKembaliCabangText}>← Kembali ke Semua Cabang</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{lok.nama}</Text>
            <View style={[styles.dotBesar, { backgroundColor: status.warna }]} />
          </View>
          <Text style={styles.subText}>
            Jadwal: {lok.jamBuka} - {lok.jamTutup} • Radius: {lok.radiusMeter}m • Status: {status.label}
          </Text>
          <Text style={styles.subText}>
            Tim Cabang: {kryCabang.map((k) => k.nama).join(', ') || 'Belum ada karyawan'}
          </Text>
        </View>
        <Text style={styles.secTitle}>Riwayat & Bukti Foto Cabang Ini</Text>
        {logCabang.length === 0 ? (
          <Text style={styles.emptyText}>Belum ada riwayat absensi di cabang ini.</Text>
        ) : (
          logCabang.map((r) => (
            <View key={r.id} style={styles.logCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.logJudul}>{r.jenis} • {r.karyawanNama}</Text>
                <Text style={styles.logJam}>{formatTanggalTampil(r.tanggal)} • {r.jamServer || r.jam}</Text>
              </View>
              <Text style={styles.subText}>Status: {r.statusTelat || 'OK'} • GPS: {r.jarakMeter}m</Text>
              <TouchableOpacity
                style={styles.btnLihatFoto}
                onPress={() => setFotoModal(r)}
              >
                <Text style={styles.btnLihatFotoText}>🖼️ Lihat Foto Toko & Selfie</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        <Modal visible={!!fotoModal} transparent animationType="fade" onRequestClose={() => setFotoModal(null)}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              <Text style={styles.cardTitle}>Bukti Foto: {fotoModal?.karyawanNama}</Text>
              <Text style={styles.subText}>{fotoModal?.jenis} • {fotoModal?.jamServer || fotoModal?.jam}</Text>
              <Text style={styles.labelFoto}>1. Foto Kondisi Toko:</Text>
              {String(fotoModal?.fotoTokoUri || '').startsWith('http') ? (
                <Image source={{ uri: fotoModal.fotoTokoUri }} style={styles.imgPreview} resizeMode="cover" />
              ) : (
                <Text style={styles.emptyText}>Foto belum terunggah ke Google Drive</Text>
              )}
              <Text style={styles.labelFoto}>2. Foto Selfie Karyawan:</Text>
              {String(fotoModal?.fotoWajahUri || '').startsWith('http') ? (
                <Image source={{ uri: fotoModal.fotoWajahUri }} style={styles.imgPreview} resizeMode="cover" />
              ) : (
                <Text style={styles.emptyText}>Foto belum terunggah ke Google Drive</Text>
              )}
              <TouchableOpacity style={styles.btnTutupModal} onPress={() => setFotoModal(null)}>
                <Text style={styles.btnTutupModalText}>Tutup Foto</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.rowBetween}>
        <Text style={styles.secTitle}>Status Cabang Hari Ini ({formatTanggalTampil(tglHariIni)})</Text>
        <TouchableOpacity style={styles.btnRefresh} onPress={onSyncManual} disabled={sedangSync}>
          <Text style={styles.btnRefreshText}>{sedangSync ? 'Memuat...' : '🔄 Refresh'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.legendRow}>
        <Text style={styles.legendItem}>🟢 Tepat Waktu</Text>
        <Text style={styles.legendItem}>🟡 Terlambat</Text>
        <Text style={styles.legendItem}>🔴 Belum Buka</Text>
      </View>

      {daftarLokasi.map((lok) => {
        const st = cekStatusCabang(lok);
        return (
          <TouchableOpacity
            key={lok.id}
            style={styles.cabangCard}
            onPress={() => setCabangDipilih(lok.id)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.cabangNama}>{lok.nama}</Text>
              <Text style={styles.subText}>
                {st.label} {st.logBuka ? `• Buka ${st.logBuka.jamServer || st.logBuka.jam} (${st.logBuka.karyawanNama})` : `• Jadwal ${lok.jamBuka}`}
              </Text>
            </View>
            <View style={[styles.dotBesar, { backgroundColor: st.warna }]} />
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}
export function TabSettingMaster({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  onUpdateLokasi,
  onUpdateKaryawan,
  onImportMassal,
  onGantiPinAdmin,
  onKembaliKeUtama,
  renderFormLokasi,
  renderFormKaryawan,
}) {
  const [subTab, setSubTab] = useState('LOKASI');
  const [pinAdminBaru, setPinAdminBaru] = useState('');
  const [recoveryBaru, setRecoveryBaru] = useState('');

  const handleEkspor = async () => {
    try {
      await eksporLaporanDanMasterExcel({ daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur });
    } catch (e) {
      Alert.alert('Gagal Ekspor', 'Terjadi kendala saat membuat file Excel.');
    }
  };

  const handleImpor = async () => {
    try {
      const hasil = await imporMasterDariExcel({
        daftarLokasiLama: daftarLokasi,
        daftarKaryawanLama: daftarKaryawan,
      });
      if (!hasil) return;
      onImportMassal(hasil.lokasiBaru, hasil.karyawanBaru);
      Alert.alert('Impor Berhasil', 'Data cabang dan karyawan telah diperbarui & disinkronkan.');
    } catch (e) {
      Alert.alert('Gagal Impor', 'Pastikan format kolom Excel sesuai template master.');
    }
  };

  const simpanKeamanan = () => {
    if (pinAdminBaru && !/^\d{4,6}$/.test(pinAdminBaru.trim())) {
      Alert.alert('PIN Tidak Valid', 'PIN Admin harus 4 sampai 6 angka.');
      return;
    }
    if (!pinAdminBaru && !recoveryBaru.trim()) {
      Alert.alert('Kosong', 'Isi PIN Admin baru atau Kode Pemulihan baru.');
      return;
    }
    onGantiPinAdmin(pinAdminBaru.trim() || undefined, recoveryBaru.trim().toUpperCase() || undefined);
    setPinAdminBaru('');
    setRecoveryBaru('');
    Alert.alert('Tersimpan', 'Pengaturan keamanan Admin berhasil diperbarui & dikirim ke Spreadsheet.');
  };

  return (
    <View style={{ flex: 1 }}>
      {/* HEADER FREEZE KHUSUS HALAMAN SETTING */}
      <View style={styles.settingFreezeHeader}>
        <View style={styles.settingTopRow}>
          <TouchableOpacity style={styles.btnBackPro} onPress={onKembaliKeUtama}>
            <Text style={styles.btnBackProText}>← Kembali</Text>
          </TouchableOpacity>
          <Text style={styles.settingHeaderTitle}>⚙️ Pengaturan Master</Text>
        </View>
        <View style={styles.subTabRow}>
          {[
            { id: 'LOKASI', label: '📍 Lokasi & GPS' },
            { id: 'KARYAWAN', label: '👤 Karyawan & PIN' },
            { id: 'EXCEL_AMAN', label: '📊 Excel & Keamanan' },
          ].map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.subTabBtn, subTab === item.id && styles.subTabBtnAktif]}
              onPress={() => setSubTab(item.id)}
            >
              <Text style={[styles.subTabText, subTab === item.id && { color: '#fff' }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {subTab === 'LOKASI' && renderFormLokasi()}
        {subTab === 'KARYAWAN' && renderFormKaryawan()}
        {subTab === 'EXCEL_AMAN' && (
          <View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>📊 Laporan & Master Excel (.xlsx)</Text>
              <Text style={styles.subText}>
                Unduh rapor kehadiran (termasuk link foto Google Drive) atau impor perubahan cabang & PIN secara massal.
              </Text>
              <TouchableOpacity style={styles.btnPrimary} onPress={handleEkspor}>
                <Text style={styles.btnPrimaryText}>📤 Ekspor Laporan & Master Excel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: '#0f766e', marginTop: 10 }]} onPress={handleImpor}>
                <Text style={styles.btnPrimaryText}>📥 Impor Master dari Excel</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>🔐 Keamanan PIN & Kode Pemulihan Admin</Text>
              <Text style={styles.subText}>
                Kode Pemulihan digunakan untuk mereset PIN jika Anda lupa. Data otomatis tersimpan di sheet Pengaturan_Admin.
              </Text>
              <TextInput
                style={styles.input}
                placeholder="PIN Admin Baru (4–6 Angka, kosongkan jika tetap)"
                keyboardType="numeric"
                maxLength={6}
                value={pinAdminBaru}
                onChangeText={setPinAdminBaru}
              />
              <TextInput
                style={styles.input}
                placeholder="Kode Pemulihan Baru (contoh: AURA2026)"
                autoCapitalize="characters"
                value={recoveryBaru}
                onChangeText={setRecoveryBaru}
              />
              <TouchableOpacity style={styles.btnPrimary} onPress={simpanKeamanan}>
                <Text style={styles.btnPrimaryText}>Simpan Pengaturan Keamanan</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  secTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  legendRow: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginBottom: 12 },
  legendItem: { fontSize: 11, fontWeight: '700', color: '#334155' },
  btnRefresh: { backgroundColor: '#dbeafe', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  btnRefreshText: { color: '#1e3a8a', fontWeight: '800', fontSize: 12 },
  cabangCard: { backgroundColor: '#fff', padding: 14, borderRadius: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  cabangNama: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  subText: { fontSize: 12, color: '#64748b', marginTop: 3 },
  dotBesar: { width: 18, height: 18, borderRadius: 9, marginLeft: 10 },
  btnKembaliCabang: { backgroundColor: '#e2e8f0', padding: 10, borderRadius: 10, alignSelf: 'flex-start', marginBottom: 12 },
  btnKembaliCabangText: { color: '#0f172a', fontWeight: '800', fontSize: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 14, elevation: 2 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  logCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10 },
  logJudul: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  logJam: { fontSize: 11, color: '#475569', fontWeight: '700' },
  btnLihatFoto: { backgroundColor: '#eff6ff', padding: 9, borderRadius: 8, marginTop: 8, alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe' },
  btnLihatFotoText: { color: '#1d4ed8', fontWeight: '800', fontSize: 12 },
  emptyText: { fontSize: 12, color: '#94a3b8', fontStyle: 'italic', marginVertical: 6 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  labelFoto: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 10, marginBottom: 4 },
  imgPreview: { width: '100%', height: 170, borderRadius: 10, backgroundColor: '#e2e8f0' },
  btnTutupModal: { backgroundColor: '#1e3a8a', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 14 },
  btnTutupModalText: { color: '#fff', fontWeight: '800' },
  settingFreezeHeader: { backgroundColor: '#fff', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', elevation: 4 },
  settingTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  btnBackPro: { backgroundColor: '#1e3a8a', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
  btnBackProText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  settingHeaderTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  subTabRow: { flexDirection: 'row', gap: 6 },
  subTabBtn: { flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  subTabBtnAktif: { backgroundColor: '#1e3a8a' },
  subTabText: { fontSize: 11, fontWeight: '800', color: '#334155' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, marginTop: 10, fontSize: 13, backgroundColor: '#f8fafc' },
  btnPrimary: { backgroundColor: '#1e3a8a', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 12 },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
