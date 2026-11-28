import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, Modal } from 'react-native';
import KalenderLibur from '../components/KalenderLibur';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = new Array('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

export default function TabLiburKaryawan({
  karyawan,
  lokasiAktif,
  daftarLibur,
  waktuSekarang,
  onAjukanBanyakLibur,
  onAjukanHapusLibur
}) {
  const [tanggalDipilihList, setTanggalDipilihList] = useState(new Array());
  const [alasanLibur, setAlasanLibur] = useState('');
  const [modalPilihTgl, setModalPilihTgl] = useState(false);

  const [bulanIdx, setBulanIdx] = useState(waktuSekarang.getMonth());
  const [tahun, setTahun] = useState(waktuSekarang.getFullYear());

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
  const terpakaiCount = liburSayaBulanIni.filter(
    (l) => l.status === 'DISETUJUI' || l.status === 'MENUNGGU' || l.status === 'AJUKAN HAPUS'
  ).length;
  const kuota = karyawan.kuotaLibur || 3;
  const sisaKuota = Math.max(0, kuota - terpakaiCount);

  const gantiBulanModal = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
  };

  const togglePilihTanggal = (tglStr) => {
    if (tanggalDipilihList.includes(tglStr)) {
      setTanggalDipilihList(tanggalDipilihList.filter((t) => t !== tglStr));
    } else {
      if (tanggalDipilihList.length >= sisaKuota) {
        return Alert.alert('Batas Kuota', `Sisa jatah libur Anda bulan ini hanya ${sisaKuota} hari.`);
      }
      setTanggalDipilihList([...tanggalDipilihList, tglStr]);
    }
  };

  const kirimPengajuan = () => {
    if (tanggalDipilihList.length === 0) {
      Alert.alert('Pilih Tanggal', 'Ketuk kolom masukan tanggal untuk memilih minimal 1 tanggal libur.');
      return;
    }
    if (tanggalDipilihList.length > sisaKuota) {
      Alert.alert('Kuota Tidak Cukup', `Sisa jatah libur Anda hanya ${sisaKuota} hari.`);
      return;
    }
    const listBaru = tanggalDipilihList.map((tglItem, idx) => ({
      id: `LBR-${Date.now()}-${idx}`,
      karyawanId: karyawan.id,
      namaKaryawan: karyawan.nama,
      namaLokasiAsal: lokasiAktif.nama,
      tanggalDiminta: tglItem,
      alasan: 'Libur bulanan',
      bulanTahun: bulanTahunStr,
      status: 'MENUNGGU'
    }));
    onAjukanBanyakLibur(listBaru);
    const jmlDiajukan = tanggalDipilihList.length;
    setTanggalDipilihList(new Array());
    setAlasanLibur('');
    Alert.alert('Terkirim', `${jmlDiajukan} tanggal libur berhasil diajukan dan menunggu persetujuan Admin.`);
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

  const cocokkanTgl = (strTgl, hari, bulan1, thn) => {
    if (!strTgl) return false;
    const bersih = String(strTgl).trim();
    const pSlash = bersih.split('/');
    if (pSlash.length === 3) {
      return Number(pSlash.at(0)) === hari && Number(pSlash.at(1)) === bulan1 && Number(pSlash.at(2)) === thn;
    }
    const pDash = bersih.split('-');
    if (pDash.length === 3) {
      return Number(pDash.at(2)) === hari && Number(pDash.at(1)) === bulan1 && Number(pDash.at(0)) === thn;
    }
    return false;
  };

  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const hariPertama = new Date(tahun, bulanIdx, 1).getDay();
  const kotakKosong = Array.from({ length: hariPertama }, (_, i) => i);
  const daftarTanggal = Array.from({ length: jumlahHari }, (_, i) => i + 1);
  const liburTerdaftarAktif = (daftarLibur || []).filter((l) => l.status !== 'DITOLAK');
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
        <TouchableOpacity style={styles.datePickerBtn} onPress={() => setModalPilihTgl(true)}>
          <Text style={{ color: tanggalDipilihList.length > 0 ? '#2c2520' : '#888', fontSize: 13, fontWeight: tanggalDipilihList.length > 0 ? 'bold' : 'normal' }}>
            {tanggalDipilihList.length > 0
              ? `📅 ${tanggalDipilihList.join(', ')} (${tanggalDipilihList.length} hari)`
              : '📅 Masukan tanggal'}
          </Text>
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

      {/* Pop-up Kalender Multi-Pilih Tanggal Libur */}
      <Modal visible={modalPilihTgl} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Pilih Tanggal Libur (Maks {sisaKuota} Hari)</Text>
            <Text style={[styles.descSmall, { marginBottom: 10 }]}>
              Terpilih: <Text style={{ fontWeight: 'bold', color: '#8c6239' }}>{tanggalDipilihList.length}</Text> hari | Sisa kuota belum dipilih: <Text style={{ fontWeight: 'bold' }}>{Math.max(0, sisaKuota - tanggalDipilihList.length)}</Text> hari
            </Text>

            <View style={styles.calHeader}>
              <TouchableOpacity style={styles.calNavBtn} onPress={() => gantiBulanModal(-1)}>
                <Text style={styles.calNavText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.valueBold}>{NAMA_BULAN[bulanIdx]} {tahun}</Text>
              <TouchableOpacity style={styles.calNavBtn} onPress={() => gantiBulanModal(1)}>
                <Text style={styles.calNavText}>▶</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.calGrid}>
              {HARI_SINGKAT.map((h) => (
                <View key={h} style={styles.calDayHead}>
                  <Text style={styles.calDayHeadText}>{h}</Text>
                </View>
              ))}
              {kotakKosong.map((k) => (
                <View key={`k-${k}`} style={styles.calCellEmpty} />
              ))}
              {daftarTanggal.map((tgl) => {
                const tglFormat = `${String(tgl).padStart(2, '0')}/${String(bulanIdx + 1).padStart(2, '0')}/${tahun}`;
                const terpilih = tanggalDipilihList.includes(tglFormat);
                const liburDiTglIni = liburTerdaftarAktif.filter((l) =>
                  cocokkanTgl(l.tanggalDiminta, tgl, bulanIdx + 1, tahun)
                );
                return (
                  <TouchableOpacity
                    key={tgl}
                    style={[styles.calCell, terpilih && styles.calCellSelected]}
                    onPress={() => togglePilihTanggal(tglFormat)}
                  >
                    <Text style={[styles.calNum, terpilih && { color: '#fff' }]}>{tgl}</Text>
                    <View style={{ flexDirection: 'row', gap: 2, marginTop: 2 }}>
                      {liburDiTglIni.map((item) => (
                        <View
                          key={item.id}
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: item.status === 'DISETUJUI' ? '#2980b9' : '#f1c40f'
                          }}
                        />
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 10 }}>
              <Text style={styles.descSmall}>🔵 Sudah Disetujui</Text>
              <Text style={styles.descSmall}>🟡 Menunggu Persetujuan</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.btnBatalModal, { flex: 1 }]}
                onPress={() => {
                  setTanggalDipilihList(new Array());
                  setModalPilihTgl(false);
                }}
              >
                <Text style={styles.btnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnKirimBesar, { flex: 2, marginTop: 0 }]}
                onPress={() => {
                  if (tanggalDipilihList.length === 0) {
                    return Alert.alert('Pilih Tanggal', 'Ketuk minimal 1 angka tanggal di atas.');
                  }
                  setModalPilihTgl(false);
                  kirimPengajuan();
                }}
              >
                <Text style={styles.btnKirimBesarText}>
                  AJUKAN ({tanggalDipilihList.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  quotaBox: { backgroundColor: '#f3e5d8', padding: 12, borderRadius: 8, marginBottom: 12 },
  quotaText: { fontSize: 13, color: '#2c2520' },
  labelSmall: { fontSize: 11, color: '#8c6239', fontWeight: 'bold', marginBottom: 4 },
  datePickerBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#8c6239', borderRadius: 8, padding: 13, marginBottom: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 12 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  btnBatalModal: { backgroundColor: '#444', paddingVertical: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnKirimBesar: { backgroundColor: '#8c6239', paddingVertical: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4, elevation: 3 },
  btnKirimBesarText: { color: '#fff', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  badge: { backgroundColor: '#d35400', color: '#fff', fontSize: 10, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  btnHapusReq: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#e74c3c' },
  btnHapusReqText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 14 },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  calNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  calNavText: { color: '#8c6239', fontWeight: 'bold' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayHead: { width: '14.28%', alignItems: 'center', paddingVertical: 4 },
  calDayHeadText: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  calCellEmpty: { width: '14.28%', height: 38 },
  calCell: { width: '14.28%', height: 38, justifyContent: 'center', alignItems: 'center', borderRadius: 8, borderWidth: 0.5, borderColor: '#eee' },
  calCellSelected: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  calNum: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' }
});
