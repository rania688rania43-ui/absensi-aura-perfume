import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Alert, Modal, ScrollView
} from 'react-native';
import { normalisasiTanggalStr, formatTanggalTampil } from './src/utils/absenHelper';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = Array.of('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

export default function JadwalLiburKaryawan({
  karyawanAktif,
  daftarLokasi,
  daftarLibur,
  waktuSekarang,
  onAjukanBanyakLibur,
  onAjukanHapusLibur,
}) {
  const [tanggalDipilihList, setTanggalDipilihList] = useState([]);
  const [modalPilihTgl, setModalPilihTgl] = useState(false);
  const [tglInfoPopup, setTglInfoPopup] = useState(null);
  const [bulanIdx, setBulanIdx] = useState(waktuSekarang.getMonth());
  const [tahun, setTahun] = useState(waktuSekarang.getFullYear());

  if (!karyawanAktif) return null;

  const asalLok = (daftarLokasi || []).find(
    (l) => String(l.id) === String(karyawanAktif.lokasiId) || String(l.nama) === String(karyawanAktif.lokasiId)
  );

  const liburSaya = (daftarLibur || []).filter(
    (l) => String(l.karyawanId) === String(karyawanAktif.id)
  );

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
  };

  const togglePilihTanggal = (tglBaku) => {
    if (tanggalDipilihList.includes(tglBaku)) {
      setTanggalDipilihList(tanggalDipilihList.filter((t) => t !== tglBaku));
    } else {
      setTanggalDipilihList([...tanggalDipilihList, tglBaku]);
    }
  };

  const kirimPengajuan = () => {
    if (tanggalDipilihList.length === 0) {
      Alert.alert('Pilih Tanggal', 'Ketuk minimal 1 tanggal pada kalender.');
      return;
    }
    const listBaru = tanggalDipilihList.map((tglBaku, idx) => {
      const d = new Date(`${tglBaku}T12:00:00`);
      const bulanTahunStr = !isNaN(d.getTime())
        ? d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
        : '';
      return {
        id: `LBR-${Date.now()}-${idx}`,
        karyawanId: karyawanAktif.id,
        karyawanNama: karyawanAktif.nama,
        namaKaryawan: karyawanAktif.nama,
        lokasiId: karyawanAktif.lokasiId || '',
        namaLokasiAsal: asalLok?.nama || karyawanAktif.lokasiId || '-',
        tanggalDiminta: tglBaku,
        alasan: '-',
        bulanTahun: bulanTahunStr,
        status: 'MENUNGGU',
      };
    });
    onAjukanBanyakLibur(listBaru);
    const jml = tanggalDipilihList.length;
    setTanggalDipilihList([]);
    setModalPilihTgl(false);
    Alert.alert('Pengajuan Terkirim ✅', `${jml} tanggal libur dikirim ke Notifikasi Admin.`);
  };

  const konfirmasiAjukanHapus = (item) => {
    const tglLabel = formatTanggalTampil(item.tanggalDiminta || item.tanggal);
    Alert.alert(
      'Ajukan Pembatalan Libur',
      `Kirim permintaan batal jadwal libur tanggal ${tglLabel} ke Admin?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ya, Ajukan Batal', onPress: () => onAjukanHapusLibur && onAjukanHapusLibur(item.id) }
      ]
    );
  };
  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const hariPertama = new Date(tahun, bulanIdx, 1).getDay();
  const kotakKosong = Array.from({ length: hariPertama }, (_, i) => i);
  const daftarTanggal = Array.from({ length: jumlahHari }, (_, i) => i + 1);
  const liburAktifSemua = (daftarLibur || []).filter((l) => l.status !== 'DITOLAK');
  const prefixBulanAktif = `${tahun}-${String(bulanIdx + 1).padStart(2, '0')}`;
  const liburBulanIniSemua = liburAktifSemua
    .filter((l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal).startsWith(prefixBulanAktif))
    .sort((a, b) =>
      normalisasiTanggalStr(a.tanggalDiminta || a.tanggal).localeCompare(
        normalisasiTanggalStr(b.tanggalDiminta || b.tanggal)
      )
    );

  const renderGridKalender = (modePilih) => (
    <View>
      <View style={styles.calHeader}>
        <TouchableOpacity style={styles.calNavBtn} onPress={() => gantiBulan(-1)}>
          <Text style={styles.calNavText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.calMonthTitle}>{NAMA_BULAN[bulanIdx]} {tahun}</Text>
        <TouchableOpacity style={styles.calNavBtn} onPress={() => gantiBulan(1)}>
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
          const tglBaku = `${tahun}-${String(bulanIdx + 1).padStart(2, '0')}-${String(tgl).padStart(2, '0')}`;
          const terpilih = modePilih && tanggalDipilihList.includes(tglBaku);
          const liburDiTglIni = liburAktifSemua.filter(
            (l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglBaku
          );
          return (
            <TouchableOpacity
              key={tgl}
              style={[styles.calCell, terpilih && styles.calCellSelected]}
              onPress={() => {
                if (modePilih) togglePilihTanggal(tglBaku);
                else setTglInfoPopup(tglBaku);
              }}
            >
              <Text style={[styles.calNum, terpilih && { color: '#fff' }]}>{tgl}</Text>
              <View style={styles.dotRow}>
                {liburDiTglIni.slice(0, 5).map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.calDot,
                      {
                        backgroundColor:
                          item.status === 'DISETUJUI'
                            ? '#2980b9'
                            : item.status === 'AJUKAN HAPUS'
                            ? '#8e44ad'
                            : '#f1c40f',
                      },
                    ]}
                  />
                ))}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.stickyCalWrap}>
        <View style={[styles.card, { marginBottom: 0 }]}>
          {renderGridKalender(false)}
          <TouchableOpacity
            style={styles.btnBukaModal}
            onPress={() => {
              setTanggalDipilihList([]);
              setModalPilihTgl(true);
            }}
          >
            <Text style={styles.btnBukaModalText}>📅 + Ajukan Tanggal Libur</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
        {liburBulanIniSemua.length === 0 ? (
          <Text style={[styles.descSmall, { textAlign: 'center', marginTop: 10, marginBottom: 14 }]}>
            Belum ada jadwal libur pada bulan ini.
          </Text>
        ) : (
          liburBulanIniSemua.map((item) => {
            const tglBakuItem = normalisasiTanggalStr(item.tanggalDiminta || item.tanggal);
            const angkaTgl = tglBakuItem.split('-').at(2) || tglBakuItem;
            const namaKry = item.karyawanNama || item.namaKaryawan || 'Karyawan';
            const adalahSaya = String(item.karyawanId) === String(karyawanAktif.id);
            return (
              <View
                key={item.id}
                style={[
                  styles.logCard,
                  { paddingVertical: 8 },
                  adalahSaya && { borderColor: '#15803d', backgroundColor: '#f0fdf4' },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.valueBold} numberOfLines={1}>
                    {angkaTgl} • {namaKry} {adalahSaya ? '(Anda)' : ''}
                  </Text>
                  <Text
                    style={[
                      styles.badge,
                      item.status === 'DISETUJUI' && { backgroundColor: '#27ae60' },
                      item.status === 'AJUKAN HAPUS' && { backgroundColor: '#8e44ad' },
                    ]}
                  >
                    {item.status}
                  </Text>
                </View>
                {adalahSaya && (item.status === 'MENUNGGU' || item.status === 'DISETUJUI') && (
                  <TouchableOpacity style={styles.btnHapusReq} onPress={() => konfirmasiAjukanHapus(item)}>
                    <Text style={styles.btnHapusReqText}>🗑️ Ajukan Batal Jadwal Ini</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={!!tglInfoPopup} transparent animationType="fade" onRequestClose={() => setTglInfoPopup(null)}>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { maxHeight: '75%' }]}>
            <View style={[styles.rowBetween, { marginBottom: 8 }]}>
              <Text style={styles.modalTitle}>📅 {tglInfoPopup ? formatTanggalTampil(tglInfoPopup) : ''}</Text>
              <TouchableOpacity onPress={() => setTglInfoPopup(null)}>
                <Text style={{ color: '#c0392b', fontWeight: 'bold', fontSize: 13 }}>Tutup ✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {(() => {
                const listHari = tglInfoPopup
                  ? liburAktifSemua.filter(
                      (l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglInfoPopup
                    )
                  : [];
                if (listHari.length === 0) {
                  return <Text style={[styles.descSmall, { textAlign: 'center', paddingVertical: 12 }]}>Tidak ada karyawan libur pada tanggal ini.</Text>;
                }
                return listHari.map((item) => {
                  const warnaBulat =
                    item.status === 'DISETUJUI'
                      ? '#2980b9'
                      : item.status === 'AJUKAN HAPUS'
                      ? '#8e44ad'
                      : '#f1c40f';
                  return (
                    <View key={`info-${item.id}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: 0.5, borderColor: '#eee' }}>
                      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: warnaBulat, marginRight: 10 }} />
                      <Text style={styles.valueBold}>{item.karyawanNama || item.namaKaryawan || 'Karyawan'}</Text>
                    </View>
                  );
                });
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={modalPilihTgl} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Ketuk Tanggal Libur yang Diajukan</Text>
            <Text style={styles.modalSub}>
              Dipilih: <Text style={{ fontWeight: 'bold', color: '#8c6239' }}>{tanggalDipilihList.length}</Text> tanggal
            </Text>

            {renderGridKalender(true)}

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.btnBatalModal}
                onPress={() => {
                  setTanggalDipilihList([]);
                  setModalPilihTgl(false);
                }}
              >
                <Text style={styles.btnModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnAjukanModal} onPress={kirimPengajuan}>
                <Text style={styles.btnModalText}>AJUKAN ({tanggalDipilihList.length})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  stickyCalWrap: { backgroundColor: '#faf8f5', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6, borderBottomWidth: 1, borderColor: '#e5dcd2' },
  scroll: { padding: 12, paddingBottom: 100 },
  card: { backgroundColor: '#fff', padding: 8, borderRadius: 10, marginBottom: 10, elevation: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginBottom: 6 },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 11, color: '#666' },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  calNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  calNavText: { color: '#8c6239', fontWeight: 'bold', fontSize: 12 },
  calMonthTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayHead: { width: '14.28%', alignItems: 'center', paddingVertical: 1 },
  calDayHeadText: { fontSize: 9, fontWeight: 'bold', color: '#8c6239' },
  calCellEmpty: { width: '14.28%', height: 24 },
  calCell: { width: '14.28%', height: 24, justifyContent: 'center', alignItems: 'center', borderRadius: 5, borderWidth: 0.5, borderColor: '#eee' },
  calCellSelected: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  calNum: { fontSize: 11, fontWeight: 'bold', color: '#2c2520' },
  dotRow: { flexDirection: 'row', gap: 1.5, marginTop: 0.5 },
  calDot: { width: 4, height: 4, borderRadius: 2 },
  legendRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 4, paddingTop: 4, borderTopWidth: 1, borderColor: '#f1ece6' },
  legendText: { fontSize: 9, color: '#555', fontWeight: '600' },
  btnBukaModal: { backgroundColor: '#8c6239', paddingVertical: 8, borderRadius: 8, alignItems: 'center', marginTop: 6 },
  btnBukaModalText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  badge: { backgroundColor: '#d35400', color: '#fff', fontSize: 10, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  btnHapusReq: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  btnHapusReqText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', padding: 14, borderRadius: 14 },
  modalTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', textAlign: 'center' },
  modalSub: { fontSize: 12, color: '#666', textAlign: 'center', marginBottom: 8, marginTop: 2 },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btnBatalModal: { flex: 1, backgroundColor: '#555', paddingVertical: 13, borderRadius: 9, alignItems: 'center' },
  btnAjukanModal: { flex: 2, backgroundColor: '#8c6239', paddingVertical: 13, borderRadius: 9, alignItems: 'center' },
  btnModalText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
});
