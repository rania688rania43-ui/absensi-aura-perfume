import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, Modal, TextInput, StyleSheet, Alert
} from 'react-native';
import KalenderLibur from './src/components/KalenderLibur';
import { hitungRaporKaryawan } from './src/utils/absenHelper';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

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

export default function JadwalLiburKaryawan({
  karyawanAktif = null,
  daftarKaryawan = [],
  daftarLokasi = [],
  riwayatAbsen = [],
  daftarLibur = [],
  waktuSekarang,
  onAjukanBanyakLibur,
  onAjukanHapusLibur,
}) {
  const karyawanAktifList = daftarKaryawan.filter((k) => k.status !== 'RESIGN');
  const [karyawanDipilihId, setKaryawanDipilihId] = useState(karyawanAktif?.id || karyawanAktifList.at(0)?.id || '');
  const [modalPilihNama, setModalPilihNama] = useState(false);
  const [modalPilihTanggal, setModalPilihTanggal] = useState(false);
  const [bulanKalender, setBulanKalender] = useState(waktuSekarang.getMonth());
  const [tahunKalender, setTahunKalender] = useState(waktuSekarang.getFullYear());
  const [tanggalTerpilih, setTanggalTerpilih] = useState([]);
  const [jenisPengajuan, setJenisPengajuan] = useState('Libur Rutin');
  const [keteranganTambahan, setKeteranganTambahan] = useState('');

  const karyawanTerpilih = karyawanAktif || karyawanAktifList.find((k) => k.id === karyawanDipilihId) || karyawanAktifList.at(0);
  const bulanTahunStr = `${NAMA_BULAN[bulanKalender]} ${tahunKalender}`;
  const rapor = karyawanTerpilih
    ? hitungRaporKaryawan(karyawanTerpilih, riwayatAbsen, daftarLibur, bulanTahunStr)
    : { kuotaLibur: 3, liburTerpakai: 0, sisaLibur: 3 };

  const totalSetelahAjukan = rapor.liburTerpakai + tanggalTerpilih.length;
  const kelebihanHari = Math.max(0, totalSetelahAjukan - rapor.kuotaLibur);
  const melebihiKuota = tanggalTerpilih.length > 0 && kelebihanHari > 0;

  const toggleTanggal = (tglLabel) => {
    setTanggalTerpilih((prev) =>
      prev.includes(tglLabel) ? prev.filter((x) => x !== tglLabel) : [...prev, tglLabel]
    );
  };

  const kirimPengajuan = () => {
    if (!karyawanTerpilih) {
      Alert.alert('Pilih Nama', 'Silakan pilih nama Anda terlebih dahulu.');
      return;
    }
    if (tanggalTerpilih.length === 0) {
      Alert.alert('Tanggal Kosong', 'Ketuk kolom tanggal lalu tandai minimal 1 kotak tanggal pada kalender.');
      return;
    }
    const lokAsal = daftarLokasi.find((l) => l.id === karyawanTerpilih.lokasiId);
    const labelMelebihi = melebihiKuota ? ' [⚠️ Melebihi Kuota Libur]' : '';
    const alasanFinal = `[${jenisPengajuan}]${labelMelebihi}${keteranganTambahan.trim() ? ' - ' + keteranganTambahan.trim() : ''}`;

    const daftarBaru = tanggalTerpilih.map((tglStr, idx) => {
      const [dd, mm, yyyy] = tglStr.split('/');
      return {
        id: `LBR-${Date.now()}-${idx}`,
        karyawanId: karyawanTerpilih.id,
        karyawanNama: karyawanTerpilih.nama,
        namaKaryawan: karyawanTerpilih.nama,
        lokasiNama: lokAsal?.nama || '-',
        namaLokasiAsal: lokAsal?.nama || '-',
        tanggal: `${yyyy}-${mm}-${dd}`,
        tanggalDiminta: tglStr,
        jenisLibur: jenisPengajuan,
        melebihiKuota,
        alasan: alasanFinal,
        status: 'MENUNGGU',
      };
    });

    if (onAjukanBanyakLibur) {
      onAjukanBanyakLibur(daftarBaru);
    }
    setTanggalTerpilih([]);
    setKeteranganTambahan('');
    Alert.alert(
      'Pengajuan Terkirim ✅',
      `${daftarBaru.length} tanggal (${jenisPengajuan}) untuk ${karyawanTerpilih.nama} telah dikirim ke Admin untuk disetujui.`
    );
  };
  const gantiBulanPopup = (arah) => {
    let b = bulanKalender + arah;
    let t = tahunKalender;
    if (b < 0) { b = 11; t -= 1; }
    if (b > 11) { b = 0; t += 1; }
    setBulanKalender(b);
    setTahunKalender(t);
  };

  const jumlahHariPopup = new Date(tahunKalender, bulanKalender + 1, 0).getDate();
  const hariPertamaPopup = new Date(tahunKalender, bulanKalender, 1).getDay();
  const kotakKosongPopup = Array.from({ length: hariPertamaPopup }, (_, i) => i);
  const daftarTglPopup = Array.from({ length: jumlahHariPopup }, (_, i) => i + 1);

  const warnaTitik = (status) => {
    if (status === 'DISETUJUI') return '#2980b9';
    if (status === 'AJUKAN HAPUS') return '#8e44ad';
    return '#f1c40f';
  };

  const daftarLiburTampil = (daftarLibur || []).filter((l) => l.status !== 'DITOLAK');

  return (
    <View style={styles.container}>
      {/* BAGIAN ATAS DIAM (TIDAK IKUT BERGULIR) */}
      <View style={styles.frozenTop}>
        <KalenderLibur
          daftarLibur={daftarLibur}
          daftarKaryawan={daftarKaryawan}
          daftarLokasi={daftarLokasi}
          waktuSekarang={waktuSekarang}
          tampilkanDaftarKaryawan={false}
        />

        <View style={styles.formCard}>
          <View style={styles.rowBetween}>
            <TouchableOpacity
              style={styles.selectBox}
              disabled={!!karyawanAktif}
              onPress={() => !karyawanAktif && setModalPilihNama(true)}
            >
              <Text style={styles.labelMini}>{karyawanAktif ? 'Karyawan Aktif:' : 'Nama Karyawan:'}</Text>
              <Text style={styles.selectValue} numberOfLines={1}>
                👤 {karyawanTerpilih ? karyawanTerpilih.nama : 'Pilih Nama...'} {karyawanAktif ? '🔒' : '▼'}
              </Text>
            </TouchableOpacity>

            <View style={styles.kuotaPill}>
              <Text style={styles.kuotaText}>
                Kuota Libur: {rapor.kuotaLibur} | Terpakai: {rapor.liburTerpakai} | Sisa: {rapor.sisaLibur}
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.datePickerBox} onPress={() => setModalPilihTanggal(true)}>
            <Text style={styles.datePickerText}>
              {tanggalTerpilih.length > 0
                ? `📅 ${tanggalTerpilih.length} Tanggal Dipilih: ${tanggalTerpilih.join(', ')}`
                : '📅 Ketuk di sini untuk menandai kotak tanggal libur / cuti / sakit...'}
            </Text>
          </TouchableOpacity>

          <View style={styles.jenisRow}>
            {['Libur Rutin', 'Cuti', 'Sakit'].map((j) => (
              <TouchableOpacity
                key={j}
                style={[styles.jenisBtn, jenisPengajuan === j && styles.jenisBtnAktif]}
                onPress={() => setJenisPengajuan(j)}
              >
                <Text style={[styles.jenisText, jenisPengajuan === j && { color: '#fff' }]}>{j}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {tanggalTerpilih.length > 0 && (
            <View style={[styles.bannerKuota, melebihiKuota ? styles.bannerWarn : styles.bannerOk]}>
              <Text style={[styles.bannerKuotaText, { color: melebihiKuota ? '#b91c1c' : '#15803d' }]}>
                {melebihiKuota
                  ? `⚠️ Melebihi Kuota Libur (+${kelebihanHari} hari — menunggu persetujuan Admin)`
                  : `✅ Sesuai Kuota Libur (Sisa setelah ini: ${Math.max(0, rapor.kuotaLibur - totalSetelahAjukan)} hari)`}
              </Text>
            </View>
          )}

          <View style={styles.submitRow}>
            <TextInput
              style={styles.inputKet}
              placeholder="Keterangan tambahan (opsional)..."
              value={keteranganTambahan}
              onChangeText={setKeteranganTambahan}
            />
            <TouchableOpacity style={styles.btnKirim} onPress={kirimPengajuan}>
              <Text style={styles.btnKirimText}>Kirim</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.listHeader}>
          Daftar Karyawan yang Libur ({daftarLiburTampil.length})
        </Text>
      </View>
      {/* BAGIAN BAWAH (SATU-SATUNYA YANG BISA DIGULIR) */}
      <ScrollView style={styles.scrollList} contentContainerStyle={{ paddingBottom: 32 }}>
        {daftarLiburTampil.length === 0 ? (
          <Text style={styles.emptyText}>Belum ada daftar karyawan yang libur.</Text>
        ) : (
          daftarLiburTampil.map((item) => {
            const warnaBadge =
              item.status === 'DISETUJUI'
                ? '#2980b9'
                : item.status === 'AJUKAN HAPUS'
                ? '#8e44ad'
                : '#d97706';
            return (
              <View key={item.id} style={styles.liburItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.liburNama}>
                    {item.namaKaryawan || item.karyawanNama} ({item.namaLokasiAsal || item.lokasiNama || '-'})
                  </Text>
                  <Text style={styles.liburTgl}>
                    📅 {item.tanggalDiminta || item.tanggal} • {item.alasan || 'Libur Rutin'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.statusBadge, { backgroundColor: warnaBadge }]}>
                    <Text style={styles.statusBadgeText}>{item.status}</Text>
                  </View>
                  {item.status === 'DISETUJUI' && onAjukanHapusLibur && (
                    <TouchableOpacity onPress={() => onAjukanHapusLibur(item.id)}>
                      <Text style={styles.batalText}>Ajukan Batal</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* JENDELA PILIH NAMA KARYAWAN */}
      <Modal visible={modalPilihNama} transparent animationType="fade" onRequestClose={() => setModalPilihNama(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>👤 Pilih Nama Karyawan</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {karyawanAktifList.map((k) => {
                const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
                return (
                  <TouchableOpacity
                    key={k.id}
                    style={[styles.namaOption, k.id === karyawanTerpilih?.id && styles.namaOptionAktif]}
                    onPress={() => {
                      setKaryawanDipilihId(k.id);
                      setModalPilihNama(false);
                    }}
                  >
                    <Text style={styles.namaOptionText}>{k.nama}</Text>
                    <Text style={styles.namaOptionSub}>{lok?.nama || '-'} • Kuota: {k.kuotaLibur || 3} hr</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={styles.btnClose} onPress={() => setModalPilihNama(false)}>
              <Text style={styles.btnCloseText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* JENDELA KALENDER PILIH BANYAK TANGGAL (DENGAN TITIK STATUS LIBUR) */}
      <Modal visible={modalPilihTanggal} transparent animationType="fade" onRequestClose={() => setModalPilihTanggal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>📅 Tandai Kotak Tanggal (Bisa Banyak Hari)</Text>
            <View style={styles.headerRow}>
              <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulanPopup(-1)}>
                <Text style={styles.navText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.calTitle}>{NAMA_BULAN[bulanKalender]} {tahunKalender}</Text>
              <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulanPopup(1)}>
                <Text style={styles.navText}>▶</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.grid}>
              {HARI_SINGKAT.map((h) => (
                <View key={h} style={styles.dayHeader}>
                  <Text style={styles.dayHeaderText}>{h}</Text>
                </View>
              ))}
              {kotakKosongPopup.map((k) => (
                <View key={`emp-${k}`} style={styles.cellEmpty} />
              ))}
              {daftarTglPopup.map((tgl) => {
                const tglLabel = `${String(tgl).padStart(2, '0')}/${String(bulanKalender + 1).padStart(2, '0')}/${tahunKalender}`;
                const dipilih = tanggalTerpilih.includes(tglLabel);
                const liburHariIni = daftarLiburTampil.filter((l) =>
                  cocokkanTanggal(l.tanggalDiminta, tgl, bulanKalender + 1, tahunKalender)
                );
                return (
                  <TouchableOpacity
                    key={tgl}
                    style={[styles.cell, dipilih && styles.cellDipilih]}
                    onPress={() => toggleTanggal(tglLabel)}
                  >
                    <Text style={[styles.dateNum, dipilih && { color: '#fff' }]}>{tgl}</Text>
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

            <View style={styles.legendMiniRow}>
              <View style={styles.legendItemRow}><View style={[styles.dotCircle, { backgroundColor: '#2980b9' }]} /><Text style={styles.legendMiniText}>Disetujui</Text></View>
              <View style={styles.legendItemRow}><View style={[styles.dotCircle, { backgroundColor: '#f1c40f' }]} /><Text style={styles.legendMiniText}>Menunggu</Text></View>
              <View style={styles.legendItemRow}><View style={[styles.dotCircle, { backgroundColor: '#8e44ad' }]} /><Text style={styles.legendMiniText}>Ajukan Hapus</Text></View>
            </View>

            <TouchableOpacity style={styles.btnSelesaiTgl} onPress={() => setModalPilihTanggal(false)}>
              <Text style={styles.btnSelesaiTglText}>
                ✓ Selesai Pilih Tanggal ({tanggalTerpilih.length} Hari)
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  frozenTop: { paddingHorizontal: 12, paddingTop: 10, backgroundColor: '#faf8f5', borderBottomWidth: 1, borderColor: '#e5dcd2' },
  formCard: { backgroundColor: '#fff', borderRadius: 12, padding: 10, marginBottom: 8, elevation: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  selectBox: { flex: 1, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  labelMini: { fontSize: 10, color: '#64748b', fontWeight: '700' },
  selectValue: { fontSize: 12, fontWeight: '800', color: '#2c2520' },
  kuotaPill: { backgroundColor: '#f3e5d8', paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8 },
  kuotaText: { fontSize: 10, fontWeight: '800', color: '#5c3d1e' },
  datePickerBox: { backgroundColor: '#faf6f0', borderWidth: 1.5, borderColor: '#8c6239', borderRadius: 8, padding: 10, marginBottom: 8 },
  datePickerText: { fontSize: 12, fontWeight: '700', color: '#2c2520' },
  jenisRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  jenisBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, backgroundColor: '#f1f5f9', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  jenisBtnAktif: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  jenisText: { fontSize: 11, fontWeight: '800', color: '#334155' },
  bannerKuota: { padding: 7, borderRadius: 8, marginBottom: 8 },
  bannerWarn: { backgroundColor: '#fee2e2' },
  bannerOk: { backgroundColor: '#dcfce7' },
  bannerKuotaText: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  submitRow: { flexDirection: 'row', gap: 8 },
  inputKet: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12, backgroundColor: '#fff' },
  btnKirim: { backgroundColor: '#15803d', paddingHorizontal: 18, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  btnKirimText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  listHeader: { fontSize: 13, fontWeight: '800', color: '#2c2520', marginBottom: 6 },
  scrollList: { flex: 1, paddingHorizontal: 12, paddingTop: 8 },
  emptyText: { textAlign: 'center', color: '#64748b', fontSize: 12, marginTop: 16 },
  liburItem: { backgroundColor: '#fff', padding: 11, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', borderLeftWidth: 3, borderColor: '#8c6239', elevation: 1 },
  liburNama: { fontSize: 13, fontWeight: '800', color: '#2c2520' },
  liburTgl: { fontSize: 11, color: '#555', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  batalText: { color: '#dc2626', fontSize: 11, fontWeight: '700' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16 },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#2c2520', marginBottom: 10, textAlign: 'center' },
  namaOption: { padding: 11, borderBottomWidth: 1, borderColor: '#f1f5f9', borderRadius: 8 },
  namaOptionAktif: { backgroundColor: '#f3e5d8' },
  namaOptionText: { fontSize: 13, fontWeight: '800', color: '#2c2520' },
  namaOptionSub: { fontSize: 11, color: '#64748b' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  navBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  navText: { color: '#8c6239', fontWeight: 'bold', fontSize: 13 },
  calTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayHeader: { width: '14.28%', alignItems: 'center', paddingVertical: 4 },
  dayHeaderText: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  cellEmpty: { width: '14.28%', minHeight: 42 },
  cell: { width: '14.28%', minHeight: 42, borderWidth: 0.5, borderColor: '#e5dcd2', padding: 3, alignItems: 'center', backgroundColor: '#fff' },
  cellDipilih: { backgroundColor: '#15803d', borderColor: '#15803d' },
  dateNum: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  dotsWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2, marginTop: 2 },
  dotCircle: { width: 6, height: 6, borderRadius: 3 },
  legendMiniRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 10 },
  legendItemRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendMiniText: { fontSize: 11, color: '#555' },
  btnSelesaiTgl: { marginTop: 12, backgroundColor: '#8c6239', padding: 12, borderRadius: 10, alignItems: 'center' },
  btnSelesaiTglText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  btnClose: { marginTop: 12, backgroundColor: '#334155', padding: 11, borderRadius: 8, alignItems: 'center' },
  btnCloseText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
