import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, ScrollView } from 'react-native';

export default function NotifikasiModal({
  visible,
  modeAdmin = false,
  karyawanId = '',
  daftarLokasi = new Array(),
  riwayatAbsen = new Array(),
  daftarLibur = new Array(),
  waktuSekarang,
  onTutup
}) {
  const tglHariIni = waktuSekarang.toLocaleDateString('id-ID');
  const daftarNotif = new Array();

  if (modeAdmin) {
    // 1. Notifikasi Pengajuan Libur / Ajukan Hapus yang Menunggu
    daftarLibur
      .filter((l) => l.status === 'MENUNGGU' || l.status === 'AJUKAN HAPUS')
      .forEach((l) => {
        daftarNotif.push({
          id: `notif-lbr-${l.id}`,
          warna: l.status === 'AJUKAN HAPUS' ? '#8e44ad' : '#f39c12',
          judul: l.status === 'AJUKAN HAPUS' ? '🗑️ Permintaan Hapus Libur' : '📅 Pengajuan Libur Baru',
          pesan: `${l.namaKaryawan} (${l.namaLokasiAsal}) mengajukan ${l.status === 'AJUKAN HAPUS' ? 'pembatalan' : 'libur'} tgl ${l.tanggalDiminta}.`
        });
      });

    // 2. Notifikasi Absen Hari Ini (Telat, Di Luar Jam Kerja, Pulang Awal, Lembur)
    riwayatAbsen
      .filter((r) => r.tanggal === tglHariIni)
      .forEach((r) => {
        const st = String(r.statusTelat || '');
        if (st.includes('TERLAMBAT') || st.includes('DI LUAR JAM') || st.includes('PULANG AWAL') || st.includes('LEMBUR')) {
          daftarNotif.push({
            id: `notif-log-${r.id}`,
            warna: st.includes('TERLAMBAT') || st.includes('PULANG AWAL') ? '#c0392b' : '#2980b9',
            judul: `⏰ ${r.namaLokasi} — ${st}`,
            pesan: `${r.karyawan} mencatat ${r.jenis} pada jam ${r.jam}.`
          });
        }
      });

    // 3. Notifikasi Toko yang Belum Buka Hari Ini (Jika sudah lewat jam buka)
    const jamMenitSekarang = waktuSekarang.getHours() * 60 + waktuSekarang.getMinutes();
    daftarLokasi
      .filter((l) => l.tipe === 'TOKO')
      .forEach((toko) => {
        const parts = String(toko.jamBuka1 || '10:00').split(':');
        const mBuka = Number(parts.at(0) || 10) * 60 + Number(parts.at(1) || 0);
        const sudahBuka = riwayatAbsen.some(
          (r) => r.lokasiId === toko.id && r.tanggal === tglHariIni && r.jenis === 'BUKA TOKO'
        );
        if (!sudahBuka && jamMenitSekarang > mBuka) {
          daftarNotif.push({
            id: `notif-belum-${toko.id}`,
            warna: '#e74c3c',
            judul: `🚨 ${toko.nama} Belum Buka`,
            pesan: `Jadwal buka pukul ${toko.jamBuka1}, hingga saat ini belum ada laporan foto buka toko.`
          });
        }
      });
  } else {
    // Notifikasi Khusus Karyawan
    daftarLibur
      .filter((l) => l.karyawanId === karyawanId && (l.status === 'DISETUJUI' || l.status === 'DITOLAK'))
      .slice(0, 10)
      .forEach((l) => {
        daftarNotif.push({
          id: `notif-kry-${l.id}`,
          warna: l.status === 'DISETUJUI' ? '#27ae60' : '#c0392b',
          judul: l.status === 'DISETUJUI' ? '✅ Pengajuan Libur Disetujui' : '❌ Pengajuan Libur Ditolak',
          pesan: `Jadwal libur Anda tanggal ${l.tanggalDiminta} telah ${l.status.toLowerCase()} oleh Admin.`
        });
      });

    riwayatAbsen
      .filter((r) => r.karyawanId === karyawanId && r.dikoreksiAdmin)
      .slice(0, 5)
      .forEach((r) => {
        daftarNotif.push({
          id: `notif-kor-${r.id}`,
          warna: '#2980b9',
          judul: '✏️ Absensi Dikoreksi Admin',
          pesan: `Absen ${r.jenis} tanggal ${r.tanggal} diubah menjadi TEPAT WAKTU oleh Admin.`
        });
      });
  }

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalBg}>
        <View style={styles.modalCard}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>🔔 Pusat Notifikasi ({daftarNotif.length})</Text>
            <TouchableOpacity style={styles.btnCloseTop} onPress={onTutup}>
              <Text style={styles.btnCloseText}>✕ Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 420 }}>
            {daftarNotif.length === 0 ? (
              <Text style={styles.emptyText}>Tidak ada pemberitahuan baru saat ini. Semua operasional berjalan normal.</Text>
            ) : (
              daftarNotif.map((n) => (
                <View key={n.id} style={[styles.notifCard, { borderLeftColor: n.warna }]}>
                  <Text style={styles.notifTitle}>{n.judul}</Text>
                  <Text style={styles.notifDesc}>{n.pesan}</Text>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', padding: 18, borderRadius: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderColor: '#eee' },
  title: { fontSize: 16, fontWeight: 'bold', color: '#2c2520' },
  btnCloseTop: { backgroundColor: '#8c6239', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnCloseText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  emptyText: { fontSize: 13, color: '#666', textAlign: 'center', paddingVertical: 24 },
  notifCard: { backgroundColor: '#faf8f5', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 4 },
  notifTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginBottom: 3 },
  notifDesc: { fontSize: 12, color: '#555' }
});
