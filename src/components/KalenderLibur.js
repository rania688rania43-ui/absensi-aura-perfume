import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, Alert } from 'react-native';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = new Array('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

const cocokkanTanggal = (strTgl, hari, bulan1, tahun) => {
  if (!strTgl) return false;
  const bersih = String(strTgl).trim();
  const partsSlash = bersih.split('/');
  if (partsSlash.length === 3) {
    return Number(partsSlash.at(0)) === hari && Number(partsSlash.at(1)) === bulan1 && Number(partsSlash.at(2)) === tahun;
  }
  const partsDash = bersih.split('-');
  if (partsDash.length === 3) {
    return Number(partsDash.at(2)) === hari && Number(partsDash.at(1)) === bulan1 && Number(partsDash.at(0)) === tahun;
  }
  return false;
};

export default function KalenderLibur({
  daftarLibur,
  daftarKaryawan = new Array(),
  daftarLokasi = new Array(),
  waktuSekarang,
  tampilkanDaftarKaryawan = false,
  onHapusLibur = null
}) {
  const [bulanIdx, setBulanIdx] = useState(waktuSekarang.getMonth());
  const [tahun, setTahun] = useState(waktuSekarang.getFullYear());
  const [detailTanggal, setDetailTanggal] = useState(null);
  const [detailKaryawan, setDetailKaryawan] = useState(null);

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

  const warnaTitik = (status) => {
    if (status === 'DISETUJUI') return '#2980b9';
    if (status === 'AJUKAN HAPUS') return '#8e44ad';
    return '#f1c40f';
  };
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
          const tglLabel = `${String(tgl).padStart(2, '0')}/${String(bulanIdx + 1).padStart(2, '0')}/${tahun}`;

          return (
            <TouchableOpacity
              key={tgl}
              style={[styles.cell, liburHariIni.length > 0 && styles.cellHasData]}
              onPress={() => setDetailTanggal({ tglLabel, list: liburHariIni })}
            >
              <Text style={styles.dateNum}>{tgl}</Text>
              <View style={styles.dotsWrap}>
                {liburHariIni.map((item) => (
                  <View
                    key={item.id}
                    style={[styles.dotCircle, { backgroundColor: warnaTitik(item.status) }]}
                  />
                ))}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.legendBox}>
        <Text style={styles.legendTitle}>Keterangan Titik (Ketuk angka tanggal untuk detail):</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <View style={styles.legendRow}>
            <View style={[styles.dotCircle, { backgroundColor: '#2980b9' }]} />
            <Text style={styles.legendItem}>Disetujui</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.dotCircle, { backgroundColor: '#f1c40f' }]} />
            <Text style={styles.legendItem}>Menunggu Persetujuan</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.dotCircle, { backgroundColor: '#8e44ad' }]} />
            <Text style={styles.legendItem}>Ajukan Hapus</Text>
          </View>
        </View>
      </View>

      {tampilkanDaftarKaryawan && daftarKaryawan.length > 0 && (
        <View style={styles.empListBox}>
          <Text style={styles.legendTitle}>Rincian Libur per Karyawan (Ketuk nama):</Text>
          <View style={styles.empChipsWrap}>
            {daftarKaryawan.filter((k) => k.status !== 'RESIGN').map((k) => {
              const jmlBulanIni = liburBulanIni.filter((l) => l.karyawanId === k.id).length;
              return (
                <TouchableOpacity
                  key={k.id}
                  style={styles.empChip}
                  onPress={() => setDetailKaryawan({
                    karyawan: k,
                    lokNama: daftarLokasi.find((l) => l.id === k.lokasiId)?.nama || '-',
                    list: liburBulanIni.filter((l) => l.karyawanId === k.id)
                  })}
                >
                  <Text style={styles.empChipText}>
                    {k.nama} {jmlBulanIni > 0 ? `(${jmlBulanIni})` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Pop-up Detail Ketika Kotak Tanggal Diketuk */}
      <Modal visible={!!detailTanggal} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>📅 Jadwal Libur Tgl {detailTanggal?.tglLabel}</Text>
            {detailTanggal?.list.length === 0 ? (
              <Text style={styles.descSmall}>Tidak ada karyawan libur pada tanggal ini (Semua masuk normal).</Text>
            ) : (
              detailTanggal?.list.map((item) => (
                <View key={item.id} style={styles.detailRow}>
                  <View style={[styles.dotLarge, { backgroundColor: warnaTitik(item.status) }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.valueBold}>{item.namaKaryawan} ({item.namaLokasiAsal})</Text>
                    <Text style={styles.descSmall}>
                      Status: <Text style={{ fontWeight: 'bold' }}>{item.status}</Text>
                    </Text>
                    {item.status !== 'DISETUJUI' && (
                      <Text style={styles.warnText}>⚠️ Belum disetujui permanen</Text>
                    )}
                  </View>
                  {onHapusLibur && (
                    <TouchableOpacity
                      style={styles.btnHapusPopup}
                      onPress={() =>
                        Alert.alert(
                          'Konfirmasi Hapus Jadwal',
                          `Yakin ingin menghapus jadwal libur ${item.namaKaryawan} pada tanggal ${item.tanggalDiminta}?`,
                          [
                            { text: 'Batal', style: 'cancel' },
                            {
                              text: 'Ya, Hapus',
                              style: 'destructive',
                              onPress: () => {
                                onHapusLibur(item.id);
                                setDetailTanggal(null);
                              }
                            }
                          ]
                        )
                      }
                    >
                      <Text style={styles.btnHapusPopupText}>🗑️ Hapus</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
            <TouchableOpacity style={styles.btnClose} onPress={() => setDetailTanggal(null)}>
              <Text style={styles.btnCloseText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Pop-up Detail Ketika Nama Karyawan di Bawah Kalender Diketuk */}
      <Modal visible={!!detailKaryawan} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>👤 {detailKaryawan?.karyawan.nama}</Text>
            <Text style={[styles.descSmall, { marginBottom: 10 }]}>Penempatan: {detailKaryawan?.lokNama}</Text>
            {detailKaryawan?.list.length === 0 ? (
              <Text style={styles.descSmall}>Belum ada jadwal/pengajuan libur di bulan {NAMA_BULAN[bulanIdx]}.</Text>
            ) : (
              detailKaryawan?.list.map((item) => (
                <View key={item.id} style={styles.detailRow}>
                  <View style={[styles.dotLarge, { backgroundColor: warnaTitik(item.status) }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.valueBold}>Tanggal {item.tanggalDiminta}</Text>
                    <Text style={styles.descSmall}>Status: {item.status} ({item.alasan})</Text>
                  </View>
                </View>
              ))
            )}
            <TouchableOpacity style={styles.btnClose} onPress={() => setDetailKaryawan(null)}>
              <Text style={styles.btnCloseText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 16, elevation: 2 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  navBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  navText: { color: '#8c6239', fontWeight: 'bold', fontSize: 13 },
  title: { fontSize: 16, fontWeight: 'bold', color: '#2c2520' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayHeader: { width: '14.28%', alignItems: 'center', paddingVertical: 4 },
  dayHeaderText: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  cellEmpty: { width: '14.28%', minHeight: 44 },
  cell: { width: '14.28%', minHeight: 44, borderWidth: 0.5, borderColor: '#e5dcd2', padding: 3, alignItems: 'center', backgroundColor: '#fff' },
  cellHasData: { backgroundColor: '#f9f6f2' },
  dateNum: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  dotsWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2, marginTop: 3 },
  dotCircle: { width: 7, height: 7, borderRadius: 4 },
  dotLarge: { width: 12, height: 12, borderRadius: 6, marginRight: 10, marginTop: 3 },
  legendBox: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#eee' },
  legendTitle: { fontSize: 12, fontWeight: 'bold', color: '#2c2520', marginBottom: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendItem: { fontSize: 11, color: '#444' },
  empListBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#eee' },
  empChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  empChip: { backgroundColor: '#f3e5d8', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  empChipText: { fontSize: 11, fontWeight: 'bold', color: '#5c3d1e' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', padding: 18, borderRadius: 14 },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 0.5, borderColor: '#eee' },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555' },
  warnText: { fontSize: 11, color: '#d35400', fontWeight: 'bold', marginTop: 2 },
  btnHapusPopup: { backgroundColor: '#c0392b', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, marginLeft: 8, alignSelf: 'center' },
  btnHapusPopupText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  btnClose: { marginTop: 14, backgroundColor: '#8c6239', padding: 12, borderRadius: 8, alignItems: 'center' },
  btnCloseText: { color: '#fff', fontWeight: 'bold', fontSize: 13 }
});
