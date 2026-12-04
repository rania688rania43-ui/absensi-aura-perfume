import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  Alert, SafeAreaView, StatusBar, Platform, BackHandler
} from 'react-native';
import { PanelCabangAdmin } from './AdminCabangDanSetting';
import { PanelLiburAdmin, PanelKaryawanAdmin } from './AdminLiburDanKaryawan';
import { PanelRaporAdmin, PanelPengaturanAdmin } from './AdminRaporDanExcel';
import PanelPerbaikanToko from '../components/PanelPerbaikanToko';
import PinPadModal from '../components/PinPadModal';
import { formatTanggalTampil, DEFAULT_BOBOT_POIN } from '../utils/absenHelper';

export default function AdminScreen({
  roleAdmin = 'STAF',
  onResetSesiPerangkat,
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  daftarPerbaikan = [],
  onSimpanPerbaikan,
  onHapusPerbaikan,
  pinAdmin,
  pinPengaturan = '0000',
  bobotPoin = DEFAULT_BOBOT_POIN,
  waktuSekarang,
  onUpdateLokasi,
  onUpdateKaryawan,
  onResponLibur,
  onTambahLiburAdmin,
  onAturStatusCabangAdmin,
  onResetLogAbsen,
  onTolakResetAbsen,
  onUpdateBobotPoin,
  onGantiPinAdmin,
  onGantiPinPengaturan,
  onSimpanSemuaAdmin,
  onTutupAdmin
}) {
  const isUtama = roleAdmin === 'UTAMA';
  const [tab, setTab] = useState('CABANG');
  const [subPengaturan, setSubPengaturan] = useState('LOKASI');
  const [modeNotifikasi, setModeNotifikasi] = useState(false);
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [bannerSimpan, setBannerSimpan] = useState(null);
  const [detailCabangAktif, setDetailCabangAktif] = useState(false);
  const [pengaturanTerbuka, setPengaturanTerbuka] = useState(isUtama);
  const [modalPinPengaturan, setModalPinPengaturan] = useState(false);
  const [aksiHapusSensitif, setAksiHapusSensitif] = useState(null); // { judul, subjudul, onKonfirmasi }
  const liburMenungguList = (daftarLibur || []).filter(
    (l) => l.status === 'MENUNGGU' || l.status === 'AJUKAN HAPUS'
  );
  const resetMenungguList = (riwayatAbsen || []).filter(
    (r) => r.statusReset === 'AJUKAN_RESET'
  );
  const perbaikanAccList = (daftarPerbaikan || []).filter(
    (p) => String(p.status || '').toUpperCase() === 'MENUNGGU_ACC'
  );
  const totalNotif = liburMenungguList.length + resetMenungguList.length + perbaikanAccList.length;

  useEffect(() => {
    const tanganiBack = () => {
      if (modeNotifikasi) {
        setModeNotifikasi(false);
        return true;
      }
      if (detailCabangAktif) {
        return false;
      }
      onTutupAdmin();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', tanganiBack);
    return () => sub.remove();
  }, [modeNotifikasi, detailCabangAktif, onTutupAdmin]);

  const jalankanSimpanManual = async () => {
    if (sedangSimpan) return;
    setSedangSimpan(true);
    setBannerSimpan(null);
    let sukses = false;
    if (onSimpanSemuaAdmin) {
      sukses = await onSimpanSemuaAdmin();
    }
    setSedangSimpan(false);
    setBannerSimpan({
      isSukses: sukses,
      judul: sukses ? 'Berhasil Disimpan & Dikirim ✅' : 'Tersimpan di HP (Menunggu Sinyal)',
      pesan: sukses
        ? 'Semua perubahan lokasi, karyawan & jadwal sudah dikirim ke catatan Google.'
        : 'Perubahan tersimpan di HP ini. Tekan Simpan lagi saat internet lancar.',
    });
    setTimeout(() => setBannerSimpan(null), 5000);
  };
  const handleTambahLokasi = () => {
    const baru = {
      id: 'LOK-' + Date.now(),
      nama: 'Cabang Baru ' + (daftarLokasi.length + 1),
      tipe: 'TOKO',
      latitude: -6.2699,
      longitude: 106.7835,
      radiusMeter: 50,
      toleransiTelat: 0,
      jumlahShift: 1,
      jamBuka1: '10:00',
      jamTutup1: '22:00',
      jamBuka2: '13:00',
      jamTutup2: '22:00',
      status: 'AKTIF'
    };
    onUpdateLokasi([...daftarLokasi, baru]);
    Alert.alert('Cabang Ditambahkan', 'Ketuk nama cabang baru tersebut untuk melengkapi datanya.');
  };

  const handleHapusLokasi = (idLok, namaLok) => {
    setAksiHapusSensitif({
      judul: '🔐 HAPUS CABANG TOKO',
      subjudul: `Masukkan PIN Admin Utama untuk menghapus ${namaLok}`,
      onKonfirmasi: () => onUpdateLokasi(daftarLokasi.filter((l) => l.id !== idLok)),
    });
  };

  const handleTambahKaryawan = () => {
    const pinAcak = String(Math.floor(1000 + Math.random() * 9000));
    const lokDefault = daftarLokasi.at(0) ? daftarLokasi.at(0).id : 'TOKO-01';
    const baru = {
      id: 'KRY-' + Date.now(),
      nama: 'Karyawan Baru',
      pin: pinAcak,
      lokasiId: lokDefault,
      role: 'TETAP',
      kuotaLibur: 3,
      status: 'AKTIF'
    };
    onUpdateKaryawan([baru, ...daftarKaryawan]);
    Alert.alert('Karyawan Ditambahkan', `PIN awal: ${pinAcak}. Ketuk namanya untuk melengkapi data.`);
  };

  const handleHapusKaryawan = (idKry, namaKry) => {
    setAksiHapusSensitif({
      judul: '🔐 HAPUS DATA KARYAWAN',
      subjudul: `Masukkan PIN Admin Utama untuk menghapus ${namaKry}`,
      onKonfirmasi: () => onUpdateKaryawan(daftarKaryawan.filter((k) => k.id !== idKry)),
    });
  };

  const sembunyikanHeaderUtama = !modeNotifikasi && tab === 'CABANG' && detailCabangAktif;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2c2520" />
      {!sembunyikanHeaderUtama && (
        <View style={styles.topBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.topTitle}>
              {modeNotifikasi ? '🔔 PUSAT NOTIFIKASI' : isUtama ? '👑 ADMIN UTAMA' : '👤 ADMIN STAF'}
            </Text>
            <Text style={styles.topSub}>Aura Perfume Management</Text>
          </View>

          {!modeNotifikasi && (
            <TouchableOpacity
              style={[styles.btnSimpanHeader, sedangSimpan && { opacity: 0.6 }]}
              onPress={jalankanSimpanManual}
              disabled={sedangSimpan}
            >
              <Text style={styles.btnSimpanHeaderText}>
                {sedangSimpan ? '⏳...' : '💾 Simpan'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.bellBtn}
            onPress={() => setModeNotifikasi(!modeNotifikasi)}
          >
            <Text style={styles.bellText}>🔔</Text>
            {totalNotif > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalNotif}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnClose}
            onPress={() => {
              if (modeNotifikasi) {
                setModeNotifikasi(false);
              } else {
                onTutupAdmin();
              }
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
          {[
            { id: 'CABANG', label: '🏪 Cabang', jmlMerah: 0 },
            { id: 'LIBUR', label: `📅 Libur${liburMenungguList.length > 0 ? ` (${liburMenungguList.length})` : ''}`, jmlMerah: 0 },
            {
              id: 'PERBAIKAN',
              label: '🛠️ Perbaikan',
              jmlMerah: (daftarPerbaikan || []).filter((p) => String(p.status || '').toUpperCase() !== 'SELESAI').length,
            },
            { id: 'RAPOR', label: '🏆 Rapor', jmlMerah: 0 },
            ...(isUtama ? [{ id: 'PENGATURAN', label: '⚙️ Pengaturan', jmlMerah: 0 }] : []),
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, tab === t.id && styles.tabBtnAktif]}
              onPress={() => {
                if (t.id === 'PENGATURAN' && !pengaturanTerbuka) {
                  setModalPinPengaturan(true);
                  return;
                }
                setTab(t.id);
                setDetailCabangAktif(false);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Text style={[styles.tabText, tab === t.id && styles.tabTextAktif]}>{t.label}</Text>
                {t.jmlMerah > 0 && (
                  <View style={{ backgroundColor: '#dc2626', borderRadius: 9, paddingHorizontal: 5, paddingVertical: 1 }}>
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: 'bold' }}>{t.jmlMerah}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {!modeNotifikasi && tab === 'CABANG' ? (
        <View style={[{ flex: 1 }, sembunyikanHeaderUtama && { paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 6 : 10 }]}>
          <PanelCabangAdmin
            daftarLokasi={daftarLokasi}
            daftarKaryawan={daftarKaryawan}
            riwayatAbsen={riwayatAbsen}
            daftarLibur={daftarLibur}
            waktuSekarang={waktuSekarang}
            onAturStatusCabangAdmin={pengaturanTerbuka ? onAturStatusCabangAdmin : null}
            onModeDetailCabang={setDetailCabangAktif}
          />
        </View>
      ) : !modeNotifikasi && tab === 'LIBUR' ? (
        <View style={{ flex: 1, paddingHorizontal: 14, paddingTop: 10 }}>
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
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {modeNotifikasi ? (
            <View>
              {totalNotif === 0 ? (
                <View style={styles.emptyNotifCard}>
                  <Text style={styles.emptyNotifTitle}>✅ Tidak Ada Pengajuan Baru</Text>
                  <Text style={styles.emptyNotifSub}>Semua pengajuan libur dan reset kunci absen karyawan sudah diproses.</Text>
                </View>
              ) : (
                <View>
                  {resetMenungguList.length > 0 && (
                    <View style={styles.notifSection}>
                      <Text style={styles.notifSecTitle}>🔄 Pengajuan Reset Kunci Absen ({resetMenungguList.length})</Text>
                      {resetMenungguList.map((r) => (
                        <View key={r.id} style={[styles.notifCard, { borderColor: '#c0392b' }]}>
                          <Text style={styles.notifCardTitle}>
                            {r.karyawan || r.karyawanNama || 'Karyawan'} • {r.namaLokasi || r.lokasiNama || '-'}
                          </Text>
                          <Text style={styles.notifCardSub}>
                            Minta Reset: {r.jenis} ({formatTanggalTampil(r.tanggal)})
                          </Text>
                          <View style={styles.notifBtnRow}>
                            <TouchableOpacity
                              style={[styles.notifAksiBtn, { backgroundColor: '#27ae60' }]}
                              onPress={() => onResetLogAbsen && onResetLogAbsen(r.id, r.karyawan || r.karyawanNama, true)}
                            >
                              <Text style={styles.notifAksiText}>✅ Setujui Reset (Buka Kunci)</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.notifAksiBtn, { backgroundColor: '#64748b' }]}
                              onPress={() => onTolakResetAbsen && onTolakResetAbsen(r.id)}
                            >
                              <Text style={styles.notifAksiText}>❌ Tolak</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {perbaikanAccList.length > 0 && (
                    <View style={styles.notifSection}>
                      <Text style={styles.notifSecTitle}>🛠️ Pengajuan Perbaikan Toko ({perbaikanAccList.length})</Text>
                      {perbaikanAccList.map((p) => (
                        <View key={p.id} style={[styles.notifCard, { borderColor: '#7c3aed' }]}>
                          <Text style={styles.notifCardTitle}>
                            🏪 {p.lokasiNama} • {p.judul}
                          </Text>
                          <Text style={styles.notifCardSub}>
                            Pelapor: {p.pelaporNama} • {formatTanggalTampil(p.tanggalLapor)}
                          </Text>
                          <View style={styles.notifBtnRow}>
                            {pengaturanTerbuka && (
                              <TouchableOpacity
                                style={[styles.notifAksiBtn, { backgroundColor: '#27ae60' }]}
                                onPress={() => onSimpanPerbaikan && onSimpanPerbaikan({ ...p, status: 'MENUNGGU' })}
                              >
                                <Text style={styles.notifAksiText}>✅ ACC Terbitkan</Text>
                              </TouchableOpacity>
                            )}
                            <TouchableOpacity
                              style={[styles.notifAksiBtn, { backgroundColor: '#8c6239' }]}
                              onPress={() => {
                                setModeNotifikasi(false);
                                setTab('PERBAIKAN');
                              }}
                            >
                              <Text style={styles.notifAksiText}>
                                {pengaturanTerbuka ? '🔗 Lihat / Gabung Tugas' : '👁️ Lihat di Perbaikan'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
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
                              {namaKry} ({l.namaLokasiAsal || l.namaLokasi || l.lokasiId || '-'}) — {isHapus ? 'Minta Batal Libur' : 'Ajukan Libur'}
                            </Text>
                            <Text style={styles.notifCardSub}>
                              Tanggal: {formatTanggalTampil(l.tanggalDiminta || l.tanggal)}
                            </Text>
                            <View style={styles.notifBtnRow}>
                              <TouchableOpacity
                                style={[styles.notifAksiBtn, { backgroundColor: '#27ae60' }]}
                                onPress={() => onResponLibur(l.id, isHapus ? 'HAPUS_PERMANEN' : 'DISETUJUI')}
                              >
                                <Text style={styles.notifAksiText}>✅ {isHapus ? 'Setujui Batal' : 'Setujui Libur'}</Text>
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
                </View>
              )}
            </View>
          ) : (
            <View>
              {tab === 'PERBAIKAN' && (
                <PanelPerbaikanToko
                  modeAdmin={true}
                  bolehKelolaAdmin={pengaturanTerbuka}
                  daftarLokasi={daftarLokasi}
                  daftarPerbaikan={daftarPerbaikan}
                  waktuSekarang={waktuSekarang}
                  onTambahPerbaikan={onSimpanPerbaikan}
                  onUpdatePerbaikan={pengaturanTerbuka ? onSimpanPerbaikan : null}
                  onHapusPerbaikan={pengaturanTerbuka ? onHapusPerbaikan : null}
                />
              )}
              {tab === 'RAPOR' && (
                <PanelRaporAdmin
                  daftarKaryawan={daftarKaryawan}
                  daftarLokasi={daftarLokasi}
                  riwayatAbsen={riwayatAbsen}
                  daftarLibur={daftarLibur}
                  daftarPerbaikan={daftarPerbaikan}
                  bobotPoin={bobotPoin}
                />
              )}
              {tab === 'PENGATURAN' && (
                <View>
                  <View style={styles.subBar}>
                    {Array.of(
                      { id: 'LOKASI', label: '📍 Lokasi' },
                      { id: 'KARYAWAN', label: '👥 Karyawan' },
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
                  {subPengaturan === 'SISTEM' && (
                    <PanelPengaturanAdmin
                      mode="SISTEM"
                      pinAdmin={pinAdmin}
                      onGantiPinAdmin={onGantiPinAdmin}
                      pinPengaturan={pinPengaturan}
                      onGantiPinPengaturan={onGantiPinPengaturan}
                      bobotPoin={bobotPoin}
                      onUpdateBobotPoin={onUpdateBobotPoin}
                      onUpdateLokasi={onUpdateLokasi}
                      onUpdateKaryawan={onUpdateKaryawan}
                      riwayatAbsen={riwayatAbsen}
                      daftarKaryawan={daftarKaryawan}
                      daftarLokasi={daftarLokasi}
                      daftarLibur={daftarLibur}
                    />
                  )}
                  {onResetSesiPerangkat && (
                    <TouchableOpacity
                      style={{ backgroundColor: '#fff1f2', borderWidth: 1, borderColor: '#fecdd3', padding: 12, borderRadius: 10, marginTop: 14, alignItems: 'center' }}
                      onPress={() =>
                        Alert.alert(
                          'Ganti Akun di HP Ini?',
                          'HP ini akan kembali ke layar Aktivasi Awal untuk mendaftarkan akun/PIN lain.',
                          [
                            { text: 'Batal', style: 'cancel' },
                            { text: 'Ya, Keluarkan', style: 'destructive', onPress: onResetSesiPerangkat },
                          ]
                        )
                      }
                    >
                      <Text style={{ color: '#be123c', fontWeight: 'bold', fontSize: 12 }}>
                        🔄 Keluar / Ganti Akun di HP Ini
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      <PinPadModal
        visible={modalPinPengaturan}
        judul="🔐 KUNCI PENGATURAN"
        subjudul="Masukkan 4 angka PIN Khusus Pengaturan"
        isAdminMode={true}
        onClose={() => setModalPinPengaturan(false)}
        onSubmitPin={(pinMasuk) => {
          if (String(pinMasuk).trim() !== String(pinPengaturan)) {
            Alert.alert('PIN Salah', 'PIN Khusus Pengaturan tidak sesuai.');
            return false;
          }
          setModalPinPengaturan(false);
          setPengaturanTerbuka(true);
          setTab('PENGATURAN');
          setDetailCabangAktif(false);
          return true;
        }}
      />

      <PinPadModal
        visible={!!aksiHapusSensitif}
        judul={aksiHapusSensitif?.judul || '🔐 KONFIRMASI HAPUS'}
        subjudul={aksiHapusSensitif?.subjudul || 'Masukkan 4 angka PIN Admin Utama'}
        isAdminMode={true}
        onClose={() => setAksiHapusSensitif(null)}
        onSubmitPin={(pinMasuk) => {
          if (String(pinMasuk).trim() !== String(pinPengaturan)) {
            Alert.alert('PIN Salah', 'Hanya PIN Admin Utama yang dapat menghapus cabang atau karyawan.');
            return false;
          }
          const jalankan = aksiHapusSensitif?.onKonfirmasi;
          setAksiHapusSensitif(null);
          if (jalankan) jalankan();
          return true;
        }}
      />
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
