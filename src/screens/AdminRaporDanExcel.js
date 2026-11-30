import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert } from 'react-native';
import {
  hitungRaporKaryawan,
  formatTanggalTampil,
  formatJamBersih,
} from '../utils/absenHelper';
import { exportDataKeExcel, importDataDariExcel } from '../utils/excelHelper';

export function PanelRaporAdmin({
  daftarKaryawan,
  daftarLokasi,
  riwayatAbsen,
  daftarLibur,
}) {
  const bulanTahunStr = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const listKry = (daftarKaryawan || []).filter((k) => k.status !== 'RESIGN');

  return (
    <View>
      <Text style={styles.sectionTitle}>Rapor Kinerja Karyawan ({bulanTahunStr})</Text>
      {listKry.length === 0 ? (
        <Text style={styles.descSmall}>Belum ada data karyawan aktif.</Text>
      ) : (
        listKry.map((k) => {
          const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur);
          const lok = (daftarLokasi || []).find(
            (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
          );
          return (
            <View key={k.id} style={styles.logCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.valueBold}>{k.nama}</Text>
                  <Text style={styles.descSmall}>📍 {lok?.nama || k.lokasiId || '-'}</Text>
                </View>
                <Text
                  style={{
                    fontWeight: 'bold',
                    fontSize: 13,
                    color: r.skorDisiplin >= 90 ? '#27ae60' : r.skorDisiplin >= 75 ? '#d97706' : '#c0392b',
                  }}
                >
                  Skor: {r.skorDisiplin}%
                </Text>
              </View>
              <Text style={[styles.descSmall, { marginTop: 6 }]}>
                Hadir: {r.totalHadir}x • Tepat Waktu: {r.jumlahTepatWaktu}x • Telat: {r.jumlahTerlambat}x ({r.totalTelatMenit} mnt)
              </Text>
              <Text style={styles.descSmall}>
                Kuota Libur: Terpakai {r.liburTerpakai} dari {r.kuotaLibur} hari (Sisa: {r.sisaLibur} hari)
              </Text>
            </View>
          );
        })
      )}
    </View>
  );
}

export function PanelPengaturanAdmin({
  mode,
  daftarLokasi,
  onUpdateLokasi,
  onUpdateKaryawan,
  onTambahLokasi,
  onHapusLokasi,
  pinAdmin,
  onGantiPinAdmin,
  riwayatAbsen,
  daftarKaryawan,
  daftarLibur,
}) {
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');

  if (mode === 'LOKASI') {
    const ubahLokasiField = (idLok, field, nilai) => {
      const updated = (daftarLokasi || []).map((l) =>
        String(l.id) === String(idLok) ? { ...l, [field]: nilai } : l
      );
      if (onUpdateLokasi) onUpdateLokasi(updated);
    };

    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Daftar Lokasi & Cabang ({(daftarLokasi || []).length})</Text>
          {onTambahLokasi && (
            <TouchableOpacity style={styles.btnTambah} onPress={onTambahLokasi}>
              <Text style={styles.btnText}>+ Cabang</Text>
            </TouchableOpacity>
          )}
        </View>
        {(daftarLokasi || []).map((lok) => {
          const teksKoordinat =
            lok._rawKoord !== undefined
              ? lok._rawKoord
              : `${lok.latitude ?? ''}, ${lok.longitude ?? ''}`;
          const ubahKoordinatGabungan = (teks) => {
            const bagian = String(teks).split(',');
            const latVal = bagian.at(0) !== undefined ? Number(String(bagian.at(0)).trim()) : NaN;
            const lngVal = bagian.at(1) !== undefined ? Number(String(bagian.at(1)).trim()) : NaN;
            const updated = (daftarLokasi || []).map((l) => {
              if (String(l.id) !== String(lok.id)) return l;
              return {
                ...l,
                _rawKoord: teks,
                latitude: !isNaN(latVal) && String(bagian.at(0)).trim() !== '' ? latVal : l.latitude,
                longitude: !isNaN(lngVal) && String(bagian.at(1)).trim() !== '' ? lngVal : l.longitude,
              };
            });
            if (onUpdateLokasi) onUpdateLokasi(updated);
          };
          return (
          <View key={lok.id} style={styles.card}>
            <Text style={styles.label}>NAMA LOKASI / CABANG:</Text>
            <TextInput
              style={styles.input}
              value={String(lok.nama || '')}
              onChangeText={(v) => ubahLokasiField(lok.id, 'nama', v)}
            />
            <Text style={styles.label}>KOORDINAT GOOGLE MAPS (LATITUDE, LONGITUDE):</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: -6.2699, 106.7835"
              value={teksKoordinat}
              onChangeText={ubahKoordinatGabungan}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>RADIUS (METER):</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={String(lok.radiusMeter ?? 50)}
                  onChangeText={(v) => ubahLokasiField(lok.id, 'radiusMeter', Number(v) || 50)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>TOLERANSI TELAT (MENIT):</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder="0"
                  value={String(lok.toleransiTelat ?? 0)}
                  onChangeText={(v) => ubahLokasiField(lok.id, 'toleransiTelat', Number(v) || 0)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>JUMLAH SHIFT (1 / 2):</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  maxLength={1}
                  value={String(lok.jumlahShift ?? 1)}
                  onChangeText={(v) => ubahLokasiField(lok.id, 'jumlahShift', Number(v) === 2 ? 2 : 1)}
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>JAM BUKA SHIFT 1:</Text>
                <TextInput
                  style={styles.input}
                  value={formatJamBersih(lok.jamBuka1, '10:00')}
                  onChangeText={(v) => ubahLokasiField(lok.id, 'jamBuka1', v)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>JAM TUTUP SHIFT 1:</Text>
                <TextInput
                  style={styles.input}
                  value={formatJamBersih(lok.jamTutup1, '22:00')}
                  onChangeText={(v) => ubahLokasiField(lok.id, 'jamTutup1', v)}
                />
              </View>
            </View>
            {Number(lok.jumlahShift) === 2 && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>JAM BUKA SHIFT 2:</Text>
                  <TextInput
                    style={styles.input}
                    value={formatJamBersih(lok.jamBuka2, '13:00')}
                    onChangeText={(v) => ubahLokasiField(lok.id, 'jamBuka2', v)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>JAM TUTUP SHIFT 2:</Text>
                  <TextInput
                    style={styles.input}
                    value={formatJamBersih(lok.jamTutup2, '22:00')}
                    onChangeText={(v) => ubahLokasiField(lok.id, 'jamTutup2', v)}
                  />
                </View>
              </View>
            )}
            {onHapusLokasi && (
              <TouchableOpacity style={styles.btnHapus} onPress={() => onHapusLokasi(lok.id, lok.nama)}>
                <Text style={styles.btnHapusText}>🗑️ Hapus Lokasi</Text>
              </TouchableOpacity>
            )}
          </View>
          );
        })}
      </View>
    );
  }
  const bulanTahunStr = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const simpanPinBaru = () => {
    if (pinLama.trim() !== String(pinAdmin)) {
      Alert.alert('PIN Salah', 'PIN Admin lama tidak sesuai.');
      return;
    }
    if (!/^\d{4}$/.test(pinBaru.trim())) {
      Alert.alert('PIN Harus 4 Angka', 'Masukkan 4 angka PIN Admin yang baru.');
      return;
    }
    if (onGantiPinAdmin) onGantiPinAdmin(pinBaru.trim());
    setPinLama('');
    setPinBaru('');
    Alert.alert('Tersimpan ✅', 'PIN Setup Admin berhasil diubah dan dikirim ke catatan Google.');
  };

  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📊 Export Laporan Excel (.xlsx)</Text>
        <Text style={[styles.descSmall, { marginBottom: 12 }]}>
          Unduh file Excel berisi Rapor Kinerja, Riwayat Absensi, Data Lokasi, Karyawan & Jadwal Libur.
        </Text>
        <TouchableOpacity
          style={styles.btnPrimary}
          onPress={async () => {
            try {
              await exportDataKeExcel({
                daftarLokasi,
                daftarKaryawan,
                riwayatAbsen,
                daftarLibur,
                bulanFilter: bulanTahunStr,
              });
            } catch (e) {
              Alert.alert('Gagal Export', String(e?.message || e));
            }
          }}
        >
          <Text style={styles.btnText}>📤 EXPORT LAPORAN & MASTER (.XLSX)</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btnPrimary, { backgroundColor: '#2980b9', marginTop: 10 }]}
          onPress={async () => {
            try {
              const hasil = await importDataDariExcel(daftarLokasi, daftarKaryawan);
              if (!hasil) return;
              if (onUpdateLokasi) await onUpdateLokasi(hasil.lokasiBaru);
              if (onUpdateKaryawan) await onUpdateKaryawan(hasil.karyawanBaru);
              Alert.alert(
                'Import Berhasil ✅',
                `Berhasil memperbarui ${hasil.lokasiBaru.length} cabang & ${hasil.karyawanBaru.length} karyawan (otomatis dikirim ke catatan Google).`
              );
            } catch (e) {
              Alert.alert('Gagal Import Excel', String(e?.message || e));
            }
          }}
        >
          <Text style={styles.btnText}>📥 IMPORT DATA MASTER DARI EXCEL (.XLSX)</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🔐 Ubah PIN Setup Admin</Text>
        <TextInput
          style={styles.input}
          placeholder="PIN Admin Lama"
          keyboardType="numeric"
          maxLength={4}
          secureTextEntry
          value={pinLama}
          onChangeText={setPinLama}
        />
        <TextInput
          style={styles.input}
          placeholder="PIN Admin Baru (4 angka)"
          keyboardType="numeric"
          maxLength={4}
          secureTextEntry
          value={pinBaru}
          onChangeText={setPinBaru}
        />
        <TouchableOpacity style={styles.btnPrimary} onPress={simpanPinBaru}>
          <Text style={styles.btnText}>SIMPAN PIN ADMIN BARU</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239', elevation: 1 },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  label: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', marginTop: 6, marginBottom: 3 },
  input: { backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, marginBottom: 8, fontSize: 13 },
  btnTambah: { backgroundColor: '#27ae60', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  btnHapus: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  btnHapusText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' },
});
