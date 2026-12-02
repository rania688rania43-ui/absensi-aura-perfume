import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, Modal, ScrollView
} from 'react-native';
import { formatTanggalTampil, normalisasiTanggalStr } from '../utils/absenHelper';

const NAMA_BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_MINGGU_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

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
  const [tglTerpilih, setTglTerpilih] = useState(null);
  const [modalAturPerOrang, setModalAturPerOrang] = useState(false);
  const [kryTerpilih, setKryTerpilih] = useState(null);
  const [tglBanyakList, setTglBanyakList] = useState([]);
  const [cariKryTeks, setCariKryTeks] = useState('');

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
    setTglTerpilih(null);
  };

  const hariPertama = new Date(tahun, bulanIdx, 1).getDay();
  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const selKalender = [];
  for (let i = 0; i < hariPertama; i += 1) selKalender.push(null);
  for (let h = 1; h <= jumlahHari; h += 1) {
    const tglStr = `${tahun}-${String(bulanIdx + 1).padStart(2, '0')}-${String(h).padStart(2, '0')}`;
    selKalender.push({ hari: h, tglStr });
  }

  const liburValid = (daftarLibur || []).filter((l) => l.status !== 'DITOLAK');
  const liburDiTanggal = (tglStr) =>
    liburValid.filter((l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglStr);

  const itemTglAktif = tglTerpilih ? liburDiTanggal(tglTerpilih) : [];
  const kryAktifList = (daftarKaryawan || []).filter((k) => k.status !== 'RESIGN');
  const prefixBlnAdmin = `${tahun}-${String(bulanIdx + 1).padStart(2, '0')}`;
  const liburBulanIniAdmin = liburValid
    .filter((l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal).startsWith(prefixBlnAdmin))
    .sort((a, b) =>
      normalisasiTanggalStr(a.tanggalDiminta || a.tanggal).localeCompare(
        normalisasiTanggalStr(b.tanggalDiminta || b.tanggal)
      )
    );

  const konfirmasiBatalkanLiburAdmin = (item) => {
    const namaKry = item.karyawanNama || item.namaKaryawan || 'Karyawan';
    const tglLbl = formatTanggalTampil(item.tanggalDiminta || item.tanggal);
    Alert.alert(
      'Konfirmasi Batalkan Libur',
      `Yakin ingin menghapus/membatalkan jadwal libur ${namaKry} pada tanggal ${tglLbl}?`,
      [
        { text: 'Tidak', style: 'cancel' },
        { text: 'Ya, Batalkan', style: 'destructive', onPress: () => onSetujuiHapusLibur(item.id) },
      ]
    );
  };

  const toggleTglBanyak = (tglStr) => {
    if (tglBanyakList.includes(tglStr)) {
      setTglBanyakList(tglBanyakList.filter((t) => t !== tglStr));
    } else {
      setTglBanyakList([...tglBanyakList, tglStr]);
    }
  };

  const simpanJadwalPerKaryawan = () => {
    if (!kryTerpilih) {
      Alert.alert('Pilih Karyawan', 'Pilih nama karyawan terlebih dahulu.');
      return;
    }
    if (tglBanyakList.length === 0) {
      Alert.alert('Pilih Tanggal', 'Ketuk minimal 1 tanggal pada kalender.');
      return;
    }
    const lok = (daftarLokasi || []).find((l) => String(l.id) === String(kryTerpilih.lokasiId));
    if (onTambahLiburAdmin) {
      onTambahLiburAdmin(kryTerpilih, lok, tglBanyakList);
    }
    setModalAturPerOrang(false);
    setKryTerpilih(null);
    setTglBanyakList([]);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.stickyTopAdmin}>
        <View style={[styles.card, { marginBottom: 0, padding: 10 }]}>
          <View style={styles.rowBetween}>
            <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulan(-1)}>
              <Text style={styles.navBtnText}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.sectionTitle}>📅 {NAMA_BULAN_ID[bulanIdx]} {tahun}</Text>
            <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulan(1)}>
              <Text style={styles.navBtnText}>▶</Text>
            </TouchableOpacity>
          </View>

        <View style={styles.weekHeader}>
          {HARI_MINGGU_ID.map((h) => (
            <Text key={h} style={styles.weekCell}>{h}</Text>
          ))}
        </View>

        <View style={styles.calGrid}>
          {selKalender.map((sel, idx) => {
            if (!sel) return <View key={`empty-${idx}`} style={styles.dayCellEmpty} />;
            const listDiHari = liburDiTanggal(sel.tglStr);
            const adaBatal = listDiHari.some((x) => x.status === 'AJUKAN HAPUS');
            const adaMenunggu = listDiHari.some((x) => x.status === 'MENUNGGU');
            const adaSetuju = listDiHari.some((x) => x.status === 'DISETUJUI');
            const dipilih = tglTerpilih === sel.tglStr;

            let bgCell = '#faf8f5';
            let borderCell = '#e5dcd2';
            if (adaBatal) { bgCell = '#fdecea'; borderCell = '#c0392b'; }
            else if (adaMenunggu) { bgCell = '#fef5e7'; borderCell = '#f39c12'; }
            else if (adaSetuju) { bgCell = '#e8f5e9'; borderCell = '#27ae60'; }

            return (
              <TouchableOpacity
                key={sel.tglStr}
                style={[
                  styles.dayCell,
                  { backgroundColor: bgCell, borderColor: dipilih ? '#2c2520' : borderCell },
                  dipilih && { borderWidth: 2 }
                ]}
                onPress={() => setTglTerpilih(sel.tglStr)}
              >
                <Text style={styles.dayNum}>{sel.hari}</Text>
                {listDiHari.length > 0 && (
                  <Text style={styles.dayCount} numberOfLines={1}>
                    {listDiHari.length} org
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {tglTerpilih && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>📌 Jadwal Tanggal {formatTanggalTampil(tglTerpilih)}</Text>
            <TouchableOpacity onPress={() => setTglTerpilih(null)}>
              <Text style={styles.closeText}>Tutup ✕</Text>
            </TouchableOpacity>
          </View>

          {itemTglAktif.length === 0 ? (
            <Text style={styles.descSmall}>Belum ada karyawan libur pada tanggal ini.</Text>
          ) : (
            itemTglAktif.map((l) => {
              const namaKry = l.karyawanNama || l.namaKaryawan || 'Karyawan';
              const lokAsal = l.namaLokasiAsal || l.namaLokasi || l.lokasiId || '-';
              return (
                <View key={l.id} style={styles.itemBox}>
                  <Text style={styles.valueBold}>{namaKry} ({lokAsal})</Text>
                  <Text style={styles.descSmall}>Status: {l.status}</Text>
                  <View style={styles.rowBtn}>
                    {l.status === 'MENUNGGU' && (
                      <>
                        <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#27ae60' }]} onPress={() => onSetujuiLibur(l.id)}>
                          <Text style={styles.chipText}>✅ Setujui</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#c0392b' }]} onPress={() => onTolakLibur(l.id)}>
                          <Text style={styles.chipText}>❌ Tolak</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {l.status === 'AJUKAN HAPUS' && (
                      <>
                        <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#c0392b' }]} onPress={() => onSetujuiHapusLibur(l.id)}>
                          <Text style={styles.chipText}>✅ Setujui Batal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#7f8c8d' }]} onPress={() => onTolakHapusLibur(l.id)}>
                          <Text style={styles.chipText}>Tetap Libur</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {l.status === 'DISETUJUI' && (
                      <TouchableOpacity
                        style={[styles.chipBtn, { backgroundColor: '#c0392b' }]}
                        onPress={() => onSetujuiHapusLibur(l.id)}
                      >
                        <Text style={styles.chipText}>🗑️ Batalkan Libur Ini</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}

          {onTambahLiburAdmin && (
            <View style={{ marginTop: 12, borderTopWidth: 1, borderColor: '#eee', paddingTop: 10 }}>
              <Text style={styles.label}>+ TAMBAH LIBUR LANGSUNG UNTUK KARYAWAN DI TANGGAL INI:</Text>
              <View style={styles.chipWrap}>
                {kryAktifList.map((k) => {
                  const sudahAda = itemTglAktif.some((x) => String(x.karyawanId) === String(k.id));
                  if (sudahAda) return null;
                  const lok = (daftarLokasi || []).find((l) => String(l.id) === String(k.lokasiId));
                  return (
                    <TouchableOpacity
                      key={k.id}
                      style={styles.addKryChip}
                      onPress={() => onTambahLiburAdmin(k, lok, tglTerpilih)}
                    >
                      <Text style={styles.addKryText}>+ {k.nama}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          👥 Rincian Karyawan Libur — {NAMA_BULAN_ID[bulanIdx]} {tahun} ({liburBulanIniAdmin.length})
        </Text>
        <Text style={[styles.descSmall, { marginBottom: 8 }]}>
          Ketuk tanggal pada kalender di atas untuk kelola persetujuan, atau gulir daftar di bawah ini:
        </Text>
        <ScrollView style={{ maxHeight: 280 }} nestedScrollEnabled={true}>
          {liburBulanIniAdmin.length === 0 ? (
            <Text style={styles.descSmall}>Belum ada jadwal libur pada bulan ini.</Text>
          ) : (
            liburBulanIniAdmin.map((l) => {
              const tglBakuItem = normalisasiTanggalStr(l.tanggalDiminta || l.tanggal);
              const namaKry = l.karyawanNama || l.namaKaryawan || 'Karyawan';
              const lokAsal = l.namaLokasiAsal || l.namaLokasi || l.lokasiId || '-';
              const warnaSt =
                l.status === 'DISETUJUI' ? '#27ae60' : l.status === 'AJUKAN HAPUS' ? '#c0392b' : '#f39c12';
              return (
                <TouchableOpacity
                  key={`rekap-${l.id}`}
                  style={[styles.itemBox, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                  onPress={() => setTglTerpilih(tglBakuItem)}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.valueBold}>
                      📅 {formatTanggalTampil(tglBakuItem)} • {namaKry}
                    </Text>
                    <Text style={styles.descSmall}>🏪 {lokAsal}</Text>
                  </View>
                  <View style={[styles.chipBtn, { backgroundColor: warnaSt }]}>
                    <Text style={styles.chipText}>{l.status}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
}
        <View style={styles.calGrid}>
          {selKalender.map((sel, idx) => {
            if (!sel) return <View key={`empty-${idx}`} style={styles.dayCellEmpty} />;
            const listDiHari = liburDiTanggal(sel.tglStr);
            const dipilih = tglTerpilih === sel.tglStr;
            return (
              <TouchableOpacity
                key={sel.tglStr}
                style={[styles.dayCell, dipilih && { borderColor: '#8c6239', borderWidth: 1.5, backgroundColor: '#faf6f0' }]}
                onPress={() => setTglTerpilih(sel.tglStr)}
              >
                <Text style={styles.dayNum}>{sel.hari}</Text>
                <View style={styles.dotRowAdmin}>
                  {listDiHari.slice(0, 5).map((item) => (
                    <View
                      key={item.id}
                      style={[
                        styles.calDotAdmin,
                        {
                          backgroundColor:
                            item.status === 'DISETUJUI'
                              ? '#2980b9'
                              : item.status === 'AJUKAN HAPUS'
                              ? '#c0392b'
                              : '#f1c40f',
                        },
                      ]}
                    />
                  ))}
                  {listDiHari.length > 5 && <Text style={styles.plusDot}>+</Text>}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {onTambahLiburAdmin && (
          <TouchableOpacity
            style={styles.btnAturPerOrang}
            onPress={() => {
              setKryTerpilih(null);
              setTglBanyakList([]);
              setCariKryTeks('');
              setModalAturPerOrang(true);
            }}
          >
            <Text style={styles.btnAturPerOrangText}>📅 + Atur Jadwal Libur per Karyawan</Text>
          </TouchableOpacity>
        )}
      </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 8, paddingBottom: 60 }}>
        {liburBulanIniAdmin.length === 0 ? (
          <Text style={[styles.descSmall, { textAlign: 'center', marginTop: 14 }]}>
            Belum ada jadwal libur pada bulan ini.
          </Text>
        ) : (
          liburBulanIniAdmin.map((l) => {
            const tglBakuItem = normalisasiTanggalStr(l.tanggalDiminta || l.tanggal);
            const angkaTgl = tglBakuItem.split('-').at(2) || tglBakuItem;
            const namaKry = l.karyawanNama || l.namaKaryawan || 'Karyawan';
            const warnaSt =
              l.status === 'DISETUJUI' ? '#27ae60' : l.status === 'AJUKAN HAPUS' ? '#c0392b' : '#f39c12';
            return (
              <View
                key={`rekap-${l.id}`}
                style={[styles.itemBox, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 }]}
              >
                <Text style={styles.valueBold} numberOfLines={1}>
                  {angkaTgl} • {namaKry}
                </Text>
                <View style={[styles.chipBtn, { backgroundColor: warnaSt, paddingVertical: 4, paddingHorizontal: 8 }]}>
                  <Text style={[styles.chipText, { fontSize: 10 }]}>{l.status}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
      <Modal visible={!!tglTerpilih} transparent animationType="fade" onRequestClose={() => setTglTerpilih(null)}>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { maxHeight: '85%' }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>📌 Libur Tanggal {tglTerpilih ? formatTanggalTampil(tglTerpilih) : ''}</Text>
              <TouchableOpacity style={styles.btnTutupPop} onPress={() => setTglTerpilih(null)}>
                <Text style={styles.closeText}>Tutup ✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {itemTglAktif.length === 0 ? (
                <Text style={styles.descSmall}>Belum ada karyawan libur pada tanggal ini.</Text>
              ) : (
                itemTglAktif.map((l) => {
                  const namaKry = l.karyawanNama || l.namaKaryawan || 'Karyawan';
                  const lokAsal = l.namaLokasiAsal || l.namaLokasi || l.lokasiId || '-';
                  return (
                    <View key={l.id} style={styles.itemBox}>
                      <Text style={styles.valueBold}>{namaKry} ({lokAsal})</Text>
                      <Text style={styles.descSmall}>Status: {l.status}</Text>
                      <View style={styles.rowBtn}>
                        {l.status === 'MENUNGGU' && (
                          <>
                            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#27ae60' }]} onPress={() => onSetujuiLibur(l.id)}>
                              <Text style={styles.chipText}>✅ Setujui</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#c0392b' }]} onPress={() => onTolakLibur(l.id)}>
                              <Text style={styles.chipText}>❌ Tolak</Text>
                            </TouchableOpacity>
                          </>
                        )}
                        {l.status === 'AJUKAN HAPUS' && (
                          <>
                            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#c0392b' }]} onPress={() => konfirmasiBatalkanLiburAdmin(l)}>
                              <Text style={styles.chipText}>✅ Setujui Batal</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#7f8c8d' }]} onPress={() => onTolakHapusLibur(l.id)}>
                              <Text style={styles.chipText}>Tetap Libur</Text>
                            </TouchableOpacity>
                          </>
                        )}
                        {l.status === 'DISETUJUI' && (
                          <TouchableOpacity style={[styles.chipBtn, { backgroundColor: '#c0392b' }]} onPress={() => konfirmasiBatalkanLiburAdmin(l)}>
                            <Text style={styles.chipText}>🗑️ Batalkan Libur Ini</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal visible={modalAturPerOrang} transparent animationType="fade" onRequestClose={() => setModalAturPerOrang(false)}>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>📅 Atur Libur per Karyawan</Text>
              <TouchableOpacity style={styles.btnTutupPop} onPress={() => setModalAturPerOrang(false)}>
                <Text style={styles.closeText}>Tutup ✕</Text>
              </TouchableOpacity>
            </View>

            {!kryTerpilih ? (
              <View>
                <Text style={styles.descSmall}>1. Pilih nama karyawan terlebih dahulu:</Text>
                <TextInput
                  style={[styles.input, { marginTop: 6 }]}
                  placeholder="🔍 Ketik nama karyawan..."
                  value={cariKryTeks}
                  onChangeText={setCariKryTeks}
                />
                <ScrollView style={{ maxHeight: 320 }}>
                  {kryAktifList
                    .filter((k) => String(k.nama || '').toLowerCase().includes(cariKryTeks.toLowerCase()))
                    .map((k) => {
                      const lok = (daftarLokasi || []).find((l) => String(l.id) === String(k.lokasiId));
                      return (
                        <TouchableOpacity
                          key={k.id}
                          style={styles.popupItem}
                          onPress={() => {
                            setKryTerpilih(k);
                            setTglBanyakList([]);
                          }}
                        >
                          <Text style={styles.popupItemText}>👤 {k.nama}</Text>
                          <Text style={styles.descSmall}>🏪 {lok?.nama || k.lokasiId || '-'}</Text>
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
              </View>
            ) : (
              <View>
                <View style={[styles.rowBetween, { backgroundColor: '#faf6f0', padding: 8, borderRadius: 8, marginBottom: 8 }]}>
                  <Text style={styles.valueBold}>👤 {kryTerpilih.nama}</Text>
                  <TouchableOpacity onPress={() => setKryTerpilih(null)}>
                    <Text style={{ color: '#8c6239', fontWeight: 'bold', fontSize: 11 }}>Ganti Orang ✎</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.rowBetween}>
                  <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulan(-1)}>
                    <Text style={styles.navBtnText}>◀</Text>
                  </TouchableOpacity>
                  <Text style={styles.sectionTitle}>{NAMA_BULAN_ID[bulanIdx]} {tahun}</Text>
                  <TouchableOpacity style={styles.navBtn} onPress={() => gantiBulan(1)}>
                    <Text style={styles.navBtnText}>▶</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.calGrid}>
                  {selKalender.map((sel, idx) => {
                    if (!sel) return <View key={`pe-${idx}`} style={styles.dayCellEmpty} />;
                    const sudahLiburDia = liburValid.some(
                      (x) =>
                        String(x.karyawanId) === String(kryTerpilih.id) &&
                        normalisasiTanggalStr(x.tanggalDiminta || x.tanggal) === sel.tglStr
                    );
                    const terpilihBaru = tglBanyakList.includes(sel.tglStr);
                    return (
                      <TouchableOpacity
                        key={`p-${sel.tglStr}`}
                        disabled={sudahLiburDia}
                        style={[
                          styles.dayCell,
                          sudahLiburDia && { backgroundColor: '#e2e8f0', opacity: 0.6 },
                          terpilihBaru && { backgroundColor: '#8c6239', borderColor: '#8c6239' },
                        ]}
                        onPress={() => toggleTglBanyak(sel.tglStr)}
                      >
                        <Text style={[styles.dayNum, terpilihBaru && { color: '#fff' }]}>{sel.hari}</Text>
                        {sudahLiburDia && <Text style={{ fontSize: 7, color: '#475569' }}>Ada</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={[styles.btnAturPerOrang, { backgroundColor: '#27ae60', marginTop: 12 }]}
                  onPress={simpanJadwalPerKaryawan}
                >
                  <Text style={styles.btnAturPerOrangText}>
                    💾 Simpan {tglBanyakList.length} Tanggal Libur ({kryTerpilih.nama})
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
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
  const [draftKry, setDraftKry] = useState(null);

  const simpanDraftKaryawan = () => {
    if (!draftKry) return;
    const namaBersih = String(draftKry.nama || '').trim();
    if (!namaBersih) {
      Alert.alert('Nama Kosong', 'Nama karyawan tidak boleh kosong.');
      return;
    }
    if (!/^\d{4}$/.test(String(draftKry.pin || '').trim())) {
      Alert.alert('PIN Harus 4 Angka', 'Masukkan 4 angka PIN pribadi untuk karyawan ini.');
      return;
    }
    const updated = (daftarKaryawan || []).map((k) =>
      String(k.id) === String(draftKry.id)
        ? { ...draftKry, nama: namaBersih, pin: String(draftKry.pin).trim() }
        : k
    );
    setDraftKry(null);
    onUpdateKaryawan(updated);
    Alert.alert('Tersimpan ✅', `Data ${namaBersih} berhasil disimpan.`);
  };

  return (
    <View>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>Daftar Karyawan ({(daftarKaryawan || []).length})</Text>
        <TouchableOpacity style={styles.btnTambah} onPress={onTambahKaryawan}>
          <Text style={styles.btnTambahText}>+ Tambah</Text>
        </TouchableOpacity>
      </View>

      {(daftarKaryawan || []).map((k) => {
        const lokCocok = (daftarLokasi || []).find(
          (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
        );
        return (
          <TouchableOpacity
            key={k.id}
            style={styles.listRowCard}
            onPress={() => setDraftKry({ ...k })}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.valueBold}>{k.nama}</Text>
              <Text style={styles.descSmall}>📍 {lokCocok ? lokCocok.nama : (k.lokasiId || 'Belum diatur')}</Text>
            </View>
            <Text style={styles.editBadge}>Edit ✎</Text>
          </TouchableOpacity>
        );
      })}
      <Modal
        visible={!!draftKry}
        transparent
        animationType="fade"
        onRequestClose={() => setDraftKry(null)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            {draftKry && (
              <View>
                <Text style={styles.sectionTitle}>👤 Pengaturan Karyawan</Text>
                <Text style={styles.label}>NAMA KARYAWAN:</Text>
                <TextInput
                  style={styles.input}
                  value={String(draftKry.nama || '')}
                  onChangeText={(v) => setDraftKry({ ...draftKry, nama: v })}
                />
                <Text style={styles.label}>PIN (4 ANGKA):</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  maxLength={4}
                  value={String(draftKry.pin || '')}
                  onChangeText={(v) => setDraftKry({ ...draftKry, pin: v.replace(/[^0-9]/g, '') })}
                />
                <Text style={styles.label}>CABANG UTAMA:</Text>
                <ScrollView style={{ maxHeight: 210, marginTop: 4 }}>
                  {(daftarLokasi || []).map((l) => {
                    const aktif =
                      String(draftKry.lokasiId) === String(l.id) ||
                      String(draftKry.lokasiId) === String(l.nama);
                    return (
                      <TouchableOpacity
                        key={l.id}
                        style={[styles.popupItem, aktif && styles.popupItemAktif]}
                        onPress={() => setDraftKry({ ...draftKry, lokasiId: l.id })}
                      >
                        <Text style={[styles.popupItemText, aktif && { color: '#fff' }]}>
                          {aktif ? '✓ ' : ''}{l.nama}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={[styles.rowBetween, { marginTop: 14, gap: 6 }]}>
                  <TouchableOpacity
                    style={styles.btnHapus}
                    onPress={() => {
                      const idHapus = draftKry.id;
                      const namaHapus = draftKry.nama;
                      setDraftKry(null);
                      onHapusKaryawan(idHapus, namaHapus);
                    }}
                  >
                    <Text style={styles.btnHapusText}>🗑️</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.btnBatal} onPress={() => setDraftKry(null)}>
                    <Text style={styles.btnBatalText}>❌ Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.btnSelesai} onPress={simpanDraftKaryawan}>
                    <Text style={styles.btnTambahText}>💾 Simpan</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  navBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  navBtnText: { color: '#8c6239', fontWeight: 'bold', fontSize: 14 },
  legendRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 8, backgroundColor: '#faf8f5', padding: 6, borderRadius: 8 },
  legendText: { fontSize: 11, fontWeight: '700', color: '#444' },
  weekHeader: { flexDirection: 'row', marginBottom: 2 },
  weekCell: { width: '14.28%', textAlign: 'center', fontSize: 10, fontWeight: 'bold', color: '#8c6239' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCellEmpty: { width: '14.28%', height: 32 },
  dayCell: { width: '14.28%', height: 32, borderWidth: 1, borderRadius: 5, padding: 1, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 11, fontWeight: 'bold', color: '#2c2520' },
  dayCount: { fontSize: 8, fontWeight: 'bold', color: '#8c6239', marginTop: 0 },
  closeText: { color: '#c0392b', fontWeight: 'bold', fontSize: 12 },
  itemBox: { backgroundColor: '#faf8f5', padding: 10, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: '#e5dcd2' },
  addKryChip: { backgroundColor: '#e8f5e9', borderWidth: 1, borderColor: '#27ae60', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16 },
  addKryText: { fontSize: 11, fontWeight: 'bold', color: '#1e8449' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 14, elevation: 2 },
  listRowCard: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  editBadge: { backgroundColor: '#f3e5d8', color: '#8c6239', fontWeight: 'bold', fontSize: 11, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 8 },
  valueBold: { fontSize: 14, fontWeight: 'bold', color: '#222' },
  descSmall: { fontSize: 12, color: '#555', marginTop: 2 },
  rowBtn: { flexDirection: 'row', gap: 8, marginTop: 8 },
  chipBtn: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 6 },
  chipText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  label: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', marginTop: 8, marginBottom: 3 },
  input: { backgroundColor: '#faf8f5', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, marginBottom: 6, fontSize: 13 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  btnTambah: { backgroundColor: '#27ae60', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8 },
  btnTambahText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  btnBatal: { backgroundColor: '#e2e8f0', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 8 },
  btnBatalText: { color: '#334155', fontSize: 12, fontWeight: 'bold' },
  btnSelesai: { backgroundColor: '#27ae60', paddingVertical: 9, paddingHorizontal: 18, borderRadius: 8 },
  btnHapus: { backgroundColor: '#fdecea', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 8 },
  btnHapusText: { color: '#c0392b', fontSize: 12, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 14 },
  popupItem: { padding: 10, borderRadius: 8, backgroundColor: '#faf8f5', marginBottom: 6, borderWidth: 1, borderColor: '#e5dcd2' },
  popupItemAktif: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  popupItemText: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
});

