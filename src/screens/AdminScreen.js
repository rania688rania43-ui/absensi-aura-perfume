import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  Alert, SafeAreaView, StatusBar, Platform
} from 'react-native';
import {
  formatTanggalBaku,
  formatTanggalTampil,
  formatJamBersih,
  normalisasiTanggalStr,
} from '../utils/absenHelper';
import { PanelCabangAdmin, PanelKoreksiPerTanggal } from './AdminCabangDanSetting';
import { PanelLiburAdmin, PanelKaryawanAdmin } from './AdminLiburDanKaryawan';
import { PanelRaporAdmin, PanelPengaturanAdmin } from './AdminRaporDanExcel';

export default function AdminScreen({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  pinAdmin,
  waktuSekarang,
  onUpdateLokasi,
  onUpdateKaryawan,
  onResponLibur,
  onTambahLiburAdmin,
  onResetLogAbsen,
  onTolakResetLog,
  onKoreksiTelatLog,
  onTandaiTokoBukaNormal,
  onGantiPinAdmin,
  onSimpanSemuaAdmin,
  onTutupAdmin
}) {
  const [tab, setTab] = useState('CABANG');
  const [subPengaturan, setSubPengaturan] = useState('LOKASI');
  const [modeNotifikasi, setModeNotifikasi] = useState(false);
  const [detailCabangAktif, setDetailCabangAktif] = useState(false);
  const [bannerSimpan, setBannerSimpan] = useState(null);
  const [sedangSimpan, setSedangSimpan] = useState(false);

  const tglBakuHariIni = formatTanggalBaku(waktuSekarang);
  const jamSekarang = waktuSekarang.toTimeString().slice(0, 5);

  const pengajuanResetList = (riwayatAbsen || []).filter((r) => r.statusReset === 'AJUKAN_RESET');
  const liburMenungguList = (daftarLibur || []).filter(
    (l) => l.status === 'MENUNGGU' || l.status === 'AJUKAN HAPUS'
  );
  const absenTelatHariIni = (riwayatAbsen || []).filter(
    (r) =>
      normalisasiTanggalStr(r.tanggal) === tglBakuHariIni &&
      Number(r.telatMenit) > 0 &&
      !r.dikoreksiAdmin
  );
  const tokoBelumBuka = (daftarLokasi || []).filter((lok) => {
    if (lok.tipe === 'KANTOR' || lok.tipe === 'PUSAT') return false;
    const jamJadwal = formatJamBersih(lok.jamBuka1, '10:00');
    if (jamSekarang <= jamJadwal) return false;
    const sudahAdaBuka = (riwayatAbsen || []).some(
      (r) =>
        String(r.lokasiId) === String(lok.id) &&
        normalisasiTanggalStr(r.tanggal) === tglBakuHariIni &&
        (r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR')
    );
    return !sudahAdaBuka;
  });

  const totalNotif =
    pengajuanResetList.length +
    liburMenungguList.length +
    absenTelatHariIni.length +
    tokoBelumBuka.length;

  const tampilkanInfoSingkat = (judul, pesan, isSukses = true) => {
    setBannerSimpan({ judul, pesan, isSukses });
    setTimeout(() => setBannerSimpan(null), 4500);
  };

  const jalankanSimpanSemua = async () => {
    if (sedangSimpan) return;
    setSedangSimpan(true);
    try {
      const suksesCloud = onSimpanSemuaAdmin ? await onSimpanSemuaAdmin() : false;
      if (suksesCloud) {
        tampilkanInfoSingkat(
          'Berhasil Tersimpan',
          'Semua data cabang, karyawan & jadwal berhasil dikirim ke catatan Google!',
          true
        );
      } else {
        tampilkanInfoSingkat(
          'Tersimpan di Perangkat',
          'Data tersimpan lokal. Akan otomatis terkirim saat sinyal internet lancar.',
          false
        );
      }
    } finally {
      setSedangSimpan(false);
    }
  };
  const handleTambahLokasi = () => {
    const baru = {
      id: 'TOKO-' + Date.now(),
      nama: `Cabang Baru ${daftarLokasi.length}`,
      tipe: 'TOKO',
      latitude: -6.2699,
      longitude: 106.7835,
      radiusMeter: 50,
      jumlahShift: 1,
      jamBuka1: '10:00',
      jamTutup1: '22:00',
      jamBuka2: '13:00',
      jamTutup2: '22:00'
    };
    onUpdateLokasi([...daftarLokasi, baru]);
    tampilkanInfoSingkat('Cabang Baru Ditambahkan', 'Silakan atur nama & titik lokasi cabang baru.');
  };

  const handleHapusLokasi = (idLok, namaLok) => {
    Alert.alert('Hapus Lokasi', `Yakin menghapus ${namaLok}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => onUpdateLokasi(daftarLokasi.filter((l) => l.id !== idLok))
      }
    ]);
  };

  const handleTambahKaryawan = () => {
    const pinAcak = String(Math.floor(1000 + Math.random() * 9000));
    const baru = {
      id: 'KRY-' + Date.now(),
      nama: 'Karyawan Baru',
      pin: pinAcak,
      lokasiId: daftarLokasi.at(0)?.id || 'PUSAT-01',
      role: 'TETAP',
      kuotaLibur: 3,
      status: 'AKTIF'
    };
    onUpdateKaryawan([...daftarKaryawan, baru]);
    tampilkanInfoSingkat('Karyawan Ditambahkan', `PIN acak dibuat: ${pinAcak}`);
  };

  const handleHapusKaryawan = (idKry, namaKry) => {
    Alert.alert('Hapus Karyawan', `Hapus permanen data ${namaKry}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => onUpdateKaryawan(daftarKaryawan.filter((k) => k.id !== idKry))
      }
    ]);
  };

  const sembunyikanHeaderUtama = !modeNotifikasi && tab === 'CABANG' && detailCabangAktif;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2c2520" />
      {!sembunyikanHeaderUtama && (
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.topTitle}>
              {modeNotifikasi ? '🔔 PUSAT NOTIFIKASI' : '⚙️ PANEL ADMIN'}
            </Text>
            <Text style={styles.topSub}>
              {modeNotifikasi ? 'Tindak lanjuti permintaan & peringatan langsung' : 'Kendali Absensi & Jadwal'}
            </Text>
          </View>
          {!modeNotifikasi && (
            <>
              <TouchableOpacity
                style={[styles.btnSimpanHeader, sedangSimpan && { opacity: 0.6 }]}
                onPress={jalankanSimpanSemua}
                disabled={sedangSimpan}
              >
                <Text style={styles.btnSimpanHeaderText}>
                  {sedangSimpan ? '⏳ Menyimpan...' : '💾 Simpan & Kirim'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.bellBtn} onPress={() => setModeNotifikasi(true)}>
                <Text style={styles.bellText}>🔔</Text>
                {totalNotif > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{totalNotif}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            style={styles.btnClose}
            onPress={() => {
              if (modeNotifikasi) setModeNotifikasi(false);
              else onTutupAdmin();
            }}
          >
            <Text style={styles.btnCloseText}>{modeNotifikasi ? '← Kembali' : 'Keluar'}</Text>
          </TouchableOpacity>
        </View>
      )}
      {bannerSimpan && (
        <View style={[styles.bannerBox, { backgroundColor: bannerSimpan.isSukses ? '#1e8449' : '#b9770e' }]}>
          <Text style={styles.bannerTitle}>{bannerSimpan.judul}</Text>
          <Text style={styles.bannerMsg}>{bannerSimpan.pesan}</Text>
        </View>
      )}

      {!modeNotifikasi && !sembunyikanHeaderUtama && (
        <View style={styles.tabBar}>
          {Array.of(
            { id: 'CABANG', label: '🏪 Cabang' },
            { id: 'LIBUR', label: `📅 Libur${liburMenungguList.length > 0 ? ` (${liburMenungguList.length})` : ''}` },
            { id: 'RAPOR', label: '📊 Rapor' },
            { id: 'PENGATURAN', label: '⚙️ Pengaturan' }
          ).map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, tab === t.id && styles.tabBtnAktif]}
              onPress={() => { setTab(t.id); setDetailCabangAktif(false); }}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextAktif]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView contentContainerStyle={[styles.content, sembunyikanHeaderUtama && { paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16 }]}>
        {modeNotifikasi ? (
          <View>
            {totalNotif === 0 && (
              <View style={styles.emptyNotifCard}>
                <Text style={styles.emptyNotifTitle}>✅ Semua Aman & Terkendali</Text>
                <Text style={styles.emptyNotifSub}>Tidak ada pengajuan reset absen, pengajuan libur, maupun toko telat/belum buka saat ini.</Text>
              </View>
            )}

            {pengajuanResetList.length > 0 && (
              <View style={styles.notifSection}>
                <Text style={styles.notifSecTitle}>🔄 Permintaan Reset Kunci Absen ({pengajuanResetList.length})</Text>
                {pengajuanResetList.map((r) => {
                  const namaKry = r.karyawan || r.karyawanNama || 'Karyawan';
                  const jamBersih = formatJamBersih(r.jamServer || r.jam, '00:00');
                  return (
                    <View key={r.id} style={styles.notifCard}>
                      <Text style={styles.notifCardTitle}>{namaKry} • {r.namaLokasi || r.lokasiNama}</Text>
                      <Text style={styles.notifCardSub}>
                        Meminta reset {r.jenis} ({formatTanggalTampil(r.tanggal)} Jam {jamBersih})
                      </Text>
                      <View style={styles.notifBtnRow}>
                        <TouchableOpacity
                          style={[styles.notifAksiBtn, { backgroundColor: '#27ae60' }]}
                          onPress={() => {
                            if (onResetLogAbsen) onResetLogAbsen(r.id, namaKry, true);
                          }}
                        >
                          <Text style={styles.notifAksiText}>✅ Setujui Reset (Buka Kunci)</Text>
                        </TouchableOpacity>
                        {onTolakResetLog && (
                          <TouchableOpacity
                            style={[styles.notifAksiBtn, { backgroundColor: '#7f8c8d' }]}
                            onPress={() => onTolakResetLog(r.id)}
                          >
                            <Text style={styles.notifAksiText}>❌ Tolak</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
            {liburMenungguList.length > 0 && (
              <View style={styles.notifSection}>
                <Text style={styles.notifSecTitle}>📅 Pengajuan & Pembatalan Jadwal Libur ({liburMenungguList.length})</Text>
                {liburMenungguList.map((l) => {
                  const namaKry = l.karyawanNama || l.namaKaryawan || 'Karyawan';
                  const isHapus = l.status === 'AJUKAN HAPUS';
                  return (
                    <View key={l.id} style={styles.notifCard}>
                      <Text style={styles.notifCardTitle}>
                        {namaKry} ({l.namaLokasi || l.lokasiId}) — {isHapus ? 'Minta Batal Libur' : 'Ajukan Libur'}
                      </Text>
                      <Text style={styles.notifCardSub}>
                        Tanggal: {formatTanggalTampil(l.tanggalDiminta || l.tanggal)} • Alasan: {l.alasan || '-'}
                      </Text>
                      <View style={styles.notifBtnRow}>
                        <TouchableOpacity
                          style={[styles.notifAksiBtn, { backgroundColor: '#27ae60' }]}
                          onPress={() => onResponLibur(l.id, isHapus ? 'HAPUS_PERMANEN' : 'DISETUJUI')}
                        >
                          <Text style={styles.notifAksiText}>✅ {isHapus ? 'Setujui Hapus' : 'Setujui Libur'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.notifAksiBtn, { backgroundColor: '#c0392b' }]}
                          onPress={() => onResponLibur(l.id, isHapus ? 'DISETUJUI' : 'DITOLAK')}
                        >
                          <Text style={styles.notifAksiText}>❌ Tolak</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {absenTelatHariIni.length > 0 && (
              <View style={styles.notifSection}>
                <Text style={styles.notifSecTitle}>⏰ Keterlambatan Buka Toko Hari Ini ({absenTelatHariIni.length})</Text>
                {absenTelatHariIni.map((r) => {
                  const namaKry = r.karyawan || r.karyawanNama || 'Karyawan';
                  const jamBersih = formatJamBersih(r.jamServer || r.jam, '00:00');
                  return (
                    <View key={r.id} style={styles.notifCard}>
                      <Text style={styles.notifCardTitle}>{r.namaLokasi || r.lokasiNama} • {namaKry}</Text>
                      <Text style={styles.notifCardSub}>
                        Jam {jamBersih} • {r.statusTelat}
                      </Text>
                      <View style={styles.notifBtnRow}>
                        <TouchableOpacity
                          style={[styles.notifAksiBtn, { backgroundColor: '#27ae60' }]}
                          onPress={() => onKoreksiTelatLog(r.id)}
                        >
                          <Text style={styles.notifAksiText}>✅ Koreksi Tepat Waktu</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.notifAksiBtn, { backgroundColor: '#c0392b' }]}
                          onPress={() => onResetLogAbsen(r.id, namaKry)}
                        >
                          <Text style={styles.notifAksiText}>🔄 Reset Kunci Absen</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {tokoBelumBuka.length > 0 && (
              <View style={styles.notifSection}>
                <Text style={styles.notifSecTitle}>🚨 Toko Belum Buka Lewat Jadwal ({tokoBelumBuka.length})</Text>
                {tokoBelumBuka.map((lok) => (
                  <View key={lok.id} style={styles.notifCard}>
                    <Text style={styles.notifCardTitle}>{lok.nama}</Text>
                    <Text style={styles.notifCardSub}>
                      Jadwal Buka: {formatJamBersih(lok.jamBuka1, '10:00')} • Belum ada foto buka toko
                    </Text>
                    <View style={styles.notifBtnRow}>
                      <TouchableOpacity
                        style={[styles.notifAksiBtn, { backgroundColor: '#2980b9' }]}
                        onPress={() => onTandaiTokoBukaNormal(lok, tglBakuHariIni)}
                      >
                        <Text style={styles.notifAksiText}>✅ Tandai Buka Normal (Kendala HP)</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : (
          <View>
            {tab === 'CABANG' && (
              <PanelCabangAdmin
                daftarLokasi={daftarLokasi}
                daftarKaryawan={daftarKaryawan}
                riwayatAbsen={riwayatAbsen}
                daftarLibur={daftarLibur}
                waktuSekarang={waktuSekarang}
                onKoreksiTepatWaktu={onKoreksiTelatLog}
                onResetAbsenLog={onResetLogAbsen}
                onTandaiTokoBukaNormal={onTandaiTokoBukaNormal}
                onModeDetailCabang={setDetailCabangAktif}
              />
            )}
            {tab === 'LIBUR' && (
              <PanelLiburAdmin
                daftarLibur={daftarLibur}
                daftarKaryawan={daftarKaryawan}
                daftarLokasi={daftarLokasi}
                waktuSekarang={waktuSekarang}
                onSetujuiLibur={(id) => onResponLibur(id, 'DISETUJUI')}
                onTolakLibur={(id) => onResponLibur(id, 'DITOLAK')}
                onSetujuiHapusLibur={(id) => onResponLibur(id, 'HAPUS_PERMANEN')}
                onTolakHapusLibur={(id) => onResponLibur(id, 'DISETUJUI')}
                onTambahLiburAdmin={onTambahLiburAdmin}
              />
            )}
            {tab === 'RAPOR' && (
              <PanelRaporAdmin
                daftarKaryawan={daftarKaryawan}
                daftarLokasi={daftarLokasi}
                riwayatAbsen={riwayatAbsen}
                daftarLibur={daftarLibur}
              />
            )}
            {tab === 'PENGATURAN' && (
              <View>
                <View style={styles.subBar}>
                  {Array.of(
                    { id: 'LOKASI', label: '📍 Lokasi' },
                    { id: 'KARYAWAN', label: '👥 Karyawan' },
                    { id: 'KOREKSI', label: '🛠️ Koreksi' },
                    { id: 'SISTEM', label: '🔐 Excel & PIN' }
                  ).map((s) => (
                    <TouchableOpacity
                      key={s.id}
                      style={[styles.subBtn, subPengaturan === s.id && styles.subBtnAktif]}
                      onPress={() => setSubPengaturan(s.id)}
                    >
                      <Text style={[styles.subText, subPengaturan === s.id && styles.subTextAktif]}>{s.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {subPengaturan === 'LOKASI' && (
                  <PanelPengaturanAdmin
                    mode="LOKASI"
                    daftarLokasi={daftarLokasi}
                    onUpdateLokasi={onUpdateLokasi}
                    onTambahLokasi={handleTambahLokasi}
                    onHapusLokasi={handleHapusLokasi}
                  />
                )}
                {subPengaturan === 'KARYAWAN' && (
                  <PanelKaryawanAdmin
                    daftarKaryawan={daftarKaryawan}
                    daftarLokasi={daftarLokasi}
                    onUpdateKaryawan={onUpdateKaryawan}
                    onTambahKaryawan={handleTambahKaryawan}
                    onHapusKaryawan={handleHapusKaryawan}
                  />
                )}
                {subPengaturan === 'KOREKSI' && (
                  <PanelKoreksiPerTanggal
                    riwayatAbsen={riwayatAbsen}
                    onKoreksiTepatWaktu={onKoreksiTelatLog}
                    onResetAbsenLog={onResetLogAbsen}
                  />
                )}
                {subPengaturan === 'SISTEM' && (
                  <PanelPengaturanAdmin
                    mode="SISTEM"
                    pinAdmin={pinAdmin}
                    onGantiPinAdmin={onGantiPinAdmin}
                    onUpdateLokasi={onUpdateLokasi}
                    onUpdateKaryawan={onUpdateKaryawan}
                    riwayatAbsen={riwayatAbsen}
                    daftarKaryawan={daftarKaryawan}
                    daftarLokasi={daftarLokasi}
                    daftarLibur={daftarLibur}
                  />
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16,
    backgroundColor: '#2c2520'
  },
  topTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 15 },
  topSub: { color: '#d7ccc8', fontSize: 11, marginTop: 2 },
  btnSimpanHeader: { backgroundColor: '#27ae60', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, marginRight: 8 },
  btnSimpanHeaderText: { color: '#fff', fontWeight: 'bold', fontSize: 11 },
  bellBtn: { position: 'relative', padding: 6, marginRight: 8 },
  bellText: { fontSize: 20 },
  badge: { position: 'absolute', top: 0, right: 0, backgroundColor: '#c0392b', borderRadius: 10, paddingHorizontal: 5, paddingVertical: 1 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  btnClose: { backgroundColor: '#8c6239', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8 },
  btnCloseText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  bannerBox: { paddingVertical: 10, paddingHorizontal: 14 },
  bannerTitle: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  bannerMsg: { color: '#f8f9f9', fontSize: 11, marginTop: 2 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e0d6cc' },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  tabBtnAktif: { borderBottomWidth: 3, borderColor: '#8c6239', backgroundColor: '#faf6f0' },
  tabText: { fontSize: 11, fontWeight: 'bold', color: '#777' },
  tabTextAktif: { color: '#8c6239' },
  subBar: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  subBtn: { flex: 1, backgroundColor: '#ede4da', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  subBtnAktif: { backgroundColor: '#8c6239' },
  subText: { fontSize: 11, fontWeight: 'bold', color: '#5c4033' },
  subTextAktif: { color: '#fff' },
  content: { padding: 14, paddingBottom: 40 },
  emptyNotifCard: { backgroundColor: '#fff', padding: 20, borderRadius: 12, alignItems: 'center', marginTop: 10, elevation: 2 },
  emptyNotifTitle: { fontSize: 15, fontWeight: 'bold', color: '#27ae60' },
  emptyNotifSub: { fontSize: 12, color: '#666', textAlign: 'center', marginTop: 6 },
  notifSection: { marginBottom: 16 },
  notifSecTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c2520', marginBottom: 8 },
  notifCard: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, borderLeftWidth: 4, borderColor: '#8c6239', elevation: 2 },
  notifCardTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520' },
  notifCardSub: { fontSize: 12, color: '#666', marginTop: 3 },
  notifBtnRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  notifAksiBtn: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 7 },
  notifAksiText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
});
