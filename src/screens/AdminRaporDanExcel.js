import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, Modal, ScrollView
} from 'react-native';
import {
  hitungRaporKaryawan,
  formatJamBersih,
  DEFAULT_BOBOT_POIN,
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
  bobotPoin = DEFAULT_BOBOT_POIN,
  karyawanLoginId = null,
}) {
  const skr = new Date();
  const [bulanIdx, setBulanIdx] = useState(skr.getMonth());
  const [tahun, setTahun] = useState(skr.getFullYear());
  const [itemPopup, setItemPopup] = useState(null);

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
    setItemPopup(null);
  };

  const prefixBulan = `${tahun}-${String(bulanIdx + 1).padStart(2, '0')}`;
  const labelBulan = `${NAMA_BULAN_ID[bulanIdx]} ${tahun}`;
  const listKry = (daftarKaryawan || []).filter((k) => k.status !== 'RESIGN');

  const peringkatList = listKry
    .map((k) => {
      const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, prefixBulan, bobotPoin);
      const lok = (daftarLokasi || []).find(
        (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
      );
      return { karyawan: k, rapor: r, namaLokasi: lok?.nama || k.lokasiId || '-' };
    })
    .sort((a, b) => {
      if (b.rapor.totalPoin !== a.rapor.totalPoin) return b.rapor.totalPoin - a.rapor.totalPoin;
      return String(a.karyawan.nama || '').localeCompare(String(b.karyawan.nama || ''));
    });

  return (
    <View>
      <View style={styles.monthBar}>
        <TouchableOpacity style={styles.monthNavBtn} onPress={() => gantiBulan(-1)}>
          <Text style={styles.monthNavText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.monthTitle}>🏆 Rapor Poin {labelBulan}</Text>
        <TouchableOpacity style={styles.monthNavBtn} onPress={() => gantiBulan(1)}>
          <Text style={styles.monthNavText}>▶</Text>
        </TouchableOpacity>
      </View>
      {peringkatList.length === 0 ? (
        <Text style={styles.descSmall}>Belum ada data karyawan aktif.</Text>
      ) : (
        peringkatList.map((item, idx) => {
          const rank = idx + 1;
          const badgeRank = rank === 1 ? '🥇 #1' : rank === 2 ? '🥈 #2' : rank === 3 ? '🥉 #3' : `#${rank}`;
          const isSaya = karyawanLoginId && String(item.karyawan.id) === String(karyawanLoginId);
          return (
            <TouchableOpacity
              key={item.karyawan.id}
              style={[styles.rankCard, isSaya && styles.rankCardSaya]}
              onPress={() => setItemPopup({ ...item, rank })}
            >
              <View style={styles.rankBadgeBox}>
                <Text style={styles.rankBadgeText}>{badgeRank}</Text>
              </View>
              <View style={{ flex: 1, paddingHorizontal: 8 }}>
                <Text style={styles.valueBold}>
                  {item.karyawan.nama} {isSaya ? '(Anda)' : ''}
                </Text>
                <Text style={styles.descSmall}>📍 {item.namaLokasi}</Text>
              </View>
              <View style={styles.poinPill}>
                <Text style={styles.poinPillText}>{item.rapor.totalPoin} Poin</Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      <Modal visible={!!itemPopup} transparent animationType="fade" onRequestClose={() => setItemPopup(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            {itemPopup && (
              <View>
                <Text style={styles.sectionTitle}>
                  🏆 Peringkat #{itemPopup.rank} — {itemPopup.karyawan.nama}
                </Text>
                <Text style={[styles.descSmall, { marginBottom: 10 }]}>
                  Periode: {labelBulan} • Cabang: {itemPopup.namaLokasi}
                </Text>

                <View style={styles.rekapBox}>
                  <Text style={styles.rekapHeader}>📋 Ringkasan Kehadiran</Text>
                  <Text style={styles.rekapLine}>• Masuk Kerja: <Text style={styles.boldDark}>{itemPopup.rapor.totalHadir} hari</Text></Text>
                  <Text style={styles.rekapLine}>• Libur Disetujui: <Text style={styles.boldDark}>{itemPopup.rapor.liburTerpakai} hari</Text></Text>
                  <Text style={styles.rekapLine}>• Tidak Hadir / Alpha: <Text style={styles.boldDark}>{itemPopup.rapor.alphaTanpaKeterangan} hari</Text></Text>
                </View>

                <View style={styles.rekapBox}>
                  <Text style={styles.rekapHeader}>⚖️ Rincian Perhitungan Poin</Text>
                  <View style={styles.poinRow}>
                    <Text style={styles.rekapLine}>
                      Masuk Ontime ({itemPopup.rapor.jumlahOntime}x × {itemPopup.rapor.bobot.ontime >= 0 ? `+${itemPopup.rapor.bobot.ontime}` : itemPopup.rapor.bobot.ontime})
                    </Text>
                    <Text style={[styles.poinVal, { color: '#15803d' }]}>
                      {itemPopup.rapor.poinOntime >= 0 ? `+${itemPopup.rapor.poinOntime}` : itemPopup.rapor.poinOntime}
                    </Text>
                  </View>
                  <View style={styles.poinRow}>
                    <Text style={styles.rekapLine}>
                      Masuk Telat ({itemPopup.rapor.kaliTelat}x × {itemPopup.rapor.bobot.telat >= 0 ? `+${itemPopup.rapor.bobot.telat}` : itemPopup.rapor.bobot.telat})
                    </Text>
                    <Text style={[styles.poinVal, { color: '#b45309' }]}>
                      {itemPopup.rapor.poinTelat >= 0 ? `+${itemPopup.rapor.poinTelat}` : itemPopup.rapor.poinTelat}
                    </Text>
                  </View>
                  <View style={styles.poinRow}>
                    <Text style={styles.rekapLine}>
                      Tutup Cepat ({itemPopup.rapor.kaliTutupCepat}x × {itemPopup.rapor.bobot.tutupCepat})
                    </Text>
                    <Text style={[styles.poinVal, { color: '#c0392b' }]}>
                      {itemPopup.rapor.poinTutupCepat}
                    </Text>
                  </View>
                  <View style={styles.poinRow}>
                    <Text style={styles.rekapLine}>
                      Tidak Hadir / Alpha ({itemPopup.rapor.alphaTanpaKeterangan}x × {itemPopup.rapor.bobot.alpha})
                    </Text>
                    <Text style={[styles.poinVal, { color: '#475569' }]}>
                      {itemPopup.rapor.poinAlpha}
                    </Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>TOTAL SCORE AKHIR</Text>
                    <Text style={styles.totalScoreText}>{itemPopup.rapor.totalPoin} Poin</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.btnPrimary, { marginTop: 12 }]}
                  onPress={() => setItemPopup(null)}
                >
                  <Text style={styles.btnText}>Tutup Rincian</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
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
  bobotPoin = DEFAULT_BOBOT_POIN,
  onUpdateBobotPoin,
  riwayatAbsen,
  daftarKaryawan,
  daftarLibur,
}) {
  const [lokEditId, setLokEditId] = useState(null);
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');

  const [bOntime, setBOntime] = useState(String(bobotPoin?.ontime ?? 100));
  const [bTelat, setBTelat] = useState(String(bobotPoin?.telat ?? 60));
  const [bTutupCepat, setBTutupCepat] = useState(String(bobotPoin?.tutupCepat ?? -30));
  const [bAlpha, setBAlpha] = useState(String(bobotPoin?.alpha ?? 0));

  useEffect(() => {
    setBOntime(String(bobotPoin?.ontime ?? 100));
    setBTelat(String(bobotPoin?.telat ?? 60));
    setBTutupCepat(String(bobotPoin?.tutupCepat ?? -30));
    setBAlpha(String(bobotPoin?.alpha ?? 0));
  }, [bobotPoin]);

  if (mode === 'LOKASI') {
    const ubahLokasiField = (idLok, field, nilai) => {
      const updated = (daftarLokasi || []).map((l) =>
        String(l.id) === String(idLok) ? { ...l, [field]: nilai } : l
      );
      if (onUpdateLokasi) onUpdateLokasi(updated);
    };

    const lokAktifEdit = (daftarLokasi || []).find((l) => String(l.id) === String(lokEditId));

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

        {(daftarLokasi || []).map((lok) => (
          <TouchableOpacity
            key={lok.id}
            style={styles.listRowCard}
            onPress={() => setLokEditId(lok.id)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.valueBold}>{lok.nama}</Text>
              <Text style={styles.descSmall}>
                ⏰ {formatJamBersih(lok.jamBuka1, '10:00')} - {formatJamBersih(lok.jamTutup1, '22:00')} • {Number(lok.jumlahShift) === 2 ? '2 Shift' : '1 Shift'} • Toleransi {lok.toleransiTelat ?? 0} mnt
              </Text>
            </View>
            <Text style={styles.editBadge}>Edit ✎</Text>
          </TouchableOpacity>
        ))}

        <Modal visible={!!lokAktifEdit} transparent animationType="fade" onRequestClose={() => setLokEditId(null)}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              {lokAktifEdit && (() => {
                const teksKoordinat =
                  lokAktifEdit._rawKoord !== undefined
                    ? lokAktifEdit._rawKoord
                    : `${lokAktifEdit.latitude ?? ''}, ${lokAktifEdit.longitude ?? ''}`;
                const teksRadius =
                  lokAktifEdit._rawRadius !== undefined
                    ? lokAktifEdit._rawRadius
                    : String(lokAktifEdit.radiusMeter ?? 50);
                const teksToleransi =
                  lokAktifEdit._rawToleransi !== undefined
                    ? lokAktifEdit._rawToleransi
                    : String(lokAktifEdit.toleransiTelat ?? 0);
                const isDuaShift = Number(lokAktifEdit.jumlahShift) === 2;

                const updateMultiField = (objBaru) => {
                  const updated = (daftarLokasi || []).map((l) =>
                    String(l.id) === String(lokAktifEdit.id) ? { ...l, ...objBaru } : l
                  );
                  if (onUpdateLokasi) onUpdateLokasi(updated);
                };

                const ubahKoordinatGabungan = (teks) => {
                  const bagian = String(teks).split(',');
                  const latVal = bagian.at(0) !== undefined ? Number(String(bagian.at(0)).trim()) : NaN;
                  const lngVal = bagian.at(1) !== undefined ? Number(String(bagian.at(1)).trim()) : NaN;
                  updateMultiField({
                    _rawKoord: teks,
                    latitude: !isNaN(latVal) && String(bagian.at(0)).trim() !== '' ? latVal : lokAktifEdit.latitude,
                    longitude: !isNaN(lngVal) && String(bagian.at(1)).trim() !== '' ? lngVal : lokAktifEdit.longitude,
                  });
                };
                  return (
                  <ScrollView style={{ maxHeight: 480 }}>
                    <Text style={styles.sectionTitle}>📍 Pengaturan Cabang</Text>
                    <Text style={styles.label}>NAMA LOKASI / CABANG:</Text>
                    <TextInput
                      style={styles.input}
                      value={String(lokAktifEdit.nama || '')}
                      onChangeText={(v) => ubahLokasiField(lokAktifEdit.id, 'nama', v)}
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
                          value={teksRadius}
                          onChangeText={(v) => {
                            const bersih = v.replace(/[^0-9]/g, '');
                            updateMultiField({
                              _rawRadius: bersih,
                              radiusMeter: bersih === '' ? 50 : Number(bersih),
                            });
                          }}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.label}>TOLERANSI TELAT (MENIT):</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          value={teksToleransi}
                          onChangeText={(v) => {
                            const bersih = v.replace(/[^0-9]/g, '');
                            updateMultiField({
                              _rawToleransi: bersih,
                              toleransiTelat: bersih === '' ? 0 : Number(bersih),
                            });
                          }}
                        />
                      </View>
                    </View>

                    <Text style={styles.label}>JUMLAH SHIFT OPERASIONAL:</Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                      {[1, 2].map((sNum) => {
                        const aktif = (isDuaShift ? 2 : 1) === sNum;
                        return (
                          <TouchableOpacity
                            key={sNum}
                            style={{
                              flex: 1,
                              paddingVertical: 10,
                              borderRadius: 8,
                              alignItems: 'center',
                              backgroundColor: aktif ? '#8c6239' : '#f3e5d8',
                            }}
                            onPress={() => ubahLokasiField(lokAktifEdit.id, 'jumlahShift', sNum)}
                          >
                            <Text style={{ fontWeight: 'bold', fontSize: 12, color: aktif ? '#fff' : '#2c2520' }}>
                              {sNum} Shift
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.label}>JAM BUKA SHIFT 1:</Text>
                        <TextInput
                          style={styles.input}
                          value={formatJamBersih(lokAktifEdit.jamBuka1, '10:00')}
                          onChangeText={(v) => ubahLokasiField(lokAktifEdit.id, 'jamBuka1', v)}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.label}>JAM TUTUP SHIFT 1:</Text>
                        <TextInput
                          style={styles.input}
                          value={formatJamBersih(lokAktifEdit.jamTutup1, '22:00')}
                          onChangeText={(v) => ubahLokasiField(lokAktifEdit.id, 'jamTutup1', v)}
                        />
                      </View>
                    </View>
                    {isDuaShift && (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.label}>JAM BUKA SHIFT 2:</Text>
                          <TextInput
                            style={styles.input}
                            value={formatJamBersih(lokAktifEdit.jamBuka2, '13:00')}
                            onChangeText={(v) => ubahLokasiField(lokAktifEdit.id, 'jamBuka2', v)}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.label}>JAM TUTUP SHIFT 2:</Text>
                          <TextInput
                            style={styles.input}
                            value={formatJamBersih(lokAktifEdit.jamTutup2, '22:00')}
                            onChangeText={(v) => ubahLokasiField(lokAktifEdit.id, 'jamTutup2', v)}
                          />
                        </View>
                      </View>
                    )}

                    <View style={[styles.rowBetween, { marginTop: 12 }]}>
                      {onHapusLokasi ? (
                        <TouchableOpacity
                          style={styles.btnHapus}
                          onPress={() => {
                            const idHps = lokAktifEdit.id;
                            const nmHps = lokAktifEdit.nama;
                            setLokEditId(null);
                            onHapusLokasi(idHps, nmHps);
                          }}
                        >
                          <Text style={styles.btnHapusText}>🗑️ Hapus</Text>
                        </TouchableOpacity>
                      ) : <View />}
                      <TouchableOpacity style={styles.btnSelesai} onPress={() => setLokEditId(null)}>
                        <Text style={styles.btnText}>Selesai ✓</Text>
                      </TouchableOpacity>
                    </View>
                  </ScrollView>
                );
              })()}
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  const bulanTahunStr = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const simpanBobotBaru = () => {
    const baru = {
      ontime: Number(bOntime) || 0,
      telat: Number(bTelat) || 0,
      tutupCepat: Number(bTutupCepat) || 0,
      alpha: Number(bAlpha) || 0,
    };
    if (onUpdateBobotPoin) onUpdateBobotPoin(baru);
    Alert.alert('Bobot Poin Disimpan ✅', 'Perhitungan Papan Peringkat Poin Rapor telah diperbarui.');
  };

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
        <Text style={styles.sectionTitle}>⚖️ Pengaturan Bobot Poin Rapor</Text>
        <Text style={[styles.descSmall, { marginBottom: 8 }]}>
          Tentukan nilai poin untuk setiap status kehadiran karyawan (gunakan tanda minus - untuk pengurangan):
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>MASUK ONTIME:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bOntime} onChangeText={setBOntime} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>MASUK TELAT:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bTelat} onChangeText={setBTelat} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>TUTUP CEPAT:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bTutupCepat} onChangeText={setBTutupCepat} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>TIDAK HADIR (ALPHA):</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bAlpha} onChangeText={setBAlpha} />
          </View>
        </View>
        <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: '#27ae60', marginTop: 4 }]} onPress={simpanBobotBaru}>
          <Text style={styles.btnText}>SIMPAN BOBOT POIN RAPOR</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📊 Export & Import Master Excel (.xlsx)</Text>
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
                `Berhasil memperbarui ${hasil.lokasiBaru.length} cabang & ${hasil.karyawanBaru.length} karyawan.`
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  monthBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginBottom: 12, elevation: 2 },
  monthNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  monthNavText: { color: '#8c6239', fontWeight: 'bold', fontSize: 14 },
  monthTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  rankCard: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 2, borderLeftWidth: 4, borderColor: '#8c6239' },
  rankCardSaya: { backgroundColor: '#fef9e7', borderColor: '#f39c12', borderWidth: 1.5 },
  rankBadgeBox: { backgroundColor: '#f3e5d8', paddingVertical: 6, paddingHorizontal: 9, borderRadius: 8, minWidth: 50, alignItems: 'center' },
  rankBadgeText: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  poinPill: { backgroundColor: '#2c2520', paddingVertical: 6, paddingHorizontal: 11, borderRadius: 16 },
  poinPillText: { color: '#f5d08a', fontWeight: 'bold', fontSize: 12 },
  rekapBox: { backgroundColor: '#faf6f0', padding: 11, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: '#ebe1d5' },
  rekapHeader: { fontSize: 12, fontWeight: 'bold', color: '#8c6239', marginBottom: 6 },
  rekapLine: { fontSize: 12, color: '#334155', marginTop: 3 },
  boldDark: { fontWeight: 'bold', color: '#0f172a' },
  poinRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  poinVal: { fontSize: 12, fontWeight: 'bold' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#d7c3ae' },
  totalLabel: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  totalScoreText: { fontSize: 16, fontWeight: 'bold', color: '#15803d' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
  listRowCard: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  editBadge: { backgroundColor: '#f3e5d8', color: '#8c6239', fontWeight: 'bold', fontSize: 11, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 8 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 6 },
  valueBold: { fontSize: 14, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  label: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', marginTop: 6, marginBottom: 3 },
  input: { backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, marginBottom: 8, fontSize: 13 },
  btnTambah: { backgroundColor: '#27ae60', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8 },
  btnSelesai: { backgroundColor: '#8c6239', paddingVertical: 9, paddingHorizontal: 18, borderRadius: 8 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  btnHapus: { backgroundColor: '#fdecea', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 8 },
  btnHapusText: { color: '#c0392b', fontSize: 12, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 14 },
});
