import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = new Array('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

// Helper mencocokkan tanggal format "18/12/2026" atau "2026-12-18" dengan tgl, bln (1-12), thn
const cocokkanTanggal = (strTgl, hari, bulan1, tahun) => {
  if (!strTgl) return false;
  const bersih = String(strTgl).trim();
  const partsSlash = bersih.split('/');
  if (partsSlash.length === 3) {
    return Number(partsSlash[0]) === hari && Number(partsSlash[1]) === bulan1 && Number(partsSlash[2]) === tahun;
  }
  const partsDash = bersih.split('-');
  if (partsDash.length === 3) {
    return Number(partsDash[2]) === hari && Number(partsDash[1]) === bulan1 && Number(partsDash[0]) === tahun;
  }
  return false;
};

export default function KalenderLibur({ daftarLibur, waktuSekarang }) {
  const [bulanIdx, setBulanIdx] = useState(waktuSekarang.getMonth());
  const [tahun, setTahun] = useState(waktuSekarang.getFullYear());

  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const hariPertama = new Date(tahun, bulanIdx, 1).getDay();

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
  };

  const kotakKosong = Array.from({ length: hariPertama }, (_, i) => i);
  const daftarTanggal = Array.from({ length: jumlahHari }, (_, i) => i + 1);

  const liburBulanIni = (daftarLibur || []).filter((l) => {
    if (l.status === 'DITOLAK') return false;
    return daftarTanggal.some((tgl) => cocokkanTanggal(l.tanggalDiminta, tgl, bulanIdx + 1, tahun));
  });

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulan(-1)}>
          <Text style={styles.navText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{NAMA_BULAN[bulanIdx]} {tahun}</Text>
        <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulan(1)}>
          <Text style={styles.navText}>▶</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        {HARI_SINGKAT.map((h) => (
          <View key={h} style={styles.dayHeader}>
            <Text style={styles.dayHeaderText}>{h}</Text>
          </View>
        ))}

        {kotakKosong.map((k) => (
          <View key={`empty-${k}`} style={styles.cellEmpty} />
        ))}

        {daftarTanggal.map((tgl) => {
          const liburHariIni = liburBulanIni.filter((l) =>
            cocokkanTanggal(l.tanggalDiminta, tgl, bulanIdx + 1, tahun)
          );
          const adaDisetujui = liburHariIni.some((l) => l.status === 'DISETUJUI');
          const adaMenunggu = liburHariIni.some((l) => l.status === 'MENUNGGU');

          return (
            <View
              key={tgl}
              style={[
                styles.cell,
                adaDisetujui && styles.cellApproved,
                !adaDisetujui && adaMenunggu && styles.cellPending
              ]}
            >
              <Text style={styles.dateNum}>{tgl}</Text>
              {liburHariIni.map((item) => (
                <Text key={item.id} style={styles.nameTag} numberOfLines={1}>
                  {item.namaKaryawan.split(' ')[0]}
                </Text>
              ))}
            </View>
          );
        })}
      </View>

      <View style={styles.legendBox}>
        <Text style={styles.legendTitle}>Keterangan Warna & Daftar Libur:</Text>
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 6 }}>
          <Text style={styles.legendItem}>🟩 Libur Disetujui</Text>
          <Text style={styles.legendItem}>🟨 Menunggu Persetujuan</Text>
        </View>
        {liburBulanIni.length === 0 ? (
          <Text style={styles.descSmall}>Belum ada jadwal libur pada bulan ini.</Text>
        ) : (
          liburBulanIni.map((item) => (
            <Text key={item.id} style={styles.descSmall}>
              • Tgl {item.tanggalDiminta}: <Text style={{ fontWeight: 'bold' }}>{item.namaKaryawan}</Text> ({item.namaLokasiAsal}) — [{item.status}]
            </Text>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 16, elevation: 2 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  navBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  navText: { color: '#8c6239', fontWeight: 'bold', fontSize: 13 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayHeader: { width: '14.28%', alignItems: 'center', paddingVertical: 4 },
  dayHeaderText: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  cellEmpty: { width: '14.28%', minHeight: 46 },
  cell: { width: '14.28%', minHeight: 46, borderWidth: 0.5, borderColor: '#e5dcd2', padding: 2, alignItems: 'center', backgroundColor: '#fff' },
  cellApproved: { backgroundColor: '#d4efdf', borderColor: '#27ae60' },
  cellPending: { backgroundColor: '#fcf3cf', borderColor: '#f39c12' },
  dateNum: { fontSize: 11, fontWeight: 'bold', color: '#2c2520' },
  nameTag: { fontSize: 8.5, color: '#145a32', fontWeight: 'bold', marginTop: 1 },
  legendBox: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#eee' },
  legendTitle: { fontSize: 12, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  legendItem: { fontSize: 11, color: '#444' },
  descSmall: { fontSize: 11, color: '#555', marginTop: 2 }
});
