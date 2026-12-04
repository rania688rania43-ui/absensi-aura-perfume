import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, Modal, ScrollView
} from 'react-native';
import * as Location from 'expo-location';
import {
  hitungRaporKaryawan,
  formatJamBersih,
  DEFAULT_BOBOT_POIN,
} from '../utils/absenHelper';
import { exportDataKeExcel, importDataDariExcel } from '../utils/excelHelper';
import BagianGrafikRapor from '../components/GrafikRaporModal';

const NAMA_BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const DAFTAR_JAM_PILIHAN = [
  '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
  '19:00', '19:30', '20:00', '20:30', '21:00', '21:30',
  '22:00', '22:30', '23:00', '23:30'
];

export function PanelRaporAdmin({
  daftarKaryawan,
  daftarLokasi,
  riwayatAbsen,
  daftarLibur,
  daftarPerbaikan = [],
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
  const listKry = (daftarKaryawan || []).filter((k) => {
    if (String(k.status || '').trim().toUpperCase() === 'RESIGN') return false;
    const roleStr = String(k.role || '').trim().toUpperCase();
    if (roleStr.includes('PENGGANTI')) return true;
    if (roleStr.includes('GUDANG') || roleStr.includes('KANTOR') || roleStr.includes('ADMIN')) return false;
    const lokUtama = (daftarLokasi || []).find(
      (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
    );
    const tipeLok = String(lokUtama?.tipe || '').trim().toUpperCase();
    const namaLokStr = String(lokUtama?.nama || k.lokasiId || '').trim().toUpperCase();
    if (tipeLok === 'KANTOR' || namaLokStr.includes('KANTOR') || namaLokStr.includes('GUDANG')) return false;
    return true;
  });

  const peringkatList = listKry
    .map((k) => {
      const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, prefixBulan, bobotPoin, daftarPerbaikan);
      const lok = (daftarLokasi || []).find(
        (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
      );
      return { karyawan: k, rapor: r, namaLokasi: lok?.nama || k.lokasiId || '-' };
    })
    .sort((a, b) => {
      if (b.rapor.totalPoin !== a.rapor.totalPoin) return b.rapor.totalPoin - a.rapor.totalPoin;
      if (a.rapor.totalTelatMenit !== b.rapor.totalTelatMenit) return a.rapor.totalTelatMenit - b.rapor.totalTelatMenit;
      if (b.rapor.hariHadir !== a.rapor.hariHadir) return b.rapor.hariHadir - a.rapor.hariHadir;
      return (a.rapor.rataMenitDatangPagi ?? 9999) - (b.rapor.rataMenitDatangPagi ?? 9999);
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
          <View style={[styles.modalCard, { maxHeight: '90%', padding: 0, overflow: 'hidden' }]}>
            {itemPopup && (
              <View style={{ maxHeight: '100%' }}>
                <View style={styles.stickyPopupHeader}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.stickyHeaderTitle} numberOfLines={1}>
                      🏆 #{itemPopup.rank} {itemPopup.karyawan.nama}
                    </Text>
                    <Text style={styles.stickyHeaderSub} numberOfLines={1}>
                      {labelBulan} • {itemPopup.namaLokasi}
                    </Text>
                  </View>
                  <View style={styles.stickyScorePill}>
                    <Text style={styles.stickyScoreText}>{itemPopup.rapor.totalPoin} Poin</Text>
                  </View>
                </View>

                <ScrollView contentContainerStyle={{ padding: 14 }}>
                  <BagianGrafikRapor
                    dataGrafikHarian={itemPopup.rapor.dataGrafikHarian}
                    namaKaryawan={itemPopup.karyawan.nama}
                    labelBulan={labelBulan}
                  />

                  <View style={styles.rekapBox}>
                    <Text style={styles.rekapHeader}>📋 Ringkasan Kehadiran</Text>
                    <Text style={styles.rekapLine}>• Masuk Kerja: <Text style={styles.boldDark}>{itemPopup.rapor.totalHadir} hari</Text></Text>
                    <Text style={styles.rekapLine}>• Libur Disetujui: <Text style={styles.boldDark}>{itemPopup.rapor.liburTerpakai} hari</Text></Text>
                    <Text style={styles.rekapLine}>• Libur Tanpa Persetujuan: <Text style={styles.boldDark}>{itemPopup.rapor.alphaTanpaKeterangan} hari</Text></Text>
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
                        Masuk Telat ({itemPopup.rapor.kaliTelat}x, {itemPopup.rapor.totalTelatMenit} mnt)
                      </Text>
                      <Text style={[styles.poinVal, { color: '#b45309' }]}>
                        {itemPopup.rapor.poinTelat >= 0 ? `+${itemPopup.rapor.poinTelat}` : itemPopup.rapor.poinTelat}
                      </Text>
                    </View>
                    {(itemPopup.rapor.kaliLemburShift || 0) > 0 && (
                      <View style={styles.poinRow}>
                        <Text style={styles.rekapLine}>
                          Shift 1 + Lembur ({itemPopup.rapor.kaliLemburShift}x × +{itemPopup.rapor.bobot.bonusLembur ?? 20})
                        </Text>
                        <Text style={[styles.poinVal, { color: '#15803d' }]}>
                          +{itemPopup.rapor.poinLembur || 0}
                        </Text>
                      </View>
                    )}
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
                        Tidak Closing ({itemPopup.rapor.kaliTidakClosing || 0}x × {itemPopup.rapor.bobot.tidakClosing ?? -30})
                      </Text>
                      <Text style={[styles.poinVal, { color: '#c0392b' }]}>
                        {itemPopup.rapor.poinTidakClosing || 0}
                      </Text>
                    </View>
                    <View style={styles.poinRow}>
                      <Text style={styles.rekapLine}>
                        Libur Tanpa Persetujuan ({itemPopup.rapor.alphaTanpaKeterangan}x × {itemPopup.rapor.bobot.alpha})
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
                </ScrollView>

                <View style={{ padding: 12, borderTopWidth: 1, borderColor: '#eee', backgroundColor: '#fff' }}>
                  <TouchableOpacity style={styles.btnPrimary} onPress={() => setItemPopup(null)}>
                    <Text style={styles.btnText}>Tutup Rincian</Text>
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
export function PanelPengaturanAdmin({
  mode,
  daftarLokasi,
  onUpdateLokasi,
  onUpdateKaryawan,
  onTambahLokasi,
  onHapusLokasi,
  pinAdmin,
  onGantiPinAdmin,
  pinPengaturan = '0000',
  onGantiPinPengaturan,
  bobotPoin = DEFAULT_BOBOT_POIN,
  onUpdateBobotPoin,
  riwayatAbsen,
  daftarKaryawan,
  daftarLibur,
}) {
  const [draftLok, setDraftLok] = useState(null);
  const [fieldJamPopup, setFieldJamPopup] = useState(null);
  const [ambilGpsLoading, setAmbilGpsLoading] = useState(false);
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');
  const [pinSetLama, setPinSetLama] = useState('');
  const [pinSetBaru, setPinSetBaru] = useState('');

  const [bOntime, setBOntime] = useState(String(bobotPoin?.ontime ?? 100));
  const [bTelatDasar, setBTelatDasar] = useState(String(bobotPoin?.telatDasar ?? bobotPoin?.telat ?? 90));
  const [bPotonganMenit, setBPotonganMenit] = useState(String(bobotPoin?.potonganPerMenit ?? 1));
  const [bBonusLembur, setBBonusLembur] = useState(String(bobotPoin?.bonusLembur ?? 20));
  const [bDinasLapangan, setBDinasLapangan] = useState(String(bobotPoin?.dinasLapangan ?? 100));
  const [bBantuanToko, setBBantuanToko] = useState(String(bobotPoin?.bantuanToko ?? 70));
  const [bBonusPerbaikan, setBBonusPerbaikan] = useState(String(bobotPoin?.bonusPerbaikan ?? 15));
  const [bStandbyPusat, setBStandbyPusat] = useState(String(bobotPoin?.standbyPusat ?? 50));
  const [bTutupCepat, setBTutupCepat] = useState(String(bobotPoin?.tutupCepat ?? -30));
  const [bTidakClosing, setBTidakClosing] = useState(String(bobotPoin?.tidakClosing ?? -30));
  const [bAlpha, setBAlpha] = useState(String(bobotPoin?.alpha ?? 0));

  useEffect(() => {
    setBOntime(String(bobotPoin?.ontime ?? 100));
    setBTelatDasar(String(bobotPoin?.telatDasar ?? bobotPoin?.telat ?? 90));
    setBPotonganMenit(String(bobotPoin?.potonganPerMenit ?? 1));
    setBBonusLembur(String(bobotPoin?.bonusLembur ?? 20));
    setBDinasLapangan(String(bobotPoin?.dinasLapangan ?? 100));
    setBBantuanToko(String(bobotPoin?.bantuanToko ?? 70));
    setBBonusPerbaikan(String(bobotPoin?.bonusPerbaikan ?? 15));
    setBStandbyPusat(String(bobotPoin?.standbyPusat ?? 50));
    setBTutupCepat(String(bobotPoin?.tutupCepat ?? -30));
    setBTidakClosing(String(bobotPoin?.tidakClosing ?? -30));
    setBAlpha(String(bobotPoin?.alpha ?? 0));
  }, [bobotPoin]);

  const bukaPopupCabang = (lok) => {
    const latAda = Number(lok.latitude);
    const lngAda = Number(lok.longitude);
    const koordAwal =
      !isNaN(latAda) && !isNaN(lngAda) && (latAda !== 0 || lngAda !== 0)
        ? `${latAda}, ${lngAda}`
        : '';
    setFieldJamPopup(null);
    setDraftLok({
      ...lok,
      tipe: String(lok.tipe || 'TOKO').toUpperCase() === 'KANTOR' ? 'KANTOR' : 'TOKO',
      _teksKoord: koordAwal,
      _teksRadius: String(lok.radiusMeter ?? 50),
      _teksToleransi: String(lok.toleransiTelat ?? 0),
      jumlahShift: Number(lok.jumlahShift) === 2 ? 2 : 1,
      jamBuka1: formatJamBersih(lok.jamBuka1, '10:00'),
      jamTutup1: formatJamBersih(lok.jamTutup1, '22:00'),
      jamBuka2: formatJamBersih(lok.jamBuka2, '13:00'),
      jamTutup2: formatJamBersih(lok.jamTutup2, '22:00'),
    });
  };

  const ambilGpsSekarangUntukCabang = async () => {
    if (!draftLok || ambilGpsLoading) return;
    setAmbilGpsLoading(true);
    try {
      const izin = await Location.requestForegroundPermissionsAsync();
      if (izin.status !== 'granted') {
        Alert.alert('Izin GPS Ditolak', 'Aktifkan izin lokasi di pengaturan HP terlebih dahulu.');
        setAmbilGpsLoading(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const latFixed = Number(pos.coords.latitude.toFixed(6));
      const lngFixed = Number(pos.coords.longitude.toFixed(6));
      setDraftLok({
        ...draftLok,
        latitude: latFixed,
        longitude: lngFixed,
        _teksKoord: `${latFixed}, ${lngFixed}`,
      });
    } catch (e) {
      Alert.alert('Gagal Ambil GPS', 'Pastikan GPS aktif lalu coba lagi.');
    }
    setAmbilGpsLoading(false);
  };

  const simpanDraftCabang = () => {
    if (!draftLok) return;
    const namaBersih = String(draftLok.nama || '').trim();
    if (!namaBersih) {
      Alert.alert('Nama Kosong', 'Nama cabang tidak boleh kosong.');
      return;
    }
    const teksK = String(draftLok._teksKoord || '').trim();
    let latFinal = Number(draftLok.latitude) || 0;
    let lngFinal = Number(draftLok.longitude) || 0;
    if (teksK !== '') {
      const cocokKoord = teksK.match(/(-?\d+[.,]\d+)\s*[,;\s]\s*(-?\d+[.,]\d+)/);
      const latParsed = cocokKoord ? Number(cocokKoord.at(1).replace(',', '.')) : NaN;
      const lngParsed = cocokKoord ? Number(cocokKoord.at(2).replace(',', '.')) : NaN;
      if (isNaN(latParsed) || isNaN(lngParsed)) {
        Alert.alert('Format Koordinat Salah', 'Tempel koordinat dari Google Maps, contoh: -6,3056841, 106,7573949');
        return;
      }
      latFinal = latParsed;
      lngFinal = lngParsed;
    } else {
      latFinal = 0;
      lngFinal = 0;
    }

    const { _teksKoord, _teksRadius, _teksToleransi, ...bersihObj } = draftLok;
    const cabangFinal = {
      ...bersihObj,
      nama: namaBersih,
      latitude: latFinal,
      longitude: lngFinal,
      radiusMeter: draftLok._teksRadius === '' ? 50 : Number(draftLok._teksRadius) || 50,
      toleransiTelat: draftLok._teksToleransi === '' ? 0 : Number(draftLok._teksToleransi) || 0,
      jumlahShift: Number(draftLok.jumlahShift) === 2 ? 2 : 1,
    };

    const updated = (daftarLokasi || []).map((l) =>
      String(l.id) === String(cabangFinal.id) ? cabangFinal : l
    );
    setDraftLok(null);
    setFieldJamPopup(null);
    if (onUpdateLokasi) onUpdateLokasi(updated, cabangFinal);
    Alert.alert('Tersimpan & Terkunci ✅', `Pengaturan ${cabangFinal.nama} berhasil dikunci dan dikirim ke Google Sheets.`);
  };

  if (mode === 'LOKASI') {
    const isDuaShift = Number(draftLok?.jumlahShift) === 2;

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
          const adaKoord = Number(lok.latitude) !== 0 || Number(lok.longitude) !== 0;
          return (
            <TouchableOpacity
              key={lok.id}
              style={styles.listRowCard}
              onPress={() => bukaPopupCabang(lok)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.valueBold}>{lok.nama}</Text>
                <Text style={styles.descSmall}>
                  ⏰ {formatJamBersih(lok.jamBuka1, '10:00')} - {formatJamBersih(lok.jamTutup1, '22:00')} • {Number(lok.jumlahShift) === 2 ? '2 Shift' : '1 Shift'} • Toleransi {lok.toleransiTelat ?? 0} mnt
                </Text>
                <Text style={[styles.descSmall, { color: adaKoord ? '#15803d' : '#c0392b' }]}>
                  {adaKoord ? `📍 ${lok.latitude}, ${lok.longitude}` : '⚠️ Titik koordinat belum diatur'}
                </Text>
              </View>
              <Text style={styles.editBadge}>Edit ✎</Text>
            </TouchableOpacity>
          );
        })}
        <Modal visible={!!draftLok} transparent animationType="fade" onRequestClose={() => setDraftLok(null)}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              {draftLok && (
                <ScrollView style={{ maxHeight: 500 }}>
                  <Text style={styles.sectionTitle}>📍 Pengaturan Cabang</Text>
                  <Text style={styles.label}>JENIS LOKASI:</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    {Array.of(['TOKO', '🏪 Toko Cabang'], ['KANTOR', '🏢 Kantor Pusat']).map(([kodeTipe, lblTipe]) => {
                      const aktifTipe = (draftLok.tipe || 'TOKO') === kodeTipe;
                      return (
                        <TouchableOpacity
                          key={kodeTipe}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 8,
                            alignItems: 'center',
                            backgroundColor: aktifTipe ? '#8c6239' : '#f3e5d8',
                          }}
                          onPress={() => setDraftLok({ ...draftLok, tipe: kodeTipe })}
                        >
                          <Text style={{ fontWeight: 'bold', fontSize: 12, color: aktifTipe ? '#fff' : '#2c2520' }}>
                            {lblTipe}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>NAMA LOKASI / CABANG:</Text>
                  <TextInput
                    style={styles.input}
                    value={String(draftLok.nama || '')}
                    onChangeText={(v) => setDraftLok({ ...draftLok, nama: v })}
                  />

                  <View style={styles.rowBetween}>
                    <Text style={styles.label}>KOORDINAT MAPS (LAT, LONG):</Text>
                    <TouchableOpacity onPress={ambilGpsSekarangUntukCabang} disabled={ambilGpsLoading}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#2980b9' }}>
                        {ambilGpsLoading ? '⏳ Mengambil...' : '📍 Pakai GPS Saat Ini'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: -6,3056841, 106,7573949"
                    value={draftLok._teksKoord}
                    onChangeText={(v) => setDraftLok({ ...draftLok, _teksKoord: v })}
                  />

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.label}>RADIUS (METER):</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={draftLok._teksRadius}
                        onChangeText={(v) => setDraftLok({ ...draftLok, _teksRadius: v.replace(/[^0-9]/g, '') })}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.label}>TOLERANSI TELAT (MENIT):</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={draftLok._teksToleransi}
                        onChangeText={(v) => setDraftLok({ ...draftLok, _teksToleransi: v.replace(/[^0-9]/g, '') })}
                      />
                    </View>
                  </View>

                  <Text style={styles.label}>JUMLAH SHIFT OPERASIONAL:</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    {Array.of(1, 2).map((sNum) => {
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
                          onPress={() => setDraftLok({ ...draftLok, jumlahShift: sNum })}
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
                      <TouchableOpacity
                        style={styles.input}
                        onPress={() => setFieldJamPopup({ field: 'jamBuka1', label: 'Jam Buka Shift 1' })}
                      >
                        <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2c2520' }}>
                          ⏰ {draftLok.jamBuka1} ▼
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.label}>JAM TUTUP SHIFT 1:</Text>
                      <TouchableOpacity
                        style={styles.input}
                        onPress={() => setFieldJamPopup({ field: 'jamTutup1', label: 'Jam Tutup Shift 1' })}
                      >
                        <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2c2520' }}>
                          ⏰ {draftLok.jamTutup1} ▼
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {isDuaShift && (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.label}>JAM BUKA SHIFT 2:</Text>
                        <TouchableOpacity
                          style={styles.input}
                          onPress={() => setFieldJamPopup({ field: 'jamBuka2', label: 'Jam Buka Shift 2' })}
                        >
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2c2520' }}>
                            ⏰ {draftLok.jamBuka2} ▼
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.label}>JAM TUTUP SHIFT 2:</Text>
                        <TouchableOpacity
                          style={styles.input}
                          onPress={() => setFieldJamPopup({ field: 'jamTutup2', label: 'Jam Tutup Shift 2' })}
                        >
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2c2520' }}>
                            ⏰ {draftLok.jamTutup2} ▼
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                  {fieldJamPopup && (
                    <View style={{ backgroundColor: '#faf6f0', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#8c6239', marginTop: 6 }}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.label}>PILIH {fieldJamPopup.label.toUpperCase()}:</Text>
                        <TouchableOpacity onPress={() => setFieldJamPopup(null)}>
                          <Text style={{ color: '#c0392b', fontWeight: 'bold', fontSize: 11 }}>Tutup ✕</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                        {DAFTAR_JAM_PILIHAN.map((jamItem) => {
                          const aktifJam = draftLok[fieldJamPopup.field] === jamItem;
                          return (
                            <TouchableOpacity
                              key={jamItem}
                              style={{
                                paddingVertical: 6,
                                paddingHorizontal: 9,
                                borderRadius: 6,
                                backgroundColor: aktifJam ? '#8c6239' : '#fff',
                                borderWidth: 1,
                                borderColor: '#d7c3ae',
                              }}
                              onPress={() => {
                                setDraftLok({ ...draftLok, [fieldJamPopup.field]: jamItem });
                                setFieldJamPopup(null);
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: 'bold', color: aktifJam ? '#fff' : '#2c2520' }}>
                                {jamItem}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <View style={[styles.rowBetween, { marginTop: 14, gap: 6 }]}>
                    {onHapusLokasi ? (
                      <TouchableOpacity
                        style={styles.btnHapus}
                        onPress={() => {
                          const idHps = draftLok.id;
                          const nmHps = draftLok.nama;
                          setDraftLok(null);
                          onHapusLokasi(idHps, nmHps);
                        }}
                      >
                        <Text style={styles.btnHapusText}>🗑️</Text>
                      </TouchableOpacity>
                    ) : <View />}
                    <TouchableOpacity style={styles.btnBatal} onPress={() => setDraftLok(null)}>
                      <Text style={styles.btnBatalText}>❌ Batal</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.btnSelesai} onPress={simpanDraftCabang}>
                      <Text style={styles.btnText}>💾 Simpan</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  const simpanBobotBaru = () => {
    const baru = {
      ontime: Number(bOntime) || 0,
      telatDasar: Number(bTelatDasar) || 0,
      potonganPerMenit: Number(bPotonganMenit) || 0,
      bonusLembur: Number(bBonusLembur) || 0,
      dinasLapangan: Number(bDinasLapangan) || 0,
      bantuanToko: Number(bBantuanToko) || 0,
      bonusPerbaikan: Number(bBonusPerbaikan) || 0,
      standbyPusat: Number(bStandbyPusat) || 0,
      tutupCepat: Number(bTutupCepat) || 0,
      tidakClosing: Number(bTidakClosing) || 0,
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
    Alert.alert('Tersimpan ✅', 'PIN Masuk Admin berhasil diubah dan dikirim ke catatan Google.');
  };

  const simpanPinPengaturanBaru = () => {
    if (pinSetLama.trim() !== String(pinPengaturan)) {
      Alert.alert('PIN Salah', 'PIN Khusus Pengaturan lama tidak sesuai.');
      return;
    }
    if (!/^\d{4}$/.test(pinSetBaru.trim())) {
      Alert.alert('PIN Harus 4 Angka', 'Masukkan 4 angka PIN Khusus Pengaturan yang baru.');
      return;
    }
    if (onGantiPinPengaturan) onGantiPinPengaturan(pinSetBaru.trim());
    setPinSetLama('');
    setPinSetBaru('');
    Alert.alert('Tersimpan ✅', 'PIN Khusus Pengaturan berhasil diubah.');
  };
  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>⚖️ Pengaturan Bobot Poin Rapor</Text>
        <Text style={[styles.descSmall, { marginBottom: 8 }]}>
          Masuk telat dihitung dari Dasar Telat dikurangi potongan per menit (batas minimum 0):
        </Text>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>POIN ONTIME:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bOntime} onChangeText={setBOntime} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>DASAR TELAT:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bTelatDasar} onChangeText={setBTelatDasar} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>POTONGAN / MENIT TELAT:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bPotonganMenit} onChangeText={setBPotonganMenit} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>BONUS LEMBUR:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bBonusLembur} onChangeText={setBBonusLembur} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>TUTUP CEPAT:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bTutupCepat} onChangeText={setBTutupCepat} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>TIDAK CLOSING:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bTidakClosing} onChangeText={setBTidakClosing} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>LIBUR TANPA IZIN:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bAlpha} onChangeText={setBAlpha} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>DINAS LAPANGAN:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bDinasLapangan} onChangeText={setBDinasLapangan} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>BANTUAN TOKO:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bBantuanToko} onChangeText={setBBantuanToko} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>BONUS PERBAIKAN / TIKET:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bBonusPerbaikan} onChangeText={setBBonusPerbaikan} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>STANDBY PUSAT:</Text>
            <TextInput style={styles.input} keyboardType="numbers-and-punctuation" value={bStandbyPusat} onChangeText={setBStandbyPusat} />
          </View>
          <View style={{ flex: 1 }} />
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
                bobotPoin,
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
        <Text style={styles.sectionTitle}>🔐 Ubah PIN Masuk Admin Utama</Text>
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

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🛡️ Ubah PIN Khusus Pengaturan (Kunci Edit)</Text>
        <Text style={[styles.descSmall, { marginBottom: 8 }]}>
          PIN bawaan awal adalah 0000. Digunakan untuk membuka menu Pengaturan, Edit Cabang, dan ACC Perbaikan.
        </Text>
        <TextInput
          style={styles.input}
          placeholder="PIN Pengaturan Lama (bawaan: 0000)"
          keyboardType="numeric"
          maxLength={4}
          secureTextEntry
          value={pinSetLama}
          onChangeText={setPinSetLama}
        />
        <TextInput
          style={styles.input}
          placeholder="PIN Pengaturan Baru (4 angka)"
          keyboardType="numeric"
          maxLength={4}
          secureTextEntry
          value={pinSetBaru}
          onChangeText={setPinSetBaru}
        />
        <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: '#b45309' }]} onPress={simpanPinPengaturanBaru}>
          <Text style={styles.btnText}>SIMPAN PIN PENGATURAN BARU</Text>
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
  stickyPopupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#2c2520', paddingHorizontal: 14, paddingVertical: 12 },
  stickyHeaderTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 14 },
  stickyHeaderSub: { color: '#d7ccc8', fontSize: 11, marginTop: 2 },
  stickyScorePill: { backgroundColor: '#8c6239', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 14 },
  stickyScoreText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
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
  btnBatal: { backgroundColor: '#e2e8f0', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 8 },
  btnBatalText: { color: '#334155', fontSize: 12, fontWeight: 'bold' },
  btnSelesai: { backgroundColor: '#27ae60', paddingVertical: 9, paddingHorizontal: 18, borderRadius: 8 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  btnHapus: { backgroundColor: '#fdecea', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 8 },
  btnHapusText: { color: '#c0392b', fontSize: 12, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 14 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 14 },
});
