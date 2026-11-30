import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert } from 'react-native';
import { normalisasiTanggalStr, formatTanggalTampil, formatTanggalBaku } from '../utils/absenHelper';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = Array.of('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

export function PanelLiburAdmin({
  daftarLibur,
  daftarKaryawan,
  daftarLokasi,
  waktuSekarang,
  onSetujuiLibur,
  onTolakLibur,
  onSetujuiHapusLibur,
  onTolakHapusLibur,
  onTambahLiburAdmin,
}) {
  const skr = waktuSekarang || new Date();
  const [bulanIdx, setBulanIdx] = useState(skr.getMonth());
  const [tahun, setTahun] = useState(skr.getFullYear());
  const [tglDipilih, setTglDipilih] = useState(formatTanggalBaku(skr));
  const [modeTambahKry, setModeTambahKry] = useState(false);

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

  const listAktif = (daftarLibur || []).filter((l) => l.status !== 'DITOLAK');
  const liburTanggalIni = listAktif.filter(
    (l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglDipilih
  );

  const konfirmasiHapusLangsung = (item, namaKry) => {
    Alert.alert(
      'Batalkan / Hapus Jadwal Libur?',
      `Hapus jadwal libur ${namaKry} pada tanggal ${formatTanggalTampil(tglDipilih)}?`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ya, Hapus Libur', style: 'destructive', onPress: () => onSetujuiHapusLibur(item.id) }
      ]
    );
  };

  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Kalender Jadwal Libur (Ketuk Tanggal untuk Edit)</Text>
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
            const dipilih = tglDipilih === tglBaku;
            const itemTgl = listAktif.filter(
              (l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglBaku
            );
            return (
              <TouchableOpacity
                key={tgl}
                style={[styles.calCell, dipilih && styles.calCellSelected]}
                onPress={() => { setTglDipilih(tglBaku); setModeTambahKry(false); }}
              >
                <Text style={[styles.calNum, dipilih && { color: '#fff' }]}>{tgl}</Text>
                <View style={styles.dotRow}>
                  {itemTgl.slice(0, 4).map((it) => (
                    <View
                      key={it.id}
                      style={[
                        styles.calDot,
                        {
                          backgroundColor:
                            it.status === 'DISETUJUI'
                              ? '#2980b9'
                              : it.status === 'AJUKAN HAPUS'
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
        <View style={styles.legendRow}>
          <Text style={styles.legendText}>🔵 Disetujui</Text>
          <Text style={styles.legendText}>🟡 Menunggu</Text>
          <Text style={styles.legendText}>🟣 Ajukan Batal</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>📅 Tanggal: {formatTanggalTampil(tglDipilih)}</Text>
          {onTambahLiburAdmin && (
            <TouchableOpacity
              style={styles.btnTambah}
              onPress={() => setModeTambahKry(!modeTambahKry)}
            >
              <Text style={styles.btnTambahText}>
                {modeTambahKry ? 'Tutup' : '+ Tambah Libur'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {modeTambahKry && (
          <View style={styles.boxTambah}>
            <Text style={styles.label}>KETUK NAMA KARYAWAN UNTUK MENAMBAHKAN LIBUR:</Text>
            <View style={styles.lokWrap}>
              {(daftarKaryawan || [])
                .filter((k) => k.status !== 'RESIGN')
                .map((k) => {
                  const lok = (daftarLokasi || []).find((l) => String(l.id) === String(k.lokasiId));
                  return (
                    <TouchableOpacity
                      key={k.id}
                      style={styles.lokChip}
                      onPress={() => {
                        onTambahLiburAdmin(k, lok, tglDipilih);
                        setModeTambahKry(false);
                      }}
                    >
                      <Text style={styles.lokChipText}>+ {k.nama}</Text>
                    </TouchableOpacity>
                  );
                })}
            </View>
          </View>
        )}

        {liburTanggalIni.length === 0 ? (
          <Text style={styles.sub}>Tidak ada karyawan libur pada tanggal ini.</Text>
        ) : (
          liburTanggalIni.map((item) => {
            const namaKry = item.karyawanNama || item.namaKaryawan || 'Karyawan';
            const asal = item.namaLokasiAsal || item.namaLokasi || item.lokasiId || '-';
            const isHapus = item.status === 'AJUKAN HAPUS';
            const isMenunggu = item.status === 'MENUNGGU';
            return (
              <View key={item.id} style={styles.itemBox}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{namaKry} ({asal})</Text>
                  <Text
                    style={[
                      styles.badge,
                      item.status === 'DISETUJUI' && { backgroundColor: '#27ae60' },
                      isHapus && { backgroundColor: '#8e44ad' },
                    ]}
                  >
                    {item.status}
                  </Text>
                </View>
                <View style={styles.btnRow}>
                  {isMenunggu && (
                    <>
                      <TouchableOpacity style={[styles.chip, { backgroundColor: '#27ae60' }]} onPress={() => onSetujuiLibur(item.id)}>
                        <Text style={styles.chipWhite}>✅ Setujui</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.chip, { backgroundColor: '#c0392b' }]} onPress={() => onTolakLibur(item.id)}>
                        <Text style={styles.chipWhite}>❌ Tolak</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {isHapus && (
                    <>
                      <TouchableOpacity style={[styles.chip, { backgroundColor: '#8e44ad' }]} onPress={() => onSetujuiHapusLibur(item.id)}>
                        <Text style={styles.chipWhite}>✅ Setujui Batal</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.chip, { backgroundColor: '#7f8c8d' }]} onPress={() => onTolakHapusLibur(item.id)}>
                        <Text style={styles.chipWhite}>❌ Tetap Libur</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  <TouchableOpacity
                    style={[styles.chip, { backgroundColor: '#c0392b' }]}
                    onPress={() => konfirmasiHapusLangsung(item, namaKry)}
                  >
                    <Text style={styles.chipWhite}>🗑️ Batalkan / Hapus Libur</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>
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
  const [kryPilihCabang, setKryPilihCabang] = useState(null);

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

      {(daftarKaryawan || []).map((k) => {
        const lokCocok = (daftarLokasi || []).find(
          (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
        );
        return (
          <View key={k.id} style={styles.card}>
            <Text style={styles.label}>NAMA KARYAWAN:</Text>
            <TextInput
              style={styles.input}
              value={String(k.nama || '')}
              onChangeText={(v) => ubahField(k.id, 'nama', v)}
            />
            <Text style={styles.label}>PIN (4 ANGKA):</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              maxLength={4}
              value={String(k.pin || '')}
              onChangeText={(v) => ubahField(k.id, 'pin', v)}
            />
            <Text style={styles.label}>CABANG UTAMA:</Text>
            <TouchableOpacity
              style={styles.selectBox}
              onPress={() => setKryPilihCabang(k)}
            >
              <Text style={styles.selectBoxText}>
                📍 {lokCocok ? lokCocok.nama : (k.lokasiId || 'Pilih Cabang Utama')}
              </Text>
              <Text style={styles.selectBoxArrow}>▼</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnHapus} onPress={() => onHapusKaryawan(k.id, k.nama)}>
              <Text style={styles.btnHapusText}>🗑️ Hapus Karyawan</Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {kryPilihCabang && (
        <View style={styles.overlayPopup}>
          <View style={styles.popupCard}>
            <Text style={styles.sectionTitle}>Pilih Cabang Utama untuk {kryPilihCabang.nama}</Text>
            <View style={{ marginTop: 8, maxHeight: 340 }}>
              {(daftarLokasi || []).map((l) => {
                const aktif =
                  String(kryPilihCabang.lokasiId) === String(l.id) ||
                  String(kryPilihCabang.lokasiId) === String(l.nama);
                return (
                  <TouchableOpacity
                    key={l.id}
                    style={[styles.popupItem, aktif && styles.popupItemAktif]}
                    onPress={() => {
                      ubahField(kryPilihCabang.id, 'lokasiId', l.id);
                      setKryPilihCabang(null);
                    }}
                  >
                    <Text style={[styles.popupItemText, aktif && { color: '#fff' }]}>
                      {aktif ? '✓ ' : ''}{l.nama}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              style={[styles.btnHapus, { alignSelf: 'stretch', alignItems: 'center', marginTop: 12 }]}
              onPress={() => setKryPilihCabang(null)}
            >
              <Text style={styles.btnHapusText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c2520' },
  bold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  sub: { fontSize: 12, color: '#666', marginTop: 3 },
  card: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 12, elevation: 2 },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  calNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  calNavText: { color: '#8c6239', fontWeight: 'bold', fontSize: 13 },
  calMonthTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c2520' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayHead: { width: '14.28%', alignItems: 'center', paddingVertical: 3 },
  calDayHeadText: { fontSize: 10, fontWeight: 'bold', color: '#8c6239' },
  calCellEmpty: { width: '14.28%', height: 32 },
  calCell: { width: '14.28%', height: 32, justifyContent: 'center', alignItems: 'center', borderRadius: 6, borderWidth: 0.5, borderColor: '#eee' },
  calCellSelected: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  calNum: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  dotRow: { flexDirection: 'row', gap: 2, marginTop: 1 },
  calDot: { width: 5, height: 5, borderRadius: 2.5 },
  legendRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderColor: '#f1ece6' },
  legendText: { fontSize: 10, color: '#555', fontWeight: '600' },
  boxTambah: { backgroundColor: '#faf6f0', padding: 10, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#e5dcd2' },
  itemBox: { backgroundColor: '#faf8f5', padding: 10, borderRadius: 8, marginTop: 8, borderLeftWidth: 3, borderColor: '#8c6239' },
  badge: { backgroundColor: '#d35400', color: '#fff', fontSize: 10, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  btnRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  chip: { paddingVertical: 6, paddingHorizontal: 9, borderRadius: 6 },
  chipWhite: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  btnTambah: { backgroundColor: '#27ae60', paddingVertical: 6, paddingHorizontal: 11, borderRadius: 8 },
  btnTambahText: { color: '#fff', fontWeight: 'bold', fontSize: 11 },
  label: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', marginTop: 4, marginBottom: 3 },
  input: { backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', borderRadius: 6, padding: 8, fontSize: 13 },
  lokWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  lokChip: { backgroundColor: '#ede4da', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6 },
  lokChipAktif: { backgroundColor: '#8c6239' },
  lokChipText: { fontSize: 11, fontWeight: 'bold', color: '#5c4033' },
    selectBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#8c6239', borderRadius: 8, padding: 11, marginTop: 2 },
  selectBoxText: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  selectBoxArrow: { fontSize: 12, color: '#8c6239', fontWeight: 'bold' },
  overlayPopup: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.65)', padding: 14, borderRadius: 12, zIndex: 99 },
  popupCard: { backgroundColor: '#fff', padding: 14, borderRadius: 12, elevation: 6 },
  popupItem: { padding: 11, borderRadius: 8, backgroundColor: '#faf8f5', marginBottom: 6, borderWidth: 1, borderColor: '#e5dcd2' },
  popupItemAktif: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  popupItemText: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  btnHapus: { marginTop: 10, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  btnHapusText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' },
});
