import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert } from 'react-native';
import {
  hitungRaporKaryawan,
  formatTanggalTampil,
  formatJamBersih,
} from '../utils/absenHelper';
import { exportDataKeExcel, importDataDariExcel } from '../utils/excelHelper';

const NAMA_BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function PanelRaporAdmin({
  daftarKaryawan,
  daftarLokasi,
  riwayatAbsen,
  daftarLibur,
  onKoreksiTelatLog,
  onTambahMasukOntimeAdmin,
}) {
  const skr = new Date();
  const [bulanIdx, setBulanIdx] = useState(skr.getMonth());
  const [tahun, setTahun] = useState(skr.getFullYear());
  const [kryTerbukaId, setKryTerbukaId] = useState(null);
  const [kryTambahTglId, setKryTambahTglId] = useState(null);

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
    setKryTerbukaId(null);
    setKryTambahTglId(null);
  };

  const prefixBulan = `${tahun}-${String(bulanIdx + 1).padStart(2, '0')}`;
  const labelBulan = `${NAMA_BULAN_ID[bulanIdx]} ${tahun}`;
  const listKry = (daftarKaryawan || []).filter((k) => k.status !== 'RESIGN');
  const jumlahHariBulan = new Date(tahun, bulanIdx + 1, 0).getDate();
  const daftarTglBulan = Array.from({ length: jumlahHariBulan }, (_, i) => i + 1);

  return (
    <View>
      <View style={styles.monthBar}>
        <TouchableOpacity style={styles.monthNavBtn} onPress={() => gantiBulan(-1)}>
          <Text style={styles.monthNavText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.monthTitle}>📊 Rapor {labelBulan}</Text>
        <TouchableOpacity style={styles.monthNavBtn} onPress={() => gantiBulan(1)}>
          <Text style={styles.monthNavText}>▶</Text>
        </TouchableOpacity>
      </View>
      {listKry.length === 0 ? (
        <Text style={styles.descSmall}>Belum ada data karyawan aktif.</Text>
      ) : (
        listKry.map((k) => {
          const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, prefixBulan);
          const lok = (daftarLokasi || []).find(
            (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
          );
          const sedangBukaRincian = kryTerbukaId === k.id;
          const sedangPilihTambah = kryTambahTglId === k.id;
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

              <View style={styles.rekapBox}>
                <Text style={styles.rekapUtama}>
                  ✅ Masuk: <Text style={{ color: '#15803d' }}>{r.totalHadir} hari</Text>   |   ❌ Tidak Masuk: <Text style={{ color: '#b91c1c' }}>{r.tidakMasukTotal} hari</Text>
                </Text>
                <Text style={styles.rekapSub}>
                  • Tidak Masuk: Libur {r.liburTerpakai} hr • Tanpa Ket. {r.alphaTanpaKeterangan} hr
                </Text>
                <Text style={styles.rekapSub}>
                  • Rincian Masuk: <Text style={{ fontWeight: 'bold', color: '#15803d' }}>Ontime {r.jumlahOntime}x</Text> • <Text style={{ fontWeight: 'bold', color: '#b45309' }}>Telat {r.kaliTelat}x ({r.totalTelatMenit} mnt)</Text> • <Text style={{ fontWeight: 'bold', color: '#7c3aed' }}>Tutup Cepat {r.kaliTutupCepat}x</Text>
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  style={styles.btnRincian}
                  onPress={() => {
                    setKryTerbukaId(sedangBukaRincian ? null : k.id);
                    setKryTambahTglId(null);
                  }}
                >
                  <Text style={styles.btnRincianText}>
                    {sedangBukaRincian ? '▲ Tutup Rincian' : `📋 Rincian & Edit (${r.logBulanIni.length})`}
                  </Text>
                </TouchableOpacity>
                {onTambahMasukOntimeAdmin && (
                  <TouchableOpacity
                    style={[styles.btnRincian, { backgroundColor: '#e8f5e9', borderColor: '#27ae60' }]}
                    onPress={() => {
                      setKryTambahTglId(sedangPilihTambah ? null : k.id);
                      setKryTerbukaId(null);
                    }}
                  >
                    <Text style={[styles.btnRincianText, { color: '#1e8449' }]}>
                      {sedangPilihTambah ? 'Tutup' : '+ Tambah Masuk Ontime'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              {sedangPilihTambah && onTambahMasukOntimeAdmin && (
                <View style={styles.rincianBox}>
                  <Text style={styles.label}>KETUK TANGGAL MASUK ONTIME ({labelBulan}):</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                    {daftarTglBulan.map((tglNum) => {
                      const tglBaku = `${prefixBulan}-${String(tglNum).padStart(2, '0')}`;
                      return (
                        <TouchableOpacity
                          key={tglNum}
                          style={styles.tglChip}
                          onPress={() => {
                            onTambahMasukOntimeAdmin(k, lok, tglBaku);
                            setKryTambahTglId(null);
                          }}
                        >
                          <Text style={styles.tglChipText}>{tglNum}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {sedangBukaRincian && (
                <View style={styles.rincianBox}>
                  {r.logBulanIni.length === 0 ? (
                    <Text style={styles.descSmall}>Belum ada catatan absen di bulan ini.</Text>
                  ) : (
                    r.logBulanIni.map((lg) => {
                      const isTelat = (Number(lg.telatMenit) || 0) > 0 && !lg.dikoreksiAdmin;
                      const isTutupCepat =
                        !lg.dikoreksiAdmin &&
                        String(lg.statusTelat || '').toUpperCase().includes('PULANG AWAL');
                      const perluKoreksi = isTelat || isTutupCepat;
                      return (
                        <View key={lg.id} style={styles.rincianRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rincianTgl}>
                              {formatTanggalTampil(lg.tanggal)} • {lg.jenis} ({formatJamBersih(lg.jamServer || lg.jam, '00:00')})
                            </Text>
                            <Text style={[styles.descSmall, { color: perluKoreksi ? '#c0392b' : '#15803d', fontWeight: 'bold' }]}>
                              {perluKoreksi ? lg.statusTelat : `✓ ${lg.statusTelat || 'ONTIME'}`}
                            </Text>
                          </View>
                          {perluKoreksi && onKoreksiTelatLog && (
                            <TouchableOpacity
                              style={styles.btnOntime}
                              onPress={() => onKoreksiTelatLog(lg.id)}
                            >
                              <Text style={styles.btnOntimeText}>
                                {isTutupCepat ? '✅ Ubah Normal' : '✅ Ubah Ontime'}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>
              )}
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
                  <Text style={styles.label}>SHIFT (1/2):</Text>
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
        <Text style={styles.sectionTitle}>📊 Export & Import Master Excel (.xlsx)</Text>
        <Text style={[styles.descSmall, { marginBottom: 12 }]}>
          Unduh laporan kinerja & data cabang/karyawan, atau unggah kembali berkas Excel yang telah diedit.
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  monthBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginBottom: 12, elevation: 2 },
  monthNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  monthNavText: { color: '#8c6239', fontWeight: 'bold', fontSize: 14 },
  monthTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  logCard: { backgroundColor: '#fff', padding: 13, borderRadius: 10, marginBottom: 10, borderLeftWidth: 4, borderColor: '#8c6239', elevation: 2 },
  valueBold: { fontSize: 14, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  rekapBox: { backgroundColor: '#faf6f0', padding: 9, borderRadius: 8, marginTop: 8, borderWidth: 1, borderColor: '#ebe1d5' },
  rekapUtama: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  rekapSub: { fontSize: 11, color: '#4b5563', marginTop: 3 },
  btnRincian: { backgroundColor: '#f3e5d8', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 7, borderWidth: 1, borderColor: '#8c6239' },
  btnRincianText: { fontSize: 11, fontWeight: 'bold', color: '#8c6239' },
  rincianBox: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#eee' },
  rincianRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 0.5, borderColor: '#f1f5f9' },
  rincianTgl: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  btnOntime: { backgroundColor: '#27ae60', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  btnOntimeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  tglChip: { width: 32, height: 30, backgroundColor: '#f3e5d8', borderRadius: 6, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#d7c3ae' },
  tglChipText: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  label: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', marginTop: 6, marginBottom: 3 },
  input: { backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, marginBottom: 8, fontSize: 13 },
  btnTambah: { backgroundColor: '#27ae60', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  btnHapus: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#fdecea', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  btnHapusText: { color: '#c0392b', fontSize: 11, fontWeight: 'bold' },
});
