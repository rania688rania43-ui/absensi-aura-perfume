import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView, Image, Modal
} from 'react-native';
import { formatTanggalBaku, formatTanggalTampil, normalisasiTanggalStr } from '../utils/absenHelper';

const rapikanJam = (val, fallback = '10:00') => {
  if (!val) return fallback;
  const str = String(val).trim();
  if (str.includes('T')) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  return str.slice(0, 5);
};

export function PanelCabangAdmin({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  waktuSekarang,
  onKoreksiTepatWaktu,
  onResetAbsenLog,
  onTandaiTokoBukaNormal
}) {
  const [cabangDipilih, setCabangDipilih] = useState(null);
  const [fotoModal, setFotoModal] = useState(null);

  const tglBakuHariIni = formatTanggalBaku(waktuSekarang);
  const tglTampilHariIni = formatTanggalTampil(tglBakuHariIni);
  const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);

  const getStatusCabang = (lok) => {
    const logHariIni = (riwayatAbsen || []).filter(
      (r) => r.lokasiId === lok.id && normalisasiTanggalStr(r.tanggal) === tglBakuHariIni
    );
    const logBuka = logHariIni.find((r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR');
    const logClosing = logHariIni.find((r) => r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR');

    if (logClosing) {
      const telat = Number(logBuka?.telatMenit) || 0;
      const infoTelat = telat > 0 && !logBuka?.dikoreksiAdmin ? ` (Sempat Telat ${telat}m)` : '';
      return {
        warna: '#2980b9',
        status: `Sudah Closing${infoTelat}`,
        logBuka,
        logClosing,
      };
    }

    if (logBuka) {
      const telat = Number(logBuka.telatMenit) || 0;
      if (telat > 0 && !logBuka.dikoreksiAdmin) {
        return { warna: '#f39c12', status: `Buka Telat ${telat}m`, logBuka, logClosing: null };
      }
      return { warna: '#27ae60', status: 'Buka Normal', logBuka, logClosing: null };
    }

    const jamJadwal = rapikanJam(lok.jamBuka1, '10:00');
    if (jamSekarang > jamJadwal) {
      return { warna: '#c0392b', status: 'Belum Buka', logBuka: null, logClosing: null };
    }
    return { warna: '#95a5a6', status: 'Menunggu Jadwal', logBuka: null, logClosing: null };
  };

  if (cabangDipilih) {
    const lok = daftarLokasi.find((l) => l.id === cabangDipilih) || daftarLokasi.at(0);
    const st = getStatusCabang(lok);
    const kryToko = daftarKaryawan.filter((k) => k.lokasiId === lok.id && k.status !== 'RESIGN');
    const logCabang = riwayatAbsen.filter((r) => r.lokasiId === lok.id).slice(0, 15);
    const liburCabang = daftarLibur.filter((l) => l.lokasiId === lok.id && l.status === 'DISETUJUI');
    const jamBuka = rapikanJam(lok.jamBuka1, '10:00');
    const jamTutup = rapikanJam(lok.jamTutup1, '22:00');
    return (
      <View>
        <TouchableOpacity style={styles.btnBack} onPress={() => setCabangDipilih(null)}>
          <Text style={styles.btnBackText}>← Kembali ke Daftar Lokasi</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>{lok.nama}</Text>
            <View style={[styles.dot, { backgroundColor: st.warna }]} />
          </View>
          <Text style={styles.sub}>
            Jadwal: {jamBuka} - {jamTutup} ({lok.jumlahShift} Shift) | Radius: {lok.radiusMeter}m
          </Text>
          <Text style={styles.sub}>
            Staf Tetap: {kryToko.map((k) => k.nama).join(', ') || 'Belum diatur'}
          </Text>
          {liburCabang.length > 0 && (
            <Text style={[styles.sub, { color: '#8c6239', fontWeight: 'bold', marginTop: 4 }]}>
              📅 Jadwal Libur Disetujui: {liburCabang.map((l) => `${l.karyawanNama || l.namaKaryawan} (${l.tanggalDiminta || l.tanggal})`).join(', ')}
            </Text>
          )}
          {!st.logBuka && lok.tipe !== 'KANTOR' && (
            <TouchableOpacity
              style={[styles.btnHijau, { marginTop: 10 }]}
              onPress={() => onTandaiTokoBukaNormal(lok, tglBakuHariIni)}
            >
              <Text style={styles.btnText}>✅ Tandai Toko Buka Normal (Kendala HP)</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.sectionTitle}>Riwayat & Bukti Foto ({logCabang.length})</Text>
        {logCabang.map((r) => (
          <View key={r.id} style={styles.logCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.bold}>{r.jenis} — {r.karyawan || r.karyawanNama}</Text>
              <Text style={styles.sub}>{formatTanggalTampil(r.tanggal)} | {r.jam}</Text>
            </View>
            <Text style={styles.sub}>Status: {r.statusTelat} | {r.statusRadius}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              {(r.fotoTokoUri || r.fotoUri || r.fotoWajahUri) && (
                <TouchableOpacity style={[styles.chip, { backgroundColor: '#2980b9' }]} onPress={() => setFotoModal(r)}>
                  <Text style={styles.chipWhite}>🖼️ Lihat Foto</Text>
                </TouchableOpacity>
              )}
              {Number(r.telatMenit) > 0 && !r.dikoreksiAdmin && (
                <TouchableOpacity style={[styles.chip, { backgroundColor: '#27ae60' }]} onPress={() => onKoreksiTepatWaktu(r.id)}>
                  <Text style={styles.chipWhite}>✅ Koreksi Tepat Waktu</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onResetAbsenLog(r.id)}>
                <Text style={styles.chipWhite}>🔄 Reset Kunci Absen</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <Modal visible={!!fotoModal} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              <Text style={styles.title}>{fotoModal?.jenis} — {fotoModal?.karyawan || fotoModal?.karyawanNama}</Text>
              <Text style={styles.sub}>{formatTanggalTampil(fotoModal?.tanggal)} Jam {fotoModal?.jam}</Text>
              {(fotoModal?.fotoTokoUri || fotoModal?.fotoUri) ? (
                <Image source={{ uri: fotoModal.fotoTokoUri || fotoModal.fotoUri }} style={styles.img} />
              ) : null}
              {fotoModal?.fotoWajahUri ? (
                <Image source={{ uri: fotoModal.fotoWajahUri }} style={styles.img} />
              ) : null}
              <TouchableOpacity style={[styles.btnBack, { marginTop: 12, alignSelf: 'stretch' }]} onPress={() => setFotoModal(null)}>
                <Text style={[styles.btnBackText, { textAlign: 'center' }]}>Tutup Foto</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    );
  }
  return (
    <View>
      <Text style={styles.sectionTitle}>Pantauan Lokasi ({tglTampilHariIni})</Text>
      <View style={styles.legendRow}>
        <Text style={styles.legendText}>🟢 Buka</Text>
        <Text style={styles.legendText}>🟠 Telat</Text>
        <Text style={styles.legendText}>🔵 Closing</Text>
        <Text style={styles.legendText}>🔴 Belum</Text>
        <Text style={styles.legendText}>⚪ Jadwal</Text>
      </View>
      {daftarLokasi.map((lok) => {
        const st = getStatusCabang(lok);
        const jamJadwal = rapikanJam(lok.jamBuka1, '10:00');
        const detailSub = st.logClosing
          ? `${st.status} • Buka ${st.logBuka?.jam || '-'} | Closing ${st.logClosing.jam}`
          : st.logBuka
          ? `${st.status} • Buka ${st.logBuka.jam} (${st.logBuka.karyawan || st.logBuka.karyawanNama})`
          : `${st.status} • Jadwal ${jamJadwal}`;
        return (
          <TouchableOpacity key={lok.id} style={styles.cabangCard} onPress={() => setCabangDipilih(lok.id)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bold}>{lok.nama}</Text>
              <Text style={styles.sub}>{detailSub}</Text>
            </View>
            <View style={[styles.dot, { backgroundColor: st.warna }]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function PanelKoreksiPerTanggal({
  riwayatAbsen,
  onKoreksiTepatWaktu,
  onResetAbsenLog,
}) {
  const logTerbaru = (riwayatAbsen || []).slice(0, 30);

  return (
    <View>
      <Text style={styles.sectionTitle}>Koreksi & Reset Log Absensi (30 Terbaru)</Text>
      {logTerbaru.length === 0 ? (
        <Text style={styles.sub}>Belum ada data absensi masuk.</Text>
      ) : (
        logTerbaru.map((r) => (
          <View key={r.id} style={styles.logCard}>
            <Text style={styles.bold}>{r.namaLokasi || r.lokasiNama} — {r.jenis} ({r.karyawan || r.karyawanNama})</Text>
            <Text style={styles.sub}>{formatTanggalTampil(r.tanggal)} Jam {r.jam} | {r.statusTelat}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {Number(r.telatMenit) > 0 && !r.dikoreksiAdmin && (
                <TouchableOpacity style={[styles.chip, { backgroundColor: '#27ae60' }]} onPress={() => onKoreksiTepatWaktu(r.id)}>
                  <Text style={styles.chipWhite}>✅ Koreksi Telat</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onResetAbsenLog(r.id)}>
                <Text style={styles.chipWhite}>🔄 Reset Absen</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10, backgroundColor: '#fff', padding: 8, borderRadius: 8 },
  legendText: { fontSize: 11, fontWeight: '700', color: '#444' },
  title: { fontSize: 16, fontWeight: 'bold', color: '#2c2520' },
  bold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  sub: { fontSize: 12, color: '#666', marginTop: 2 },
  dot: { width: 16, height: 16, borderRadius: 8 },
  cabangCard: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 14, elevation: 2 },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  btnBack: { backgroundColor: '#e9dfd4', padding: 10, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 12 },
  btnBackText: { color: '#2c2520', fontWeight: 'bold', fontSize: 12 },
  btnHijau: { backgroundColor: '#27ae60', padding: 11, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  chipWhite: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 12 },
  img: { width: '100%', height: 180, borderRadius: 8, marginTop: 8, backgroundColor: '#eee' }
});
