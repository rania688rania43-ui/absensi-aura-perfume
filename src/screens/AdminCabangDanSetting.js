import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView, Image, Modal, BackHandler, TextInput
} from 'react-native';
import {
  formatTanggalBaku,
  formatTanggalTampil,
  formatJamBersih,
  normalisasiTanggalStr,
} from '../utils/absenHelper';

const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function PanelCabangAdmin({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  waktuSekarang,
  onAturStatusCabangAdmin,
  onModeDetailCabang,
}) {
  const tglHariIniBaku = formatTanggalBaku(waktuSekarang);
  const [tglDipilih, setTglDipilih] = useState(tglHariIniBaku);
  const [cabangDipilih, setCabangDipilih] = useState(null);
  const [fotoModal, setFotoModal] = useState(null);
  const [popupAksi, setPopupAksi] = useState(null); // { jenis: 'BUKA' | 'CLOSING', shift: 1 | 2, statusTerpilih: null }
  const [modalKalender, setModalKalender] = useState(false);
  const [modalDinasSusulan, setModalDinasSusulan] = useState(false);
  const [jenisDinasSusulan, setJenisDinasSusulan] = useState('RENOVASI');
  const [catatanDinasSusulan, setCatatanDinasSusulan] = useState('');

  const batasBawahDate = new Date(waktuSekarang.getFullYear(), waktuSekarang.getMonth() - 2, 1);
  const batasBawahBaku = formatTanggalBaku(batasBawahDate);

  const geserTanggal = (selisihHari) => {
    const d = new Date(`${tglDipilih}T12:00:00`);
    d.setDate(d.getDate() + selisihHari);
    const hasil = formatTanggalBaku(d);
    if (hasil > tglHariIniBaku || hasil < batasBawahBaku) return;
    setTglDipilih(hasil);
  };

  const formatLabelTanggal = (tglBaku) => {
    const d = new Date(`${tglBaku}T12:00:00`);
    const namaHari = !isNaN(d.getTime()) ? HARI_ID[d.getDay()] : '';
    const prefix = tglBaku === tglHariIniBaku ? 'Hari Ini • ' : `${namaHari}, `;
    return `${prefix}${formatTanggalTampil(tglBaku)}`;
  };

  const bukaDetailCabang = (idLok) => {
    setCabangDipilih(idLok);
    if (onModeDetailCabang) onModeDetailCabang(true);
  };

  const tutupDetailCabang = () => {
    setCabangDipilih(null);
    setPopupAksi(null);
    if (onModeDetailCabang) onModeDetailCabang(false);
  };

  useEffect(() => {
    const tanganiBackCabang = () => {
      if (fotoModal) { setFotoModal(null); return true; }
      if (popupAksi) { setPopupAksi(null); return true; }
      if (modalKalender) { setModalKalender(false); return true; }
      if (cabangDipilih) { tutupDetailCabang(); return true; }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', tanganiBackCabang);
    return () => sub.remove();
  }, [cabangDipilih, fotoModal, popupAksi, modalKalender]);
  const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);
  const isHariIni = tglDipilih === tglHariIniBaku;

  const hitungLampuPerShift = (lok, logOperasional, shiftNum, modeLemburFull = false) => {
    const isKantorLok = String(lok.tipe || '').toUpperCase() === 'KANTOR';
    const isDuaShift = Number(lok.jumlahShift) === 2;
    const logShift = modeLemburFull || !isDuaShift
      ? logOperasional
      : logOperasional.filter((r) => Number(r.shift || 1) === Number(shiftNum));

    const semuaMasukShift = logShift.filter((r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR');
    const logBuka = semuaMasukShift.at(0);
    const logClosing = logShift.find((r) => r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR');

    const jamJadwalBuka =
      shiftNum === 2 && !modeLemburFull
        ? formatJamBersih(lok.jamBuka2, '13:00')
        : formatJamBersih(lok.jamBuka1, '10:00');
    const jamJadwalTutup =
      shiftNum === 2 || modeLemburFull
        ? formatJamBersih(lok.jamTutup2, '22:00')
        : formatJamBersih(lok.jamTutup1, '22:00');

    const liburSemuaToko = (daftarLibur || []).find(
      (l) =>
        String(l.karyawanId) === 'SEMUA_TOKO' &&
        l.status === 'DISETUJUI' &&
        normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglDipilih
    );
    const isTokoLibur =
      Boolean(liburSemuaToko) ||
      String(logBuka?.statusTelat || '').toUpperCase().includes('TOKO LIBUR') ||
      String(logClosing?.statusTelat || '').toUpperCase().includes('TOKO LIBUR');
    const labelLiburToko = liburSemuaToko?.alasan ? `Libur (${liburSemuaToko.alasan})` : 'Toko Libur';

    let openWarna = '#95a5a6';
    let openLabel = 'Menunggu Jadwal';
    let jamBukaAktual = '--:--';
    if (isTokoLibur) {
      openWarna = '#2980b9';
      openLabel = labelLiburToko;
      jamBukaAktual = 'Libur';
    } else if (logBuka) {
      const stUpper = String(logBuka.statusTelat || '').toUpperCase();
      const telat = Number(logBuka.telatMenit) || 0;
      if (stUpper.includes('TIDAK HADIR')) {
        openWarna = '#c0392b';
        openLabel = 'Tidak Hadir';
      } else {
        jamBukaAktual = formatJamBersih(logBuka.jamServer || logBuka.jam, '--:--');
        if (telat > 0 && !logBuka.dikoreksiAdmin) {
          openWarna = '#f39c12';
          openLabel = `Buka Telat (${telat}m)`;
        } else {
          openWarna = '#27ae60';
          openLabel = 'Buka Normal';
        }
      }
    } else if (!isKantorLok && (!isHariIni || jamSekarang > jamJadwalBuka)) {
      openWarna = '#c0392b';
      openLabel = isHariIni ? 'Belum Buka' : 'Tidak Hadir';
    } else if (isKantorLok) {
      openLabel = 'Opsional / Standby';
    }
    if (!isTokoLibur && isKantorLok && semuaMasukShift.length > 0) {
      openLabel = `${semuaMasukShift.length} Staf Hadir di Pusat`;
    }

    let closeWarna = '#95a5a6';
    let closeLabel = isKantorLok ? 'Auto-Closing' : 'Belum Closing';
    let jamClosingAktual = isKantorLok ? 'Auto' : '--:--';
    if (isTokoLibur) {
      closeWarna = '#2980b9';
      closeLabel = labelLiburToko;
      jamClosingAktual = 'Libur';
    } else if (logClosing) {
      const stCloseUpper = String(logClosing.statusTelat || '').toUpperCase();
      if (stCloseUpper.includes('TIDAK CLOSING')) {
        closeWarna = '#c0392b';
        closeLabel = 'Tidak Closing';
      } else {
        jamClosingAktual = formatJamBersih(logClosing.jamServer || logClosing.jam, '--:--');
        if (!logClosing.dikoreksiAdmin && stCloseUpper.includes('PULANG AWAL')) {
          closeWarna = '#f39c12';
          closeLabel = 'Tutup Cepat';
        } else {
          closeWarna = '#27ae60';
          closeLabel = 'Closing Normal';
        }
      }
    } else if (!isKantorLok && (!isHariIni || jamSekarang > jamJadwalTutup)) {
      closeWarna = '#c0392b';
      closeLabel = 'Tidak Closing';
    } else if (isKantorLok && logBuka) {
      closeWarna = '#27ae60';
      closeLabel = 'Auto-Closing';
    }

    return { openWarna, openLabel, closeWarna, closeLabel, jamBukaAktual, jamClosingAktual, logBuka, logClosing };
  };

  const getStatusCabang = (lok) => {
    const logTgl = (riwayatAbsen || []).filter(
      (r) =>
        (String(r.lokasiId) === String(lok.id) ||
          String(r.namaLokasi || r.lokasiNama) === String(lok.nama)) &&
        normalisasiTanggalStr(r.tanggal) === tglDipilih
    );
    const isKantorLok = String(lok.tipe || '').toUpperCase() === 'KANTOR';
    const logOperasional = isKantorLok ? logTgl : logTgl.filter((r) => !r.modeRenovasi);
    const logRenovasiList = logTgl.filter((r) => r.modeRenovasi);
    const isDuaShift = Number(lok.jumlahShift) === 2;
    const isModeLemburShift = isDuaShift && logOperasional.some(
      (r) => r.isShiftLembur || String(r.keterangan || '').toUpperCase().includes('SHIFT 1 + LEMBUR')
    );
    const s1 = hitungLampuPerShift(lok, logOperasional, 1, isModeLemburShift);
    const s2 = isDuaShift && !isModeLemburShift ? hitungLampuPerShift(lok, logOperasional, 2, false) : null;
    const listMasukKantor = isKantorLok
      ? logOperasional.filter((r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR')
      : [];
    return { isDuaShift, isModeLemburShift, s1, s2, logRenovasiList, listMasukKantor };
  };

  const jalankanPilihanPopup = (jenisSesi, shiftNum, kodeStatus, karyawanTerpilih = null) => {
    const lok = daftarLokasi.find((l) => String(l.id) === String(cabangDipilih));
    if (!lok || !onAturStatusCabangAdmin) return;
    const st = getStatusCabang(lok);
    const dataShift = shiftNum === 2 && st.s2 ? st.s2 : st.s1;
    const logEksisting = jenisSesi === 'BUKA' ? dataShift.logBuka : dataShift.logClosing;

    if (kodeStatus === 'BATAL') {
      onAturStatusCabangAdmin({
        lok,
        tanggal: tglDipilih,
        jenisSesi,
        shift: shiftNum,
        kodeStatus: 'BATAL',
        logEksisting,
      });
      tutupDetailCabang();
      return;
    }

    const butuhPilihKaryawan =
      !logEksisting &&
      !karyawanTerpilih &&
      (kodeStatus === 'NORMAL' || kodeStatus === 'TELAT' || kodeStatus === 'TUTUP_CEPAT');

    if (butuhPilihKaryawan) {
      setPopupAksi({ jenis: jenisSesi, shift: shiftNum, statusTerpilih: kodeStatus });
      return;
    }

    onAturStatusCabangAdmin({
      lok,
      tanggal: tglDipilih,
      jenisSesi,
      shift: shiftNum,
      kodeStatus,
      logEksisting,
      karyawanBertugas: karyawanTerpilih,
    });
    setPopupAksi(null);
  };
  const daftarTanggalMundur = [];
  for (let i = 0; i <= 62; i += 1) {
    const d = new Date(waktuSekarang.getFullYear(), waktuSekarang.getMonth(), waktuSekarang.getDate() - i);
    const b = formatTanggalBaku(d);
    if (b >= batasBawahBaku) daftarTanggalMundur.push(b);
  }

  const lokDetail = cabangDipilih
    ? (daftarLokasi.find((l) => String(l.id) === String(cabangDipilih)) || daftarLokasi.at(0))
    : null;

  return (
    <View style={{ flex: 1 }}>
      {lokDetail && (() => {
        const lok = lokDetail;
    const st = getStatusCabang(lok);
    const stafTetap = (daftarKaryawan || []).filter(
      (k) =>
        (String(k.lokasiId) === String(lok.id) || String(k.lokasiId) === String(lok.nama)) &&
        k.status !== 'RESIGN'
    );
    const stafLain = (daftarKaryawan || []).filter(
      (k) =>
        String(k.lokasiId) !== String(lok.id) &&
        String(k.lokasiId) !== String(lok.nama) &&
        k.status !== 'RESIGN'
    );

    const renderKartuSesi = (judulSesi, ikonSesi, jenisSesi, shiftNum, warnaLampu, labelStatus, logData) => {
      const namaKry = logData ? (logData.karyawan || logData.karyawanNama || 'Karyawan') : null;
      const jamLog = logData ? formatJamBersih(logData.jamServer || logData.jam, '-') : '-';
      return (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={[styles.dotLarge, { backgroundColor: warnaLampu }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{ikonSesi} {judulSesi}</Text>
                <Text style={[styles.sub, { color: warnaLampu, fontWeight: 'bold' }]}>{labelStatus}</Text>
              </View>
            </View>
            {onAturStatusCabangAdmin && (
              <TouchableOpacity
                style={styles.selectStatusBtn}
                onPress={() => setPopupAksi({ jenis: jenisSesi, shift: shiftNum, statusTerpilih: null })}
              >
                <Text style={styles.selectStatusText}>Atur Status ▼</Text>
              </TouchableOpacity>
            )}
          </View>

          {logData ? (
            <View style={styles.detailLogBox}>
              <Text style={styles.bold}>👤 {namaKry}</Text>
              <Text style={styles.sub}>⏰ Jam: {jamLog} | {logData.statusTelat || '-'}</Text>
              {logData.statusRadius ? <Text style={styles.sub}>📍 {logData.statusRadius}</Text> : null}
              {(logData.fotoTokoUri || logData.fotoUri) ? (
                <TouchableOpacity onPress={() => setFotoModal(logData)}>
                  <Image
                    source={{ uri: logData.fotoTokoUri || logData.fotoUri }}
                    style={styles.thumbFoto}
                  />
                  <Text style={styles.lihatFotoLink}>🔍 Ketuk foto untuk memperbesar</Text>
                </TouchableOpacity>
              ) : null}
              {(logData.fotoMejaRacik || logData.fotoEtalaseBibit) && (
                <View style={{ marginTop: 10 }}>
                  <Text style={[styles.bold, { fontSize: 12, marginBottom: 6 }]}>🧹 Foto Kebersihan Pagi:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[
                      ['1. Meja Racik', logData.fotoMejaRacik],
                      ['2. Etalase Bibit', logData.fotoEtalaseBibit],
                    ].filter(([, uri]) => Boolean(uri)).map(([lblArea, uriArea]) => (
                      <TouchableOpacity key={lblArea} style={{ width: '48%' }} onPress={() => setFotoModal({ ...logData, fotoTokoUri: uriArea, fotoWajahUri: '', jenis: lblArea })}>
                        <Image source={{ uri: uriArea }} style={{ width: '100%', height: 95, borderRadius: 6, backgroundColor: '#eee' }} />
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#475569', marginTop: 2 }}>{lblArea}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </View>
          ) : (
            <Text style={[styles.sub, { marginTop: 10, fontStyle: 'italic' }]}>
              Belum ada catatan absen karyawan pada bagian ini.
            </Text>
          )}
        </View>
      );
    };

    return (
      <View style={{ flex: 1 }}>
        <View style={styles.stickyHeader}>
          <TouchableOpacity style={styles.btnBack} onPress={tutupDetailCabang}>
            <Text style={styles.btnBackText}>← Kembali ke Daftar Lokasi</Text>
          </TouchableOpacity>
          <Text style={styles.detailStoreTitle}>{lok.nama}</Text>
          <Text style={styles.sub}>
            📅 Tanggal: {formatLabelTanggal(tglDipilih)} • {st.isModeLemburShift ? '🔥 Shift 1 + Lembur' : st.isDuaShift ? '2 Shift' : '1 Shift'}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody}>
          {onAturStatusCabangAdmin && (
            <TouchableOpacity
              style={{
                backgroundColor: '#fffbeb',
                borderWidth: 1.5,
                borderColor: '#d97706',
                borderRadius: 10,
                padding: 11,
                marginBottom: 12,
                alignItems: 'center',
              }}
              onPress={() => {
                setJenisDinasSusulan('RENOVASI');
                setCatatanDinasSusulan('');
                setModalDinasSusulan(true);
              }}
            >
              <Text style={{ color: '#b45309', fontWeight: 'bold', fontSize: 12 }}>
                🚗 + Catat Tugas Lapangan Susulan (Renovasi / Cek Stok / Bantuan)
              </Text>
            </TouchableOpacity>
          )}

          {st.logRenovasiList && st.logRenovasiList.length > 0 && (
            <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: '#d97706', backgroundColor: '#fffbeb' }]}>
              <Text style={[styles.title, { color: '#b45309', marginBottom: 8 }]}>
                🚗 Dinas / Tugas Lapangan ({st.logRenovasiList.length} Catatan)
              </Text>
              {st.logRenovasiList.map((rDinas, idxD) => (
                <View key={rDinas.id || idxD} style={{ paddingTop: idxD > 0 ? 10 : 0, marginTop: idxD > 0 ? 10 : 0, borderTopWidth: idxD > 0 ? 1 : 0, borderColor: '#fde68a' }}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.bold}>👤 {rDinas.karyawan || rDinas.karyawanNama || 'Karyawan'} • {rDinas.jenis}</Text>
                      <Text style={[styles.sub, { color: '#92400e', fontWeight: 'bold' }]}>
                        🏪 Lokasi: {rDinas.namaLokasi || rDinas.lokasiNama || lok.nama}
                      </Text>
                                      <Text style={styles.sub}>⏰ Jam: {formatJamBersih(rDinas.jamServer || rDinas.jam, '-')} | {rDinas.statusTelat || 'DINAS / TUGAS LAPANGAN'}</Text>
                      {rDinas.keterangan ? (
                        <Text style={[styles.sub, { color: '#78350f', fontWeight: 'bold', marginTop: 3 }]}>
                          📝 {rDinas.keterangan}
                        </Text>
                      ) : null}
                    </View>
                    {onAturStatusCabangAdmin && (
                      <TouchableOpacity
                        style={{ backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#dc2626', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 }}
                        onPress={() => {
                          onAturStatusCabangAdmin({
                            lok,
                            tanggal: tglDipilih,
                            jenisSesi: 'BUKA',
                            shift: Number(rDinas.shift) || 1,
                            kodeStatus: 'BATAL',
                            logEksisting: rDinas,
                          });
                          tutupDetailCabang();
                        }}
                      >
                        <Text style={{ color: '#dc2626', fontWeight: 'bold', fontSize: 11 }}>🗑️ Batalkan</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {rDinas.statusRadius ? <Text style={styles.sub}>📍 {rDinas.statusRadius}</Text> : null}
                  {(rDinas.fotoTokoUri || rDinas.fotoUri) ? (
                    <TouchableOpacity onPress={() => setFotoModal(rDinas)}>
                      <Image source={{ uri: rDinas.fotoTokoUri || rDinas.fotoUri }} style={styles.thumbFoto} />
                      <Text style={styles.lihatFotoLink}>🔍 Ketuk foto untuk memperbesar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))}
            </View>
          )}

          {st.isDuaShift && !st.isModeLemburShift ? (
            <View>
              {renderKartuSesi('BUKA SHIFT 1', '🔓', 'BUKA', 1, st.s1.openWarna, st.s1.openLabel, st.s1.logBuka)}
              {renderKartuSesi('CLOSING SHIFT 1', '🔒', 'CLOSING', 1, st.s1.closeWarna, st.s1.closeLabel, st.s1.logClosing)}
              {renderKartuSesi('BUKA SHIFT 2', '🔓', 'BUKA', 2, st.s2.openWarna, st.s2.openLabel, st.s2.logBuka)}
              {renderKartuSesi('CLOSING SHIFT 2', '🔒', 'CLOSING', 2, st.s2.closeWarna, st.s2.closeLabel, st.s2.logClosing)}
            </View>
          ) : String(lok.tipe || '').toUpperCase() === 'KANTOR' ? (
            <View>
              {renderKartuSesi('MASUK KANTOR PUSAT', '🏢', 'BUKA', 1, st.s1.openWarna, st.s1.openLabel, st.s1.logBuka)}
              {st.listMasukKantor && st.listMasukKantor.length > 1 && (
                <View style={styles.card}>
                  <Text style={[styles.title, { marginBottom: 8 }]}>
                    👥 Seluruh Staf Hadir di Pusat ({st.listMasukKantor.length} Orang)
                  </Text>
                  {st.listMasukKantor.map((rKtr, idxK) => (
                    <View
                      key={rKtr.id || idxK}
                      style={{
                        paddingTop: idxK > 0 ? 10 : 0,
                        marginTop: idxK > 0 ? 10 : 0,
                        borderTopWidth: idxK > 0 ? 1 : 0,
                        borderColor: '#eee',
                      }}
                    >
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.bold}>👤 {rKtr.karyawan || rKtr.karyawanNama || 'Karyawan'}</Text>
                          <Text style={styles.sub}>
                            ⏰ Jam: {formatJamBersih(rKtr.jamServer || rKtr.jam, '-')} • Auto-Closing
                          </Text>
                        </View>
                        {onAturStatusCabangAdmin && (
                          <TouchableOpacity
                            style={{ backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#dc2626', paddingVertical: 5, paddingHorizontal: 9, borderRadius: 6 }}
                            onPress={() => {
                              onAturStatusCabangAdmin({
                                lok,
                                tanggal: tglDipilih,
                                jenisSesi: 'BUKA',
                                shift: 1,
                                kodeStatus: 'BATAL',
                                logEksisting: rKtr,
                              });
                              tutupDetailCabang();
                            }}
                          >
                            <Text style={{ color: '#dc2626', fontWeight: 'bold', fontSize: 11 }}>🗑️ Hapus</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      {(rKtr.fotoTokoUri || rKtr.fotoUri) ? (
                        <TouchableOpacity onPress={() => setFotoModal(rKtr)}>
                          <Image source={{ uri: rKtr.fotoTokoUri || rKtr.fotoUri }} style={styles.thumbFoto} />
                          <Text style={styles.lihatFotoLink}>🔍 Ketuk foto untuk memperbesar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : (
            <View>
              {renderKartuSesi('BUKA TOKO', '🔓', 'BUKA', 1, st.s1.openWarna, st.s1.openLabel, st.s1.logBuka)}
              {renderKartuSesi('CLOSING TOKO', '🔒', 'CLOSING', 1, st.s1.closeWarna, st.s1.closeLabel, st.s1.logClosing)}
            </View>
          )}
        </ScrollView>

        <Modal visible={!!popupAksi} transparent animationType="fade" onRequestClose={() => setPopupAksi(null)}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              {popupAksi && !popupAksi.statusTerpilih ? (
                <View>
                  <Text style={styles.title}>
                    {popupAksi.jenis === 'BUKA'
                      ? `🔓 Atur Status Buka${st.isDuaShift ? ` Shift ${popupAksi.shift}` : ' Toko'}`
                      : `🔒 Atur Status Closing${st.isDuaShift ? ` Shift ${popupAksi.shift}` : ' Toko'}`}
                  </Text>
                  <Text style={[styles.sub, { marginBottom: 12 }]}>{lok.nama} • {formatTanggalTampil(tglDipilih)}</Text>

                  {(popupAksi.jenis === 'BUKA'
                    ? [
                        { kode: 'NORMAL', label: '✅ Buka Normal', warna: '#27ae60' },
                        { kode: 'TELAT', label: '🟠 Buka Telat', warna: '#f39c12' },
                        { kode: 'TIDAK_HADIR', label: '🔴 Tidak Hadir', warna: '#c0392b' },
                        { kode: 'TOKO_LIBUR', label: '🔵 Toko Libur / Tutup', warna: '#2980b9' },
                        { kode: 'BATAL', label: '❌ Batalkan Status (Kembali ke Daftar)', warna: '#475569' },
                      ]
                    : [
                        { kode: 'NORMAL', label: '✅ Closing Normal', warna: '#27ae60' },
                        { kode: 'TUTUP_CEPAT', label: '🟠 Tutup Cepat', warna: '#f39c12' },
                        { kode: 'TIDAK_CLOSING', label: '🔴 Tidak Closing', warna: '#c0392b' },
                        { kode: 'TOKO_LIBUR', label: '🔵 Toko Libur / Tutup', warna: '#2980b9' },
                        { kode: 'BATAL', label: '❌ Batalkan Status (Kembali ke Daftar)', warna: '#475569' },
                      ]
                  ).map((opsi) => (
                    <TouchableOpacity
                      key={opsi.kode}
                      style={[styles.popupOpsiBtn, { borderLeftColor: opsi.warna }]}
                      onPress={() => jalankanPilihanPopup(popupAksi.jenis, popupAksi.shift, opsi.kode)}
                    >
                      <Text style={styles.popupOpsiText}>{opsi.label}</Text>
                    </TouchableOpacity>
                  ))}

                  <TouchableOpacity
                    style={[styles.btnBack, { alignSelf: 'stretch', marginTop: 10, marginBottom: 0 }]}
                    onPress={() => setPopupAksi(null)}
                  >
                    <Text style={[styles.btnBackText, { textAlign: 'center' }]}>Tutup</Text>
                  </TouchableOpacity>
                </View>
              ) : popupAksi ? (
                <View>
                  <Text style={styles.title}>👤 Siapa Karyawan yang Bertugas?</Text>
                  <Text style={[styles.sub, { marginBottom: 10 }]}>
                    Pilih karyawan yang bertugas pada tanggal ini agar tercatat di Rapornya:
                  </Text>
                  <ScrollView style={{ maxHeight: 300 }}>
                    {[...stafTetap, ...stafLain].map((k) => (
                      <TouchableOpacity
                        key={k.id}
                        style={styles.popupOpsiBtn}
                        onPress={() => jalankanPilihanPopup(popupAksi.jenis, popupAksi.shift, popupAksi.statusTerpilih, k)}
                      >
                        <Text style={styles.popupOpsiText}>
                          {k.nama} {stafTetap.some((s) => s.id === k.id) ? '(Staf Toko Ini)' : ''}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TouchableOpacity
                    style={[styles.btnBack, { alignSelf: 'stretch', marginTop: 10, marginBottom: 0 }]}
                    onPress={() => setPopupAksi(null)}
                  >
                    <Text style={[styles.btnBackText, { textAlign: 'center' }]}>Batal</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </View>
        </Modal>

        <Modal visible={modalDinasSusulan} transparent animationType="fade" onRequestClose={() => setModalDinasSusulan(false)}>
          <View style={styles.modalBg}>
            <View style={[styles.modalCard, { maxHeight: '88%' }]}>
              <Text style={styles.title}>🚗 Catat Tugas Lapangan Susulan</Text>
              <Text style={[styles.sub, { marginBottom: 10 }]}>
                {lok.nama} • {formatTanggalTampil(tglDipilih)}
              </Text>

              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>1. PILIH JENIS TUGAS:</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {[
                  ['RENOVASI', '🛠️ Renovasi'],
                  ['CEK_STOK', '📦 Cek Stok'],
                  ['BANTUAN', '🤝 Bantuan'],
                ].map(([kode, lbl]) => {
                  const aktif = jenisDinasSusulan === kode;
                  return (
                    <TouchableOpacity
                      key={kode}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: aktif ? '#b45309' : '#f3e5d8',
                        alignItems: 'center',
                      }}
                      onPress={() => setJenisDinasSusulan(kode)}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: aktif ? '#fff' : '#2c2520' }}>{lbl}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>2. KETERANGAN (OPSIONAL):</Text>
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: '#cbd5e1',
                  borderRadius: 8,
                  padding: 8,
                  backgroundColor: '#faf8f5',
                  marginBottom: 10,
                  fontSize: 12,
                }}
                placeholder="Contoh: Renovasi rak bibit / bantu jaga shift 1..."
                value={catatanDinasSusulan}
                onChangeText={setCatatanDinasSusulan}
              />

              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>3. KETUK KARYAWAN YANG BERTUGAS:</Text>
              <ScrollView style={{ maxHeight: 240 }}>
                {[...stafLain, ...stafTetap].map((k) => (
                  <TouchableOpacity
                    key={`dns-${k.id}`}
                    style={styles.popupOpsiBtn}
                    onPress={() => {
                      onAturStatusCabangAdmin({
                        lok,
                        tanggal: tglDipilih,
                        jenisSesi: 'BUKA',
                        shift: 1,
                        kodeStatus: 'DINAS_SUSULAN',
                        karyawanBertugas: k,
                        jenisDinas: jenisDinasSusulan,
                        catatanSusulan: catatanDinasSusulan.trim(),
                      });
                      setModalDinasSusulan(false);
                    }}
                  >
                    <Text style={styles.popupOpsiText}>👤 {k.nama}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TouchableOpacity
                style={[styles.btnBack, { alignSelf: 'stretch', marginTop: 10, marginBottom: 0 }]}
                onPress={() => setModalDinasSusulan(false)}
              >
                <Text style={[styles.btnBackText, { textAlign: 'center' }]}>Batal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal visible={!!fotoModal} transparent animationType="fade" onRequestClose={() => setFotoModal(null)}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              <Text style={styles.title}>{fotoModal?.jenis} — {fotoModal?.karyawan || fotoModal?.karyawanNama}</Text>
              <Text style={styles.sub}>{formatTanggalTampil(fotoModal?.tanggal)} Jam {formatJamBersih(fotoModal?.jamServer || fotoModal?.jam, '00:00')}</Text>
              {(fotoModal?.fotoTokoUri || fotoModal?.fotoUri) ? (
                <Image source={{ uri: fotoModal.fotoTokoUri || fotoModal.fotoUri }} style={styles.img} />
              ) : null}
              {fotoModal?.fotoWajahUri ? (
                <Image source={{ uri: fotoModal.fotoWajahUri }} style={styles.img} />
              ) : null}
              <TouchableOpacity style={[styles.btnBack, { marginTop: 12, alignSelf: 'stretch', marginBottom: 0 }]} onPress={() => setFotoModal(null)}>
                <Text style={[styles.btnBackText, { textAlign: 'center' }]}>Tutup Foto</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
        );
      })()}

    <View style={{ flex: 1, display: cabangDipilih ? 'none' : 'flex' }}>
      <View style={styles.stickyHeader}>
        <View style={styles.dateBar}>
          <TouchableOpacity
            style={[styles.dateNavBtn, tglDipilih <= batasBawahBaku && { opacity: 0.35 }]}
            disabled={tglDipilih <= batasBawahBaku}
            onPress={() => geserTanggal(-1)}
          >
            <Text style={styles.dateNavText}>◀</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dateCenterBtn} onPress={() => setModalKalender(true)}>
            <Text style={styles.dateCenterText}>📅 {formatLabelTanggal(tglDipilih)}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dateNavBtn, tglDipilih >= tglHariIniBaku && { opacity: 0.35 }]}
            disabled={tglDipilih >= tglHariIniBaku}
            onPress={() => geserTanggal(1)}
          >
            <Text style={styles.dateNavText}>▶</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.legendRow}>
          <Text style={styles.legendText}>🟢 Normal</Text>
          <Text style={styles.legendText}>🟠 Telat</Text>
          <Text style={styles.legendText}>🔴 Alpa</Text>
          <Text style={styles.legendText}>🔵 Libur</Text>
          <Text style={styles.legendText}>⚪ Jadwal</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody}>
        {[...daftarLokasi]
          .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { numeric: true }))
          .map((lok) => {
          const st = getStatusCabang(lok);
          const jmlDinas = st.logRenovasiList ? st.logRenovasiList.length : 0;
          return (
            <TouchableOpacity key={lok.id} style={styles.cabangCard} onPress={() => bukaDetailCabang(lok.id)}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.bold}>{lok.nama}</Text>
                <Text style={styles.sub}>
                  {st.isModeLemburShift
                    ? `🔥 1 Shift + Lembur • Open: ${st.s1.openLabel}`
                    : st.isDuaShift
                    ? `S1: ${st.s1.openLabel} • S2: ${st.s2.openLabel}`
                    : `Open: ${st.s1.openLabel} • Closing: ${st.s1.closeLabel}`}
                </Text>
                {jmlDinas > 0 && (
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#b45309', marginTop: 3 }}>
                    🚗 {jmlDinas} Catatan Dinas / Tugas Lapangan
                  </Text>
                )}
              </View>
              {st.isDuaShift && !st.isModeLemburShift ? (
                <View style={styles.duaBarisShiftWrap}>
                  <View style={styles.barisShiftRow}>
                    <Text style={styles.shiftSideLabel}>S1</Text>
                    <View style={styles.lampuCol}>
                      <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{st.s1.jamBukaAktual}</Text>
                      <View style={[styles.dot, { backgroundColor: st.s1.openWarna }]} />
                    </View>
                    <View style={styles.lampuCol}>
                      <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{st.s1.jamClosingAktual}</Text>
                      <View style={[styles.dot, { backgroundColor: st.s1.closeWarna }]} />
                    </View>
                  </View>
                  <View style={styles.barisShiftRow}>
                    <Text style={styles.shiftSideLabel}>S2</Text>
                    <View style={styles.lampuCol}>
                      <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{st.s2.jamBukaAktual}</Text>
                      <View style={[styles.dot, { backgroundColor: st.s2.openWarna }]} />
                    </View>
                    <View style={styles.lampuCol}>
                      <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{st.s2.jamClosingAktual}</Text>
                      <View style={[styles.dot, { backgroundColor: st.s2.closeWarna }]} />
                    </View>
                  </View>
                </View>
                ) : (
                  <View style={styles.barisShiftRow}>
                    <Text style={styles.shiftSideLabel}>{st.isModeLemburShift ? 'S1+L' : ''}</Text>
                  <View style={styles.lampuCol}>
                    <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{st.s1.jamBukaAktual}</Text>
                    <View style={[styles.dot, { backgroundColor: st.s1.openWarna }]} />
                    <Text style={styles.lampuLabel}>Open</Text>
                  </View>
                  <View style={styles.lampuCol}>
                    <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{st.s1.jamClosingAktual}</Text>
                    <View style={[styles.dot, { backgroundColor: st.s1.closeWarna }]} />
                    <Text style={styles.lampuLabel}>Close</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={modalKalender} transparent animationType="fade" onRequestClose={() => setModalKalender(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>📅 Pilih Tanggal Pantauan (Maks. 2 Bulan Lalu)</Text>
            <Text style={[styles.sub, { marginBottom: 10 }]}>Tanggal esok otomatis dikunci.</Text>
            <ScrollView style={{ maxHeight: 320 }}>
              {daftarTanggalMundur.map((tglItem) => {
                const aktif = tglItem === tglDipilih;
                return (
                  <TouchableOpacity
                    key={tglItem}
                    style={[styles.popupOpsiBtn, aktif && { backgroundColor: '#f3e5d8', borderLeftColor: '#8c6239' }]}
                    onPress={() => {
                      setTglDipilih(tglItem);
                      setModalKalender(false);
                    }}
                  >
                    <Text style={[styles.popupOpsiText, aktif && { color: '#8c6239' }]}>
                      {formatLabelTanggal(tglItem)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.btnBack, { alignSelf: 'stretch', marginTop: 10, marginBottom: 0 }]}
              onPress={() => setModalKalender(false)}
            >
              <Text style={[styles.btnBackText, { textAlign: 'center' }]}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stickyHeader: { backgroundColor: '#faf8f5', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8, borderBottomWidth: 1, borderColor: '#e5dcd2' },
  scrollBody: { padding: 14, paddingBottom: 40 },
  dateBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', padding: 6, borderRadius: 10, marginBottom: 8, elevation: 2 },
  dateNavBtn: { backgroundColor: '#f3e5d8', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  dateNavText: { color: '#8c6239', fontWeight: 'bold', fontSize: 14 },
  dateCenterBtn: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  dateCenterText: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#fff', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#ebe1d5' },
  legendText: { fontSize: 10, fontWeight: 'bold', color: '#444' },
  detailStoreTitle: { fontSize: 17, fontWeight: 'bold', color: '#2c2520' },
  title: { fontSize: 15, fontWeight: 'bold', color: '#2c2520' },
  bold: { fontSize: 13, fontWeight: 'bold', color: '#222' },
  sub: { fontSize: 11, color: '#666', marginTop: 2 },
  dot: { width: 15, height: 15, borderRadius: 8 },
  dotMini: { width: 13, height: 13, borderRadius: 7 },
  dotLarge: { width: 18, height: 18, borderRadius: 9 },
  duaBarisShiftWrap: { flexDirection: 'column', gap: 8 },
  barisShiftRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shiftSideLabel: { fontSize: 10, fontWeight: 'bold', color: '#8c6239', width: 20, textAlign: 'right' },
  lampuCol: { alignItems: 'center', width: 34 },
  lampuLabel: { fontSize: 8, fontWeight: 'bold', color: '#64748b', marginTop: 3 },
  cabangCard: { backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 12, minHeight: 68, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 14, elevation: 2 },
  selectStatusBtn: { backgroundColor: '#f3e5d8', borderWidth: 1, borderColor: '#8c6239', paddingVertical: 8, paddingHorizontal: 11, borderRadius: 8 },
  selectStatusText: { color: '#8c6239', fontWeight: 'bold', fontSize: 12 },
  detailLogBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#eee' },
  thumbFoto: { width: '100%', height: 160, borderRadius: 8, marginTop: 8, backgroundColor: '#eee' },
  lihatFotoLink: { fontSize: 11, color: '#2980b9', fontWeight: 'bold', marginTop: 4, textAlign: 'center' },
  popupOpsiBtn: { backgroundColor: '#faf8f5', padding: 12, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: '#e5dcd2', borderLeftWidth: 4, borderLeftColor: '#8c6239' },
  popupOpsiText: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  btnBack: { backgroundColor: '#e9dfd4', padding: 9, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 8 },
  btnBackText: { color: '#2c2520', fontWeight: 'bold', fontSize: 12 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', padding: 16, borderRadius: 12 },
  img: { width: '100%', height: 220, borderRadius: 8, marginTop: 8, backgroundColor: '#eee' }
});
