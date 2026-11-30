import React from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity } from 'react-native';
import { formatTanggalTampil } from '../utils/absenHelper';

export function PanelLiburAdmin({
  daftarLibur,
  onSetujuiLibur,
  onTolakLibur,
  onSetujuiHapusLibur,
  onTolakHapusLibur,
}) {
  const list = daftarLibur || [];

  return (
    <View>
      <Text style={styles.sectionTitle}>Daftar Pengajuan Jadwal Libur ({list.length})</Text>
      {list.length === 0 ? (
        <Text style={styles.sub}>Belum ada pengajuan jadwal libur.</Text>
      ) : (
        list.map((l) => {
          const namaKry = l.karyawanNama || l.namaKaryawan || 'Karyawan';
          const asal = l.namaLokasiAsal || l.namaLokasi || l.lokasiId || '-';
          const isHapus = l.status === 'AJUKAN HAPUS';
          const isMenunggu = l.status === 'MENUNGGU';
          return (
            <View key={l.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.bold}>{namaKry} ({asal})</Text>
                <Text
                  style={[
                    styles.badge,
                    l.status === 'DISETUJUI' && { backgroundColor: '#27ae60' },
                    l.status === 'DITOLAK' && { backgroundColor: '#c0392b' },
                    isHapus && { backgroundColor: '#8e44ad' },
                  ]}
                >
                  {l.status}
                </Text>
              </View>
              <Text style={styles.sub}>
                Tanggal: {formatTanggalTampil(l.tanggalDiminta || l.tanggal)} • Alasan: {l.alasan || '-'}
              </Text>
              {isMenunggu && (
                <View style={styles.btnRow}>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#27ae60' }]} onPress={() => onSetujuiLibur(l.id)}>
                    <Text style={styles.chipWhite}>✅ Setujui</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onTolakLibur(l.id)}>
                    <Text style={styles.chipWhite}>❌ Tolak</Text>
                  </TouchableOpacity>
                </View>
              )}
              {isHapus && (
                <View style={styles.btnRow}>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#8e44ad' }]} onPress={() => onSetujuiHapusLibur(l.id)}>
                    <Text style={styles.chipWhite}>✅ Setujui Batal Libur</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.chip, { backgroundColor: '#7f8c8d' }]} onPress={() => onTolakHapusLibur(l.id)}>
                    <Text style={styles.chipWhite}>❌ Tetap Libur</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}
export function PanelKaryawanAdmin({
  daftarKaryawan,
  daftarLokasi,
  onUpdateKaryawan,
  onTambahKaryawan,
  onHapusKaryawan,
}) {
  const ubahField = (idKry, field, nilai) => {
    const updated = (daftarKaryawan || []).map((k) =>
      k.id === idKry ? { ...k, [field]: nilai } : k
    );
    onUpdateKaryawan(updated);
  };

  return (
    <View>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>Data Karyawan ({(daftarKaryawan || []).length})</Text>
        <TouchableOpacity style={styles.btnTambah} onPress={onTambahKaryawan}>
          <Text style={styles.btnTambahText}>+ Tambah</Text>
        </TouchableOpacity>
      </View>

      {(daftarKaryawan || []).map((k) => (
        <View key={k.id} style={styles.card}>
          <Text style={styles.label}>NAMA KARYAWAN:</Text>
          <TextInput
            style={styles.input}
            value={String(k.nama || '')}
            onChangeText={(v) => ubahField(k.id, 'nama', v)}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>PIN (4 ANGKA):</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={4}
                value={String(k.pin || '')}
                onChangeText={(v) => ubahField(k.id, 'pin', v)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>KUOTA LIBUR:</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={String(k.kuotaLibur ?? 3)}
                onChangeText={(v) => ubahField(k.id, 'kuotaLibur', Number(v) || 3)}
              />
            </View>
          </View>
          <Text style={styles.label}>CABANG UTAMA:</Text>
          <View style={styles.lokWrap}>
            {(daftarLokasi || []).map((l) => (
              <TouchableOpacity
                key={l.id}
                style={[styles.lokChip, String(k.lokasiId) === String(l.id) && styles.lokChipAktif]}
                onPress={() => ubahField(k.id, 'lokasiId', l.id)}
              >
                <Text style={[styles.lokChipText, String(k.lokasiId) === String(l.id) && { color: '#fff' }]}>
                  {l.nama}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.btnHapus} onPress={() => onHapusKaryawan(k.id, k.nama)}>
            <Text style={styles.btnHapusText}>🗑️ Hapus Karyawan</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  bold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  sub: { fontSize: 12, color: '#666', marginTop: 3 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 10, elevation: 2 },
  badge: { backgroundColor: '#d35400', color: '#fff', fontSize: 10, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  chipWhite: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  btnTambah: { backgroundColor: '#27ae60', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8 },
  btnTambahText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  label: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', marginTop: 6, marginBottom: 3 },
  input: { backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', borderRadius: 6, padding: 8, fontSize: 13 },
  lokWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  lokChip: { backgroundColor: '#ede4da', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6 },
  lokChipAktif: { backgroundColor: '#8c6239' },
  lokChipText: { fontSize: 11, fontWeight: 'bold', color: '#5c4033' },
  btnHapus: { marginTop: 10, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  btnHapusText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' },
});
