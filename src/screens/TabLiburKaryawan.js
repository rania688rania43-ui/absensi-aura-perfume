import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert } from 'react-native';
import KalenderLibur from '../components/KalenderLibur';

export default function TabLiburKaryawan({
  karyawan,
  lokasiAktif,
  daftarLibur,
  waktuSekarang,
  onAjukanLibur,
  onAjukanHapusLibur
}) {
  const [tanggalLibur, setTanggalLibur] = useState('');
  const [alasanLibur, setAlasanLibur] = useState('');

  if (karyawan.role === 'BANTUAN_PUSAT') {
    return (
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Mode Staf Bantuan Pusat</Text>
        <Text style={styles.descSmall}>
          Staf bantuan non-terdaftar hanya dicatat untuk absensi buka/tutup toko dan tidak memiliki kuota pengajuan libur di sistem.
        </Text>
      </View>
    );
  }

  const bulanTahunStr = waktuSekarang.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });

  const liburSayaBulanIni = daftarLibur.filter(
    (l) => l.karyawanId === karyawan.id && l.bulanTahun === bulanTahunStr
  );
  const disetujuiCount = liburSayaBulanIni.filter((l) => l.status === 'DISETUJUI' || l.status === 'AJUKAN HAPUS').length;
  const kuota = karyawan.kuotaLibur || 3;
  const sisaKuota = Math.max(0, kuota - disetujuiCount);

  const kirimPengajuan = () => {
    if (!tanggalLibur.trim() || !alasanLibur.trim()) {
      Alert.alert('Lengkapi Data', 'Isi tanggal libur (misal: 18/12/2026) dan alasannya.');
      return;
    }
    if (sisaKuota <= 0) {
      Alert.alert('Kuota Habis', `Jatah libur Anda (${kuota} hari) bulan ini sudah habis.`);
      return;
    }
    onAjukanLibur({
      id: 'LBR-' + Date.now(),
      karyawanId: karyawan.id,
      namaKaryawan: karyawan.nama,
      namaLokasiAsal: lokasiAktif.nama,
      tanggalDiminta: tanggalLibur.trim(),
      alasan: alasanLibur.trim(),
      bulanTahun: bulanTahunStr,
      status: 'MENUNGGU'
    });
    setTanggalLibur('');
    setAlasanLibur('');
    Alert.alert('Terkirim', 'Permintaan libur berhasil dikirim dan menunggu persetujuan Admin.');
  };

  const konfirmasiAjukanHapus = (item) => {
    Alert.alert(
      'Ajukan Pembatalan Libur',
      `Kirim permintaan hapus jadwal libur tanggal ${item.tanggalDiminta} ke Admin?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ya, Ajukan Hapus', onPress: () => onAjukanHapusLibur && onAjukanHapusLibur(item.id) }
      ]
    );
  };

  return (
    <View>
      <KalenderLibur daftarLibur={daftarLibur} waktuSekarang={waktuSekarang} />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Jatah Libur Bulan {bulanTahunStr}</Text>
        <View style={styles.quotaBox}>
          <Text style={styles.quotaText}>
            Sisa Jatah Libur: <Text style={{ fontWeight: 'bold', color: '#8c6239' }}>{sisaKuota}</Text> dari {kuota} Hari
          </Text>
        </View>

        <Text style={styles.labelSmall}>TANGGAL LIBUR YANG DIAJUKAN:</Text>
        <TextInput
          style={styles.input}
          placeholder="Contoh: 18/12/2026"
          value={tanggalLibur}
          onChangeText={setTanggalLibur}
        />
        <Text style={styles.labelSmall}>ALASAN / KEPERLUAN:</Text>
        <TextInput
          style={styles.input}
          placeholder="Contoh: Libur rutin bulanan / acara keluarga"
          value={alasanLibur}
          onChangeText={setAlasanLibur}
        />
        <TouchableOpacity style={styles.btnPrimary} onPress={kirimPengajuan}>
          <Text style={styles.btnText}>AJUKAN TANGGAL LIBUR</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Status Pengajuan Libur Anda</Text>
      {liburSayaBulanIni.length === 0 ? (
        <Text style={styles.descSmall}>Belum ada pengajuan libur di bulan ini.</Text>
      ) : (
        liburSayaBulanIni.map((item) => (
          <View key={item.id} style={styles.logCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.valueBold}>Tanggal: {item.tanggalDiminta}</Text>
              <Text
                style={[
                  styles.badge,
                  item.status === 'DISETUJUI' && { backgroundColor: '#27ae60' },
                  item.status === 'DITOLAK' && { backgroundColor: '#c0392b' },
                  item.status === 'AJUKAN HAPUS' && { backgroundColor: '#8e44ad' }
                ]}
              >
                {item.status}
              </Text>
            </View>
            <Text style={styles.descSmall}>Alasan: {item.alasan}</Text>
            {(item.status === 'MENUNGGU' || item.status === 'DISETUJUI') && (
              <TouchableOpacity style={styles.btnHapusReq} onPress={() => konfirmasiAjukanHapus(item)}>
                <Text style={styles.btnHapusReqText}>🗑️ Ajukan Hapus Jadwal Ini</Text>
              </TouchableOpacity>
            )}
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  quotaBox: { backgroundColor: '#f3e5d8', padding: 12, borderRadius: 8, marginBottom: 12 },
  quotaText: { fontSize: 13, color: '#2c2520' },
  labelSmall: { fontSize: 11, color: '#8c6239', fontWeight: 'bold', marginBottom: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 12 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  badge: { backgroundColor: '#d35400', color: '#fff', fontSize: 10, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  btnHapusReq: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#e74c3c' },
  btnHapusReqText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' }
});
