import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, Modal } from 'react-native';

const NAMA_BULAN_KOREKSI = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT_KOREKSI = new Array('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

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
  const [tokoDipilih, setTokoDipilih] = useState(null);
  const tglHariIni = waktuSekarang.toLocaleDateString('id-ID');
  const jamMenitKini = waktuSekarang.getHours() * 60 + waktuSekarang.getMinutes();

  const getStatusToko = (lok) => {
    const logBuka = riwayatAbsen.find(
      (r) => r.lokasiId === lok.id && r.tanggal === tglHariIni && (r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR')
    );
    const logClosing = riwayatAbsen.find(
      (r) => r.lokasiId === lok.id && r.tanggal === tglHariIni && (r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR')
    );
    if (!logBuka) {
      const parts = String(lok.jamBuka1 || '10:00').split(':');
      const mBuka = Number(parts.at(0) || 10) * 60 + Number(parts.at(1) || 0);
      return {
        kode: jamMenitKini > mBuka ? 'BELUM_BUKA_LEWAT' : 'BELUM_BUKA',
        label: jamMenitKini > mBuka ? 'Belum Buka (Lewat Jam)' : 'Belum Buka',
        warnaDot: jamMenitKini > mBuka ? '#e74c3c' : '#95a5a6',
        logBuka: null,
        logClosing: null
      };
    }
    const isTelat = (logBuka.telatMenit || 0) > 0;
    return {
      kode: isTelat ? 'TELAT' : 'NORMAL',
      label: logClosing ? `Sudah Closing (${logClosing.jam})` : `Buka ${logBuka.jam} | Belum Closing`,
      warnaDot: isTelat ? '#f1c40f' : '#27ae60',
      logBuka,
      logClosing
    };
  };

  if (tokoDipilih) {
    const lok = daftarLokasi.find((l) => l.id === tokoDipilih.id) || tokoDipilih;
    const st = getStatusToko(lok);
    const karyawanToko = daftarKaryawan.filter((k) => k.lokasiId === lok.id && k.status !== 'RESIGN');
    const liburToko = daftarLibur.filter(
      (l) => l.status !== 'DITOLAK' && karyawanToko.some((k) => k.id === l.karyawanId)
    );

    return (
      <View>
        <TouchableOpacity style={styles.btnBack} onPress={() => setTokoDipilih(null)}>
          <Text style={styles.btnBackText}>← Kembali ke Daftar 20 Cabang</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <Text style={styles.storeBigTitle}>{lok.nama}</Text>
          <Text style={styles.descSmall}>Jadwal: {lok.jamBuka1} - {lok.jamTutup1} | Radius: {lok.radiusMeter}m</Text>

          <View style={styles.statusBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.dot, { backgroundColor: st.warnaDot }]} />
              <Text style={styles.valueBold}>{st.label}</Text>
            </View>
            <Text style={styles.descSmall}>
              Masuk: {st.logBuka ? `${st.logBuka.karyawan} (${st.logBuka.jam} - ${st.logBuka.statusTelat})` : 'Belum ada absen masuk'}
            </Text>
            <Text style={styles.descSmall}>
              Closing: {st.logClosing ? `${st.logClosing.karyawan} (${st.logClosing.jam} - ${st.logClosing.statusTelat})` : 'Belum closing'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {!st.logBuka && (
              <TouchableOpacity
                style={styles.btnSuccess}
                onPress={() => {
                  onTandaiTokoBukaNormal(lok, tglHariIni);
                  Alert.alert('Berhasil', `${lok.nama} ditandai buka normal hari ini.`);
                }}
              >
                <Text style={styles.btnText}>✓ Tandai Toko Buka Normal</Text>
              </TouchableOpacity>
            )}
            {st.logBuka && (st.logBuka.telatMenit || 0) > 0 && (
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => {
                  onKoreksiTepatWaktu(st.logBuka.id);
                  Alert.alert('Terkoreksi', 'Status masuk diubah menjadi TEPAT WAKTU.');
                }}
              >
                <Text style={styles.btnText}>✏️ Ubah Jadi Tepat Waktu</Text>
              </TouchableOpacity>
            )}
            {st.logBuka && (
              <TouchableOpacity
                style={styles.btnDanger}
                onPress={() =>
                  Alert.alert('Reset Absen Masuk', 'Hapus catatan absen masuk toko ini hari ini?', [
                    { text: 'Batal', style: 'cancel' },
                    { text: 'Ya, Reset', style: 'destructive', onPress: () => onResetAbsenLog(st.logBuka.id) }
                  ])
                }
              >
                <Text style={styles.btnText}>🗑️ Batalkan / Reset Absen</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Jadwal Libur Karyawan {lok.nama}</Text>
          {liburToko.length === 0 ? (
            <Text style={styles.descSmall}>Belum ada jadwal atau pengajuan libur untuk cabang ini.</Text>
          ) : (
            liburToko.map((l) => (
              <View key={l.id} style={styles.miniRow}>
                <View style={[styles.dot, { backgroundColor: l.status === 'DISETUJUI' ? '#2980b9' : '#f1c40f' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.valueBold}>{l.namaKaryawan} — Tgl {l.tanggalDiminta}</Text>
                  <Text style={styles.descSmall}>Status: {l.status} | Alasan: {l.alasan}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.legendBar}>
        <Text style={styles.descSmall}>🟢 Normal</Text>
        <Text style={styles.descSmall}>🟡 Telat / Belum Closing</Text>
        <Text style={styles.descSmall}>🔴 Belum Buka</Text>
      </View>

      <View style={styles.gridWrap}>
        {daftarLokasi.map((lok) => {
          const st = getStatusToko(lok);
          return (
            <TouchableOpacity key={lok.id} style={styles.storeTile} onPress={() => setTokoDipilih(lok)}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.tileCode}>{lok.tipe}</Text>
                <View style={[styles.dot, { backgroundColor: st.warnaDot }]} />
              </View>
              <Text style={styles.tileName} numberOfLines={2}>{lok.nama}</Text>
              <Text style={styles.tileStatus} numberOfLines={1}>{st.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
export function PanelKoreksiPerTanggal({
  daftarLokasi,
  riwayatAbsen,
  waktuSekarang,
  onKoreksiTepatWaktu,
  onResetAbsenLog,
  onTandaiTokoBukaNormal
}) {
  const tglHariIniStr = waktuSekarang.toLocaleDateString('id-ID');
  const [tanggalCari, setTanggalCari] = useState(tglHariIniStr);
  const [modalCal, setModalCal] = useState(false);
  const [bulanIdx, setBulanIdx] = useState(waktuSekarang.getMonth());
  const [tahun, setTahun] = useState(waktuSekarang.getFullYear());

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
  };

  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const hariPertama = new Date(tahun, bulanIdx, 1).getDay();
  const kotakKosong = Array.from({ length: hariPertama }, (_, i) => i);
  const daftarTanggal = Array.from({ length: jumlahHari }, (_, i) => i + 1);

  const logTanggalIni = riwayatAbsen.filter((r) => String(r.tanggal).trim() === tanggalCari.trim());
  const tokoBelumAbsen = daftarLokasi.filter(
    (l) => l.tipe === 'TOKO' && !logTanggalIni.some((r) => r.lokasiId === l.id && r.jenis === 'BUKA TOKO')
  );

  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🔄 Koreksi & Reset Absen per Tanggal</Text>
        <Text style={[styles.descSmall, { marginBottom: 10 }]}>
          Pilih tanggal melalui kalender atau ketuk tombol Hari Ini untuk mengecek & memperbaiki absensi cabang.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={[styles.dateSelectBtn, { flex: 2 }]} onPress={() => setModalCal(true)}>
            <Text style={styles.dateSelectText}>📅 {tanggalCari}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btnToday, { flex: 1 }]}
            onPress={() => {
              setTanggalCari(tglHariIniStr);
              setBulanIdx(waktuSekarang.getMonth());
              setTahun(waktuSekarang.getFullYear());
            }}
          >
            <Text style={styles.btnText}>Hari Ini</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={modalCal} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Pilih Tanggal Koreksi</Text>
            <View style={styles.calHeader}>
              <TouchableOpacity style={styles.calNavBtn} onPress={() => gantiBulan(-1)}>
                <Text style={styles.calNavText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.valueBold}>{NAMA_BULAN_KOREKSI[bulanIdx]} {tahun}</Text>
              <TouchableOpacity style={styles.calNavBtn} onPress={() => gantiBulan(1)}>
                <Text style={styles.calNavText}>▶</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.calGrid}>
              {HARI_SINGKAT_KOREKSI.map((h) => (
                <View key={h} style={styles.calDayHead}>
                  <Text style={styles.calDayHeadText}>{h}</Text>
                </View>
              ))}
              {kotakKosong.map((k) => (
                <View key={`k-${k}`} style={styles.calCellEmpty} />
              ))}
              {daftarTanggal.map((tgl) => {
                const tglObj = new Date(tahun, bulanIdx, tgl);
                const tglFormatted = tglObj.toLocaleDateString('id-ID');
                const aktif = tanggalCari === tglFormatted;
                return (
                  <TouchableOpacity
                    key={tgl}
                    style={[styles.calCell, aktif && styles.calCellActive]}
                    onPress={() => {
                      setTanggalCari(tglFormatted);
                      setModalCal(false);
                    }}
                  >
                    <Text style={[styles.calNum, aktif && { color: '#fff' }]}>{tgl}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={[styles.btnDanger, { marginTop: 12, alignItems: 'center' }]} onPress={() => setModalCal(false)}>
              <Text style={styles.btnText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Text style={styles.sectionTitle}>Log Absensi Tercatat Tgl {tanggalCari} ({logTanggalIni.length})</Text>
      {logTanggalIni.length === 0 ? (
        <Text style={[styles.descSmall, { marginBottom: 14 }]}>Tidak ada catatan absensi pada tanggal tersebut.</Text>
      ) : (
        logTanggalIni.map((log) => (
          <View key={log.id} style={styles.logCard}>
            <Text style={styles.valueBold}>{log.namaLokasi} — {log.karyawan}</Text>
            <Text style={styles.descSmall}>
              {log.jenis} | Jam {log.jam} | {log.statusTelat} {log.dikoreksiAdmin ? '[Dikoreksi Admin]' : ''}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => {
                  onKoreksiTepatWaktu(log.id);
                  Alert.alert('Terkoreksi', 'Status diubah menjadi TEPAT WAKTU.');
                }}
              >
                <Text style={styles.btnText}>✓ Ubah Tepat Waktu</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnDanger}
                onPress={() =>
                  Alert.alert('Reset / Hapus Foto', `Hapus log ${log.karyawan} agar bisa foto ulang?`, [
                    { text: 'Batal', style: 'cancel' },
                    { text: 'Ya, Reset', style: 'destructive', onPress: () => onResetAbsenLog(log.id) }
                  ])
                }
              >
                <Text style={styles.btnText}>🗑️ Reset Foto</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
        Toko Belum Ada Absen Buka Tgl {tanggalCari} ({tokoBelumAbsen.length})
      </Text>
      {tokoBelumAbsen.map((toko) => (
        <View key={toko.id} style={[styles.logCard, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.valueBold}>{toko.nama}</Text>
            <Text style={styles.descSmall}>Jadwal Buka: {toko.jamBuka1}</Text>
          </View>
          <TouchableOpacity
            style={styles.btnSuccess}
            onPress={() => {
              onTandaiTokoBukaNormal(toko, tanggalCari.trim());
              Alert.alert('Tersimpan', `${toko.nama} ditandai buka normal pada ${tanggalCari}.`);
            }}
          >
            <Text style={styles.btnText}>✓ Buka Normal</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 14, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  storeBigTitle: { fontSize: 20, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  valueBold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  legendBar: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginBottom: 12 },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  storeTile: { width: '48%', backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: '#e5dcd2', elevation: 2 },
  tileCode: { fontSize: 10, fontWeight: 'bold', color: '#8c6239' },
  tileName: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginVertical: 4 },
  tileStatus: { fontSize: 11, color: '#555' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  btnBack: { backgroundColor: '#f3e5d8', padding: 10, borderRadius: 8, marginBottom: 12, alignSelf: 'flex-start' },
  btnBackText: { color: '#8c6239', fontWeight: 'bold', fontSize: 12 },
  statusBox: { backgroundColor: '#faf8f5', padding: 12, borderRadius: 8, marginTop: 10, borderLeftWidth: 3, borderColor: '#8c6239' },
  miniRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 0.5, borderColor: '#eee' },
  logCard: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  dateSelectBtn: { backgroundColor: '#faf8f5', borderWidth: 1.5, borderColor: '#8c6239', borderRadius: 8, padding: 12, justifyContent: 'center' },
  dateSelectText: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  btnToday: { backgroundColor: '#8c6239', borderRadius: 8, justifyContent: 'center', alignItems: 'center', padding: 12 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 14 },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  calNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  calNavText: { color: '#8c6239', fontWeight: 'bold' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayHead: { width: '14.28%', alignItems: 'center', paddingVertical: 4 },
  calDayHeadText: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  calCellEmpty: { width: '14.28%', height: 38 },
  calCell: { width: '14.28%', height: 38, justifyContent: 'center', alignItems: 'center', borderRadius: 8, borderWidth: 0.5, borderColor: '#eee' },
  calCellActive: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  calNum: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  btnPrimary: { backgroundColor: '#2980b9', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6 },
  btnSuccess: { backgroundColor: '#27ae60', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6 },
  btnDanger: { backgroundColor: '#c0392b', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 11 }
});
