import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert } from 'react-native';
import { hitungRaporKaryawan } from '../utils/absenHelper';
import { exportDataKeExcel, importDataDariExcel } from '../utils/excelHelper';
import KalenderLibur from '../components/KalenderLibur';

export default function AdminRaporDanExcel({
  modeTab,
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  pinAdmin,
  waktuSekarang,
  onResponLibur,
  onResetLogAbsen,
  onKoreksiTelatLog,
  onImportMassal,
  onGantiPinAdmin
}) {
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');

  const bulanTahunStr = waktuSekarang.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const tglHariIni = waktuSekarang.toLocaleDateString('id-ID');

  // ==================== TAB 3: ALMANAK & PERSETUJUAN LIBUR ====================
  if (modeTab === 'LIBUR') {
    const antrean = daftarLibur.filter((l) => l.status === 'MENUNGGU' || l.status === 'AJUKAN HAPUS');
    const sudahDisetujui = daftarLibur.filter((l) => l.status === 'DISETUJUI');
    return (
      <View>
        <KalenderLibur
          daftarLibur={daftarLibur}
          daftarKaryawan={daftarKaryawan}
          daftarLokasi={daftarLokasi}
          waktuSekarang={waktuSekarang}
          tampilkanDaftarKaryawan={true}
        />
        <Text style={styles.sectionTitle}>Permintaan Masuk ({antrean.length})</Text>
        {antrean.length === 0 ? (
          <Text style={styles.descSmall}>Tidak ada pengajuan libur atau pembatalan baru.</Text>
        ) : (
          antrean.map((item) => (
            <View key={item.id} style={styles.logCard}>
              <Text style={styles.valueBold}>
                {item.namaKaryawan} ({item.namaLokasiAsal}) — [{item.status}]
              </Text>
              <Text style={styles.descSmall}>Tanggal: {item.tanggalDiminta} | Alasan: {item.alasan}</Text>
              {item.status === 'AJUKAN HAPUS' ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onResponLibur(item.id, 'HAPUS_PERMANEN')}>
                    <Text style={styles.chipTextWhite}>🗑️ Setujui Hapus Jadwal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#7f8c8d' }]} onPress={() => onResponLibur(item.id, 'DISETUJUI')}>
                    <Text style={styles.chipTextWhite}>✕ Tolak Hapus</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#27ae60' }]} onPress={() => onResponLibur(item.id, 'DISETUJUI')}>
                    <Text style={styles.chipTextWhite}>✓ Setujui</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onResponLibur(item.id, 'DITOLAK')}>
                    <Text style={styles.chipTextWhite}>✕ Tolak</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}

        {sudahDisetujui.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={styles.sectionTitle}>Jadwal Libur Aktif / Disetujui ({sudahDisetujui.length})</Text>
            {sudahDisetujui.map((item) => (
              <View key={item.id} style={[styles.logCard, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.valueBold}>{item.namaKaryawan} — {item.tanggalDiminta}</Text>
                  <Text style={styles.descSmall}>{item.namaLokasiAsal} | {item.alasan}</Text>
                </View>
                <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onResponLibur(item.id, 'HAPUS_PERMANEN')}>
                  <Text style={styles.chipTextWhite}>🗑️ Hapus</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  // ==================== TAB 4: RAPOR KINERJA & RESET FOTO ABSEN ====================
  if (modeTab === 'RAPOR') {
    const daftarLogTerbaru = riwayatAbsen.slice(0, 30);
    return (
      <View>
        <Text style={styles.sectionTitle}>Rapor Kinerja ({bulanTahunStr})</Text>
        {daftarKaryawan.map((k) => {
          const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, bulanTahunStr);
          return (
            <View key={k.id} style={styles.logCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.valueBold}>{k.nama}</Text>
                <Text style={{ fontWeight: 'bold', color: r.skorDisiplin >= 90 ? '#27ae60' : '#c0392b' }}>
                  Skor: {r.skorDisiplin}%
                </Text>
              </View>
              <Text style={styles.descSmall}>
                Hadir: {r.totalHadir}x | Tepat: {r.jumlahTepatWaktu}x | Telat: {r.jumlahTerlambat}x ({r.totalMenitTelat} mnt)
              </Text>
              <Text style={styles.descSmall}>
                Libur Terpakai: {r.liburTerpakai} dari {r.kuotaLibur} hari (Sisa: {r.sisaLibur} hari)
              </Text>
            </View>
          );
        })}

        <Text style={[styles.sectionTitle, { marginTop: 16 }]}>
          Log Foto & Reset Absen Karyawan ({daftarLogTerbaru.length})
        </Text>
        <Text style={[styles.descSmall, { marginBottom: 8 }]}>
          Gunakan tombol Reset di bawah jika karyawan salah ambil foto agar bisa mengulang absen.
        </Text>
        {daftarLogTerbaru.length === 0 ? (
          <Text style={styles.descSmall}>Belum ada riwayat absensi foto yang tercatat.</Text>
        ) : (
          daftarLogTerbaru.map((log) => (
            <View key={log.id} style={styles.logCard}>
              <Text style={styles.valueBold}>{log.karyawan} — {log.jenis}</Text>
              <Text style={styles.descSmall}>
                {log.namaLokasi} | Tgl {log.tanggal} Jam {log.jam}
              </Text>
              <Text style={styles.descSmall}>
                Status: {log.statusTelat} {log.dikoreksiAdmin ? '[Dikoreksi Admin]' : ''}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity style={[styles.chip, { backgroundColor: '#2980b9' }]} onPress={() => onKoreksiTelatLog(log.id)}>
                  <Text style={styles.chipTextWhite}>✏️ Hapus Telat</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onResetLogAbsen(log.id, log.karyawan)}>
                  <Text style={styles.chipTextWhite}>🔄 Reset / Hapus Foto</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>
    );
  }
  // ==================== TAB 5: EXCEL (.XLSX) & KEAMANAN PIN ADMIN ====================
  const jalankanImport = async () => {
    try {
      const hasil = await importDataDariExcel(daftarLokasi, daftarKaryawan);
      if (hasil) {
        onImportMassal(hasil.lokasiBaru, hasil.karyawanBaru);
        Alert.alert('Import Berhasil', 'Master data lokasi & karyawan berhasil diperbarui dari Excel.');
      }
    } catch (e) {
      Alert.alert('Gagal Import', 'Pastikan format sheet Excel sesuai hasil Export aplikasi.');
    }
  };

  const simpanPinBaru = () => {
    if (pinLama.trim() !== pinAdmin) return Alert.alert('PIN Salah', 'PIN Admin lama tidak sesuai.');
    if (pinBaru.trim().length < 4) return Alert.alert('PIN Pendek', 'PIN baru minimal 4 angka.');
    onGantiPinAdmin(pinBaru.trim());
    setPinLama('');
    setPinBaru('');
    Alert.alert('Tersimpan', 'PIN Setup Admin berhasil diubah.');
  };

  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📊 Export & Import Massal Excel (.xlsx)</Text>
        <Text style={[styles.descSmall, { marginBottom: 12 }]}>
          Unduh Excel untuk melihat Rapor Kinerja atau mengedit data 20 lokasi & karyawan secara massal, lalu Import kembali.
        </Text>
        <TouchableOpacity style={[styles.btnPrimary, { marginBottom: 10 }]} onPress={() => exportDataKeExcel(daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur, bulanTahunStr)}>
          <Text style={styles.btnText}>📤 EXPORT LAPORAN & MASTER (.XLSX)</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnDark} onPress={jalankanImport}>
          <Text style={styles.btnText}>📥 IMPORT MASTER DATA (.XLSX)</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🔐 Ubah PIN Setup Admin</Text>
        <TextInput style={styles.input} placeholder="PIN Admin Lama" keyboardType="numeric" secureTextEntry value={pinLama} onChangeText={setPinLama} />
        <TextInput style={styles.input} placeholder="PIN Admin Baru (min 4 angka)" keyboardType="numeric" secureTextEntry value={pinBaru} onChangeText={setPinBaru} />
        <TouchableOpacity style={styles.btnPrimary} onPress={simpanPinBaru}>
          <Text style={styles.btnText}>SIMPAN PIN ADMIN BARU</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239', elevation: 1 },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 6 },
  chipTextWhite: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 10 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnDark: { backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 }
});
