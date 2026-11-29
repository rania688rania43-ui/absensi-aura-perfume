import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  Modal,
} from 'react-native';
import {
  formatTanggalBaku,
  formatTanggalTampil,
  normalisasiTanggalStr,
  hitungRaporKaryawan,
} from '../utils/absenHelper';

export function TabLogDanKoreksi({
  daftarLokasi,
  riwayatAbsen,
  waktuSekarang,
  onKoreksiTelat,
  onResetLogAbsen,
  onTandaiBukaNormal,
}) {
  const [tanggalDipilih, setTanggalDipilih] = useState(formatTanggalBaku(waktuSekarang));
  const [fotoModal, setFotoModal] = useState(null);

  const geserTanggal = (selisihHari) => {
    const d = new Date(`${tanggalDipilih}T00:00:00`);
    d.setDate(d.getDate() + selisihHari);
    setTanggalDipilih(formatTanggalBaku(d));
  };

  const logTanggalIni = riwayatAbsen.filter(
    (r) => normalisasiTanggalStr(r.tanggal) === tanggalDipilih
  );

  const tokoBelumBuka = daftarLokasi.filter((lok) => {
    if (lok.tipe === 'KANTOR') return false;
    return !logTanggalIni.some(
      (r) => r.lokasiId === lok.id && (r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR')
    );
  });

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.dateBar}>
        <TouchableOpacity style={styles.dateBtn} onPress={() => geserTanggal(-1)}>
          <Text style={styles.dateBtnText}>◀ Kemarin</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTanggalDipilih(formatTanggalBaku(waktuSekarang))}>
          <Text style={styles.dateTitle}>📅 {formatTanggalTampil(tanggalDipilih)}</Text>
          <Text style={styles.dateSub}>Ketuk untuk ke Hari Ini</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dateBtn} onPress={() => geserTanggal(1)}>
          <Text style={styles.dateBtnText}>Besok ▶</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.secTitle}>📋 Log Absensi & Bukti Foto ({logTanggalIni.length})</Text>
      {logTanggalIni.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyText}>Belum ada catatan absen pada tanggal ini.</Text>
        </View>
      ) : (
        logTanggalIni.map((item) => {
          const isTelat =
            (Number(item.telatMenit) || 0) > 0 ||
            String(item.statusTelat || '').toUpperCase().includes('TERLAMBAT');
          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{item.lokasiNama}</Text>
                <Text style={styles.jamBadge}>{item.jamServer || item.jam}</Text>
              </View>
              <Text style={styles.subText}>
                {item.karyawanNama} • {item.jenis} (Shift {item.shift || 1})
              </Text>
              <Text style={[styles.statusText, { color: isTelat ? '#d97706' : '#15803d' }]}>
                Status: {item.statusTelat || 'OK'}
              </Text>

              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.aksiBtn, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}
                  onPress={() => setFotoModal(item)}
                >
                  <Text style={[styles.aksiBtnText, { color: '#1d4ed8' }]}>🖼️ Lihat Foto</Text>
                </TouchableOpacity>

                {isTelat && (
                  <TouchableOpacity
                    style={[styles.aksiBtn, { backgroundColor: '#dcfce7', borderColor: '#86efac' }]}
                    onPress={() =>
                      Alert.alert('Koreksi Telat', 'Ubah status menjadi Tepat Waktu?', [
                        { text: 'Batal', style: 'cancel' },
                        { text: 'Ya, Ubah', onPress: () => onKoreksiTelat(item.id) },
                      ])
                    }
                  >
                    <Text style={[styles.aksiBtnText, { color: '#15803d' }]}>✓ Tepat Waktu</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.aksiBtn, { backgroundColor: '#fee2e2', borderColor: '#fecaca' }]}
                  onPress={() =>
                    Alert.alert('Reset Absen', 'Hapus log & foto ini agar karyawan bisa absen ulang?', [
                      { text: 'Batal', style: 'cancel' },
                      { text: 'Reset', style: 'destructive', onPress: () => onResetLogAbsen(item.id) },
                    ])
                  }
                >
                  <Text style={[styles.aksiBtnText, { color: '#dc2626' }]}>↺ Reset</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
      {tokoBelumBuka.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <Text style={styles.secTitle}>🏪 Toko Belum Ada Absen Buka ({tokoBelumBuka.length})</Text>
          {tokoBelumBuka.map((lok) => (
            <View key={lok.id} style={[styles.card, styles.rowBetween]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{lok.nama}</Text>
                <Text style={styles.subText}>Jadwal Buka: {lok.jamBuka}</Text>
              </View>
              <TouchableOpacity
                style={styles.btnNormal}
                onPress={() =>
                  Alert.alert(
                    'Tandai Buka Normal',
                    `Tandai ${lok.nama} buka normal pada ${formatTanggalTampil(tanggalDipilih)}?`,
                    [
                      { text: 'Batal', style: 'cancel' },
                      { text: 'Tandai Normal', onPress: () => onTandaiBukaNormal(lok, tanggalDipilih) },
                    ]
                  )
                }
              >
                <Text style={styles.btnNormalText}>✓ Buka Normal</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      <Modal visible={!!fotoModal} transparent animationType="fade" onRequestClose={() => setFotoModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Bukti Foto: {fotoModal?.karyawanNama}</Text>
            <Text style={styles.subText}>{fotoModal?.lokasiNama} • {fotoModal?.jamServer || fotoModal?.jam}</Text>
            <Text style={styles.labelFoto}>1. Foto Kondisi Toko:</Text>
            {String(fotoModal?.fotoTokoUri || '').startsWith('http') ? (
              <Image source={{ uri: fotoModal.fotoTokoUri }} style={styles.imgPreview} resizeMode="cover" />
            ) : (
              <Text style={styles.emptyText}>Foto belum tersedia di Google Drive</Text>
            )}
            <Text style={styles.labelFoto}>2. Foto Selfie Karyawan:</Text>
            {String(fotoModal?.fotoWajahUri || '').startsWith('http') ? (
              <Image source={{ uri: fotoModal.fotoWajahUri }} style={styles.imgPreview} resizeMode="cover" />
            ) : (
              <Text style={styles.emptyText}>Foto belum tersedia di Google Drive</Text>
            )}
            <TouchableOpacity style={styles.btnTutup} onPress={() => setFotoModal(null)}>
              <Text style={styles.btnTutupText}>Tutup Pratinjau</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

export function TabManajemenLibur({ daftarLibur, onResponLibur }) {
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.secTitle}>📅 Pengajuan & Jadwal Libur Karyawan ({daftarLibur.length})</Text>
      {daftarLibur.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyText}>Belum ada pengajuan libur dari karyawan.</Text>
        </View>
      ) : (
        daftarLibur.map((l) => (
          <View key={l.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{l.karyawanNama}</Text>
              <Text style={styles.jamBadge}>{l.status}</Text>
            </View>
            <Text style={styles.subText}>
              {l.lokasiNama} • Tanggal: {formatTanggalTampil(l.tanggal)}
            </Text>
            <Text style={styles.subText}>Keterangan: {l.alasan || '-'}</Text>

            {l.status === 'MENUNGGU' && (
              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.aksiBtn, { backgroundColor: '#dcfce7', borderColor: '#86efac' }]}
                  onPress={() => onResponLibur(l.id, 'DISETUJUI')}
                >
                  <Text style={[styles.aksiBtnText, { color: '#15803d' }]}>✓ Setujui</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.aksiBtn, { backgroundColor: '#fee2e2', borderColor: '#fecaca' }]}
                  onPress={() => onResponLibur(l.id, 'DITOLAK')}
                >
                  <Text style={[styles.aksiBtnText, { color: '#dc2626' }]}>✕ Tolak</Text>
                </TouchableOpacity>
              </View>
            )}

            {l.status === 'AJUKAN HAPUS' && (
              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.aksiBtn, { backgroundColor: '#fee2e2', borderColor: '#fecaca' }]}
                  onPress={() => onResponLibur(l.id, 'HAPUS_PERMANEN')}
                >
                  <Text style={[styles.aksiBtnText, { color: '#dc2626' }]}>✓ Setujui Batal Libur</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.aksiBtn, { backgroundColor: '#f1f5f9', borderColor: '#cbd5e1' }]}
                  onPress={() => onResponLibur(l.id, 'DISETUJUI')}
                >
                  <Text style={[styles.aksiBtnText, { color: '#334155' }]}>Tolak Batal</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}
export function TabRaporDisiplin({ daftarKaryawan, daftarLokasi, riwayatAbsen, daftarLibur }) {
  const aktifKry = daftarKaryawan.filter((k) => k.status !== 'RESIGN');

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.secTitle}>📊 Rapor Disiplin & Kehadiran ({aktifKry.length} Karyawan)</Text>
      {aktifKry.map((k) => {
        const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
        const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur);
        const warnaSkor = r.skorDisiplin >= 90 ? '#15803d' : r.skorDisiplin >= 75 ? '#d97706' : '#dc2626';

        return (
          <View key={k.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{k.nama}</Text>
                <Text style={styles.subText}>📍 {lok ? lok.nama : '-'}</Text>
              </View>
              <View style={[styles.skorBox, { borderColor: warnaSkor }]}>
                <Text style={[styles.skorText, { color: warnaSkor }]}>{r.skorDisiplin}%</Text>
              </View>
            </View>

            <View style={styles.statRow}>
              <Text style={styles.statItem}>Hadir: <Text style={styles.bold}>{r.hariHadir} hr</Text></Text>
              <Text style={styles.statItem}>Telat: <Text style={styles.bold}>{r.kaliTelat}x ({r.totalTelatMenit}m)</Text></Text>
              <Text style={styles.statItem}>Sisa Libur: <Text style={styles.bold}>{r.sisaLibur} hr</Text></Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  dateBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 14, marginBottom: 14, elevation: 2 },
  dateBtn: { backgroundColor: '#eff6ff', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  dateBtnText: { color: '#1e3a8a', fontWeight: '800', fontSize: 12 },
  dateTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', textAlign: 'center' },
  dateSub: { fontSize: 10, color: '#64748b', textAlign: 'center', marginTop: 2 },
  secTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  jamBadge: { fontSize: 12, fontWeight: '800', color: '#1e3a8a', backgroundColor: '#dbeafe', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  subText: { fontSize: 12, color: '#64748b', marginTop: 3 },
  statusText: { fontSize: 12, fontWeight: '800', marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  aksiBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', borderWidth: 1 },
  aksiBtnText: { fontSize: 11, fontWeight: '800' },
  btnNormal: { backgroundColor: '#15803d', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  btnNormalText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  emptyText: { fontSize: 12, color: '#94a3b8', fontStyle: 'italic' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  labelFoto: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 10, marginBottom: 4 },
  imgPreview: { width: '100%', height: 170, borderRadius: 10, backgroundColor: '#e2e8f0' },
  btnTutup: { backgroundColor: '#1e3a8a', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 14 },
  btnTutupText: { color: '#fff', fontWeight: '800' },
  skorBox: { borderWidth: 2, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  skorText: { fontSize: 14, fontWeight: '900' },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  statItem: { fontSize: 11, color: '#475569' },
  bold: { fontWeight: '800', color: '#0f172a' },
});
