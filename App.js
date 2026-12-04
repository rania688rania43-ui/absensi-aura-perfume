import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, Modal, Image,
  ScrollView, Alert, SafeAreaView, StatusBar, Platform, BackHandler, AppState
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import * as DocumentPicker from 'expo-document-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { DEFAULT_LOKASI, DEFAULT_KARYAWAN, PIN_ADMIN_DEFAULT } from './src/data/mockData';
import KaryawanScreen from './src/screens/KaryawanScreen';
import AdminScreen from './src/screens/AdminScreen';
import PinPadModal from './src/components/PinPadModal';
import { DEFAULT_BOBOT_POIN, formatJamBersih, evaluasiWaktuAbsen, normalisasiTanggalStr } from './src/utils/absenHelper';
import {
  tarikDataDariSheets,
  kirimSemuaKeSheets,
  kirimAbsenSajaKeSheets,
  kirimLiburSajaKeSheets,
  updateLogSingleKeSheets,
  hapusLogSingleKeSheets,
  simpanPengaturanAdminKeSheets,
  ambilJumlahAntreanOffline,
  simpanPerbaikanKeSheets,
  hapusPerbaikanKeSheets,
  kompresDanUploadFoto,
} from './src/utils/sheetsApi';
export default function App() {
  const [daftarLokasi, setDaftarLokasi] = useState(DEFAULT_LOKASI);
  const [daftarKaryawan, setDaftarKaryawan] = useState(DEFAULT_KARYAWAN);
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [daftarLibur, setDaftarLibur] = useState([]);
  const [daftarPerbaikan, setDaftarPerbaikan] = useState([]);
  const [pinAdmin, setPinAdmin] = useState(PIN_ADMIN_DEFAULT);
  const [pinPengaturan, setPinPengaturan] = useState('0000');
  const [bobotPoin, setBobotPoin] = useState(DEFAULT_BOBOT_POIN);
  const [waktuSekarang, setWaktuSekarang] = useState(new Date());
  const [sedangSyncData, setSedangSyncData] = useState(false);
  const [jumlahAntreanOffline, setJumlahAntreanOffline] = useState(0);

  const [deviceIdHp, setDeviceIdHp] = useState('');
  const [sesiPerangkat, setSesiPerangkat] = useState(null); // { tipe: 'KARYAWAN' | 'ADMIN', karyawanId?: string, nama?: string }
  const [siapCekSesi, setSiapCekSesi] = useState(false);
  const [modalAktivasiPin, setModalAktivasiPin] = useState(false);

  const [lokasiDipilih, setLokasiDipilih] = useState(null);
  const [lokasiPilihShift, setLokasiPilihShift] = useState(null);
  const [shiftTerpilihAwal, setShiftTerpilihAwal] = useState(1);
  const [karyawanAbsen, setKaryawanAbsen] = useState(null);
  const [modalAdmin, setModalAdmin] = useState(false);
  const [layarAdminAktif, setLayarAdminAktif] = useState(false);
  const [profilPopup, setProfilPopup] = useState(null);
  const [sedangUploadProfil, setSedangUploadProfil] = useState(false);
  const [kameraSelfieProfilKry, setKameraSelfieProfilKry] = useState(null);
  const [izinKameraProfil, mintaIzinKameraProfil] = useCameraPermissions();
  const kameraProfilRef = useRef(null);
  const sedangMenulisCloud = useRef(false);
  const adminAktifRef = useRef(false);

  const simpanUriProfilKeCloud = async (kryTarget, uriLokal) => {
    if (!kryTarget || !uriLokal || sedangUploadProfil) return;
    setSedangUploadProfil(true);
    try {
      const urlDrive = await kompresDanUploadFoto(uriLokal, `profil_${kryTarget.id}_${Date.now()}.jpg`);
      if (!urlDrive) throw new Error('Gagal upload');
      const listBaru = daftarKaryawan.map((k) =>
        String(k.id) === String(kryTarget.id) ? { ...k, fotoProfil: urlDrive } : k
      );
      setDaftarKaryawan(listBaru);
      await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(listBaru));
      setProfilPopup((prev) =>
        prev ? { ...prev, stafList: prev.stafList.map((s) => (String(s.id) === String(kryTarget.id) ? { ...s, fotoProfil: urlDrive } : s)) } : null
      );
      await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, listBaru, riwayatAbsen, daftarLibur));
      Alert.alert('Foto Profil Diperbarui ✅', `Foto profil ${kryTarget.nama} berhasil disimpan.`);
    } catch (e) {
      Alert.alert('Gagal Ganti Foto', 'Pastikan koneksi internet aktif atau coba gunakan tombol Selfie.');
    } finally {
      setSedangUploadProfil(false);
    }
  };

  const pilihGaleriProfil = async (kryTarget) => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const uriDipilih = res.assets.at(0)?.uri;
      if (!uriDipilih) return;
      await simpanUriProfilKeCloud(kryTarget, uriDipilih);
    } catch (e) {
      Alert.alert('Gagal Membuka Galeri', 'Coba gunakan tombol Selfie.');
    }
  };

  const bukaKameraSelfieProfil = async (kryTarget) => {
    if (!izinKameraProfil?.granted) {
      const izin = await mintaIzinKameraProfil();
      if (!izin?.granted) {
        Alert.alert('Izin Kamera Ditolak', 'Aktifkan izin kamera untuk mengambil foto selfie profil.');
        return;
      }
    }
    setKameraSelfieProfilKry(kryTarget);
  };

  const hapusFotoProfilKaryawan = (kryTarget) => {
    if (!kryTarget || sedangUploadProfil) return;
    Alert.alert(
      'Hapus Foto Profil?',
      `Yakin ingin menghapus foto profil ${kryTarget.nama}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            setSedangUploadProfil(true);
            try {
              const listBaru = daftarKaryawan.map((k) =>
                String(k.id) === String(kryTarget.id) ? { ...k, fotoProfil: '' } : k
              );
              setDaftarKaryawan(listBaru);
              await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(listBaru));
              setProfilPopup((prev) =>
                prev
                  ? {
                      ...prev,
                      stafList: prev.stafList.map((s) =>
                        String(s.id) === String(kryTarget.id) ? { ...s, fotoProfil: '' } : s
                      ),
                    }
                  : null
              );
              await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, listBaru, riwayatAbsen, daftarLibur));
              Alert.alert('Foto Dihapus ✅', `Foto profil ${kryTarget.nama} telah dihapus.`);
            } finally {
              setSedangUploadProfil(false);
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    adminAktifRef.current = layarAdminAktif;
  }, [layarAdminAktif]);

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000);
    muatDataLokal();
    cekUpdateOtomatis();

    const intervalSync = setInterval(() => {
      if (!sedangMenulisCloud.current && !adminAktifRef.current) {
        segarkanDataDariCloud(true);
      }
    }, 15000);

    const subAppState = AppState.addEventListener('change', (stateBerikut) => {
      if (stateBerikut === 'active') {
        cekUpdateOtomatis();
        if (!sedangMenulisCloud.current && !adminAktifRef.current) {
          segarkanDataDariCloud(true);
        }
      }
    });

    return () => {
      clearInterval(timer);
      clearInterval(intervalSync);
      subAppState.remove();
    };
  }, []);
  useEffect(() => {
    const tanganiTombolKembaliHp = () => {
      if (layarAdminAktif) return false;
      if (profilPopup) { setProfilPopup(null); return true; }
      if (modalAdmin) { setModalAdmin(false); return true; }
      if (karyawanAbsen) { setKaryawanAbsen(null); setLokasiDipilih(null); return true; }
      if (lokasiDipilih) { setLokasiDipilih(null); return true; }
      if (lokasiPilihShift) { setLokasiPilihShift(null); return true; }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', tanganiTombolKembaliHp);
    return () => sub.remove();
  }, [layarAdminAktif, profilPopup, modalAdmin, karyawanAbsen, lokasiDipilih, lokasiPilihShift]);

  const cekUpdateOtomatis = async () => {
    if (Platform.OS === 'web') return;
    try {
      const cek = await Updates.checkForUpdateAsync();
      if (cek.isAvailable) {
        const hasil = await Updates.fetchUpdateAsync();
        if (hasil?.isNew) {
          await Updates.reloadAsync();
        }
      }
    } catch (e) {}
  };

  const terapkanDataCloud = async (cloud) => {
    if (!cloud) return false;
    if (Array.isArray(cloud.lokasi) && cloud.lokasi.length > 0) {
      setDaftarLokasi(cloud.lokasi);
      await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(cloud.lokasi));
    }
    if (Array.isArray(cloud.karyawan) && cloud.karyawan.length > 0) {
      setDaftarKaryawan(cloud.karyawan);
      await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(cloud.karyawan));

      const sesiLokalRaw = await AsyncStorage.getItem('AURA_V3_SESI_PERANGKAT');
      const devIdLokal = await AsyncStorage.getItem('AURA_V3_DEVICE_ID');
      if (sesiLokalRaw) {
        try {
          const sesiObj = JSON.parse(sesiLokalRaw);
          if (sesiObj?.tipe === 'KARYAWAN' && sesiObj?.karyawanId) {
            const kryCloud = cloud.karyawan.find((k) => String(k.id) === String(sesiObj.karyawanId));
            const deviceCloud = String(kryCloud?.deviceId || '').trim();
            const tidakValid =
              !kryCloud ||
              String(kryCloud.status || '').toUpperCase() === 'RESIGN' ||
              (deviceCloud !== '' && deviceCloud !== 'BEBAS' && devIdLokal && deviceCloud !== devIdLokal);
            if (tidakValid) {
              await AsyncStorage.removeItem('AURA_V3_SESI_PERANGKAT');
              setSesiPerangkat(null);
              setKaryawanAbsen(null);
              setLokasiDipilih(null);
            }
          }
        } catch (e) {}
      }
    }
    if (Array.isArray(cloud.absen)) {
      const idCloudSet = new Set(cloud.absen.map((c) => String(c.id)));
      const batasBaruMs = Date.now() - 3 * 60 * 1000;
      const lokalBelumMasukCloud = (riwayatAbsen || []).filter((lokItem) => {
        if (idCloudSet.has(String(lokItem.id))) return false;
        const tsId = Number(String(lokItem.id || '').split('-').at(1)) || 0;
        return tsId > batasBaruMs;
      });
      const gabungAbsen = [...lokalBelumMasukCloud, ...cloud.absen];
      setRiwayatAbsen(gabungAbsen);
      await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(gabungAbsen));
    }
    if (Array.isArray(cloud.libur)) {
      setDaftarLibur(cloud.libur);
      await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(cloud.libur));
    }
    if (Array.isArray(cloud.perbaikan)) {
      setDaftarPerbaikan(cloud.perbaikan);
      await AsyncStorage.setItem('AURA_V3_PERBAIKAN', JSON.stringify(cloud.perbaikan));
    }
    if (cloud.pinAdmin && /^\d{4}$/.test(String(cloud.pinAdmin).trim())) {
      const pBaru = String(cloud.pinAdmin).trim();
      setPinAdmin(pBaru);
      await AsyncStorage.setItem('AURA_V3_PIN_ADMIN', pBaru);
    }
    if (cloud.pinPengaturan && /^\d{4}$/.test(String(cloud.pinPengaturan).trim())) {
      const pSetBaru = String(cloud.pinPengaturan).trim();
      setPinPengaturan(pSetBaru);
      await AsyncStorage.setItem('AURA_V3_PIN_PENGATURAN', pSetBaru);
    }
    if (cloud.bobotPoin && typeof cloud.bobotPoin === 'object') {
      setBobotPoin(cloud.bobotPoin);
      await AsyncStorage.setItem('AURA_V3_BOBOT_POIN', JSON.stringify(cloud.bobotPoin));
    }
    return true;
  };

  const segarkanDataDariCloud = async (modeDiam = false) => {
    if (sedangMenulisCloud.current) return;
    try {
      if (!modeDiam) setSedangSyncData(true);
      const cloud = await tarikDataDariSheets();
      const sisaAntrean = await ambilJumlahAntreanOffline();
      setJumlahAntreanOffline(sisaAntrean);
      const sukses = await terapkanDataCloud(cloud);
      if (!modeDiam) {
        setSedangSyncData(false);
        if (sukses) {
          Alert.alert('Data Tersinkron ✅', 'Data cabang, karyawan, absen & jadwal libur sudah diperbarui dari catatan Google.');
        } else {
          Alert.alert('Gagal Sinkron', 'Periksa sambungan internet lalu coba lagi.');
        }
      }
    } catch (e) {
      if (!modeDiam) {
        setSedangSyncData(false);
        Alert.alert('Gagal Sinkron', 'Periksa sambungan internet lalu coba lagi.');
      }
    }
  };
  const muatDataLokal = async () => {
    try {
      const sLok = await AsyncStorage.getItem('AURA_V3_LOKASI');
      const sKry = await AsyncStorage.getItem('AURA_V3_KARYAWAN');
      const sAbs = await AsyncStorage.getItem('AURA_V3_ABSEN');
      const sLbr = await AsyncStorage.getItem('AURA_V3_LIBUR');
      const sPrb = await AsyncStorage.getItem('AURA_V3_PERBAIKAN');
      let devId = await AsyncStorage.getItem('AURA_V3_DEVICE_ID');
      if (!devId) {
        devId = `DEV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
        await AsyncStorage.setItem('AURA_V3_DEVICE_ID', devId);
      }
      setDeviceIdHp(devId);

      const sSesi = await AsyncStorage.getItem('AURA_V3_SESI_PERANGKAT');
      if (sSesi) {
        try { setSesiPerangkat(JSON.parse(sSesi)); } catch (e) {}
      }
      setSiapCekSesi(true);

      const sPin = await AsyncStorage.getItem('AURA_V3_PIN_ADMIN');
      const sPinSet = await AsyncStorage.getItem('AURA_V3_PIN_PENGATURAN');
      const sBobot = await AsyncStorage.getItem('AURA_V3_BOBOT_POIN');
      if (sLok) setDaftarLokasi(JSON.parse(sLok));
      if (sKry) setDaftarKaryawan(JSON.parse(sKry));
      if (sAbs) setRiwayatAbsen(JSON.parse(sAbs));
      if (sLbr) setDaftarLibur(JSON.parse(sLbr));
      if (sPrb) setDaftarPerbaikan(JSON.parse(sPrb));
      if (sPin) setPinAdmin(sPin);
      if (sPinSet) setPinPengaturan(sPinSet);
      if (sBobot) setBobotPoin(JSON.parse(sBobot));

      const cloud = await tarikDataDariSheets();
      await terapkanDataCloud(cloud);
    } catch (e) {
      setSiapCekSesi(true);
    }
  };
  const kirimDenganKunci = async (fnKirim) => {
    sedangMenulisCloud.current = true;
    try {
      return await fnKirim();
    } finally {
      setTimeout(() => {
        sedangMenulisCloud.current = false;
      }, 5000);
    }
  };

  const updateLokasi = async (list, cabangDiedit = null) => {
    setDaftarLokasi(list);
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(list));

    if (cabangDiedit) {
      const skr = new Date();
      const prefixBulan = `${skr.getFullYear()}-${String(skr.getMonth() + 1).padStart(2, '0')}`;
      const logDiubahList = [];
      const absenTerkoreksi = riwayatAbsen.map((r) => {
        const cocokLok =
          String(r.lokasiId) === String(cabangDiedit.id) ||
          String(r.namaLokasi || r.lokasiNama) === String(cabangDiedit.nama);
        if (!cocokLok || !normalisasiTanggalStr(r.tanggal).startsWith(prefixBulan)) return r;
        if (r.dikoreksiAdmin || String(r.statusRadius || '').toUpperCase().includes('DIATUR ADMIN')) return r;

        const shiftLog = Number(r.shift || 1);
        const jBuka = shiftLog === 2
          ? formatJamBersih(cabangDiedit.jamBuka2, '13:00')
          : formatJamBersih(cabangDiedit.jamBuka1, '10:00');
        const jTutup = shiftLog === 2
          ? formatJamBersih(cabangDiedit.jamTutup2, '22:00')
          : formatJamBersih(cabangDiedit.jamTutup1, '22:00');
        const jamLog = formatJamBersih(r.jamServer || r.jam, '10:00');
        const hasilEval = evaluasiWaktuAbsen(r.jenis, jamLog, jBuka, jTutup, Number(cabangDiedit.toleransiTelat) || 0);
        if (hasilEval.telatMenit !== (Number(r.telatMenit) || 0) || hasilEval.statusTelat !== r.statusTelat) {
          const baru = { ...r, telatMenit: hasilEval.telatMenit, statusTelat: hasilEval.statusTelat };
          logDiubahList.push(baru);
          return baru;
        }
        return r;
      });
      if (logDiubahList.length > 0) {
        setRiwayatAbsen(absenTerkoreksi);
        await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(absenTerkoreksi));
        for (const itemLog of logDiubahList) {
          await updateLogSingleKeSheets(itemLog);
        }
      }
    }

    await kirimDenganKunci(() => kirimSemuaKeSheets(list, daftarKaryawan, riwayatAbsen, daftarLibur));
  };
  const updateKaryawan = async (list) => {
    setDaftarKaryawan(list);
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(list));
    await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, list, riwayatAbsen, daftarLibur));
  };

  const updateBobotPoin = async (bobotBaru) => {
    setBobotPoin(bobotBaru);
    await AsyncStorage.setItem('AURA_V3_BOBOT_POIN', JSON.stringify(bobotBaru));
    await kirimDenganKunci(() => simpanPengaturanAdminKeSheets(undefined, undefined, bobotBaru));
  };

  const [tiketPerbaikanAktif, setTiketPerbaikanAktif] = useState(null);

  const simpanAtauUpdatePerbaikan = async (itemPrb) => {
    const ada = daftarPerbaikan.some((p) => String(p.id) === String(itemPrb.id));
    const updated = ada
      ? daftarPerbaikan.map((p) => (String(p.id) === String(itemPrb.id) ? itemPrb : p))
      : [itemPrb, ...daftarPerbaikan];
    setDaftarPerbaikan(updated);
    await AsyncStorage.setItem('AURA_V3_PERBAIKAN', JSON.stringify(updated));
    kirimDenganKunci(async () => {
      const res = await simpanPerbaikanKeSheets(itemPrb);
      if (res && res.sukses && res.data) {
        setDaftarPerbaikan((prev) =>
          prev.map((x) => (String(x.id) === String(res.data.id) ? res.data : x))
        );
      }
    });
  };

  const hapusPerbaikan = async (idPrb) => {
    const updated = daftarPerbaikan.filter((p) => String(p.id) !== String(idPrb));
    setDaftarPerbaikan(updated);
    await AsyncStorage.setItem('AURA_V3_PERBAIKAN', JSON.stringify(updated));
    await kirimDenganKunci(() => hapusPerbaikanKeSheets(idPrb));
  };

  const kerjakanPerbaikanDariKaryawan = (tiket) => {
    const lokTujuan = daftarLokasi.find(
      (l) => String(l.id) === String(tiket.lokasiId) || String(l.nama) === String(tiket.lokasiNama)
    );
    if (!lokTujuan) {
      Alert.alert('Cabang Tidak Ditemukan', 'Cabang pada laporan perbaikan ini tidak tersedia.');
      return;
    }
    setTiketPerbaikanAktif(tiket);
    setShiftTerpilihAwal(1);
    setLokasiDipilih(lokTujuan);
  };

  const tambahLogAbsen = async (logBaru) => {
    const updated = [logBaru, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimAbsenSajaKeSheets(logBaru));
    const sisaAntrean = await ambilJumlahAntreanOffline();
    setJumlahAntreanOffline(sisaAntrean);
  };

  const ajukanBanyakLiburBaru = async (listReqBaru) => {
    const updated = [...listReqBaru, ...daftarLibur];
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimLiburSajaKeSheets(updated));
  };

  const responLiburAdmin = async (idLibur, statusBaru) => {
    const updated = statusBaru === 'HAPUS_PERMANEN'
      ? daftarLibur.filter((l) => l.id !== idLibur)
      : daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: statusBaru } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimLiburSajaKeSheets(updated));
  };

  const ajukanHapusLiburKaryawan = async (idLibur) => {
    const updated = daftarLibur.map((l) => (l.id === idLibur ? { ...l, status: 'AJUKAN HAPUS' } : l));
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimLiburSajaKeSheets(updated));
    Alert.alert('Terkirim', 'Permintaan pembatalan jadwal libur telah dikirim ke Admin.');
  };

  const tambahLiburLangsungAdmin = async (kry, lok, tglBakuAtauList) => {
    const daftarTgl = Array.isArray(tglBakuAtauList) ? tglBakuAtauList : [tglBakuAtauList];
    const itemBaruList = daftarTgl.map((tglBaku, idx) => {
      const d = new Date(`${tglBaku}T12:00:00`);
      const bulanTahunStr = !isNaN(d.getTime())
        ? d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
        : '';
      return {
        id: `LBR-ADM-${Date.now()}-${idx}`,
        karyawanId: kry.id,
        karyawanNama: kry.nama,
        namaKaryawan: kry.nama,
        lokasiId: kry.lokasiId || '',
        namaLokasiAsal: lok?.nama || kry.lokasiId || '-',
        tanggalDiminta: tglBaku,
        alasan: 'Diatur Admin',
        bulanTahun: bulanTahunStr,
        status: 'DISETUJUI',
      };
    });
    const updated = [...itemBaruList, ...daftarLibur];
    setDaftarLibur(updated);
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimLiburSajaKeSheets(updated));
    Alert.alert('Tersimpan ✅', `${itemBaruList.length} jadwal libur ${kry.nama} berhasil ditambahkan.`);
  };
  const ajukanResetAbsenKaryawan = async (idLog) => {
    let itemDiubah = null;
    const updated = riwayatAbsen.map((r) => {
      if (r.id === idLog) {
        itemDiubah = { ...r, statusReset: 'AJUKAN_RESET' };
        return itemDiubah;
      }
      return r;
    });
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    if (itemDiubah) await kirimDenganKunci(() => updateLogSingleKeSheets(itemDiubah));
    Alert.alert('Terkirim 🔔', 'Permintaan reset kunci absen sudah dicatat.');
  };

  const resetLogAbsenAdmin = async (idLog, namaKry) => {
    const updated = riwayatAbsen.filter((r) => r.id !== idLog);
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    await kirimDenganKunci(() => hapusLogSingleKeSheets(idLog));
    Alert.alert('Kunci Absen Dibuka ✅', `Catatan absen ${namaKry || 'karyawan'} dihapus sehingga bisa foto ulang.`);
  };

  const tolakResetAbsenAdmin = async (idLog) => {
    let itemDiubah = null;
    const updated = riwayatAbsen.map((r) => {
      if (r.id === idLog) {
        itemDiubah = { ...r, statusReset: '' };
        return itemDiubah;
      }
      return r;
    });
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    if (itemDiubah) await kirimDenganKunci(() => updateLogSingleKeSheets(itemDiubah));
  };

  const aturStatusCabangAdmin = async ({
    lok,
    tanggal,
    jenisSesi,
    shift = 1,
    kodeStatus,
    logEksisting,
    karyawanBertugas,
    jenisDinas = 'RENOVASI',
    catatanSusulan = '',
  }) => {
    if (kodeStatus === 'DINAS_SUSULAN' && karyawanBertugas) {
      const labelDinas =
        jenisDinas === 'BANTUAN'
          ? 'DINAS: BANTUAN TOKO'
          : jenisDinas === 'CEK_STOK'
          ? 'DINAS: CEK STOK'
          : 'DINAS: RENOVASI';
      const ketDinas =
        jenisDinas === 'BANTUAN'
          ? 'Mode Bantuan Toko (Susulan Admin)'
          : jenisDinas === 'CEK_STOK'
          ? 'Mode Cek Stok (Susulan Admin)'
          : 'Mode Renovasi (Susulan Admin)';
      const logDinasBaru = {
        id: `ADM-DNS-${Date.now()}`,
        jenis: 'BUKA TOKO',
        tanggal,
        jam: formatJamBersih(lok.jamBuka1 || lok.jamBuka, '10:00'),
        jamJadwalBuka: formatJamBersih(lok.jamBuka1 || lok.jamBuka, '10:00'),
        jamJadwalTutup: formatJamBersih(lok.jamTutup2 || lok.jamTutup1 || lok.jamTutup, '22:00'),
        jarakMeter: 0,
        lokasiId: lok.id,
        lokasiNama: lok.nama,
        namaLokasi: lok.nama,
        karyawanId: karyawanBertugas.id,
        karyawanNama: karyawanBertugas.nama,
        karyawan: karyawanBertugas.nama,
        shift: 1,
        modeRenovasi: true,
        telatMenit: 0,
        statusTelat: labelDinas,
        statusRadius: `${labelDinas} (Susulan Admin)`,
        keterangan: catatanSusulan ? `${ketDinas} • ${catatanSusulan}` : ketDinas,
        dikoreksiAdmin: true,
      };
      const updated = [logDinasBaru, ...riwayatAbsen];
      setRiwayatAbsen(updated);
      await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
      await kirimDenganKunci(() => kirimAbsenSajaKeSheets(logDinasBaru));
      Alert.alert('Tugas Lapangan Tercatat ✅', `${karyawanBertugas.nama} (${labelDinas}) berhasil ditambahkan.`);
      return;
    }

    if (kodeStatus === 'BATAL') {
      if (!logEksisting) return;
      const updated = riwayatAbsen.filter((r) => r.id !== logEksisting.id);
      setRiwayatAbsen(updated);
      await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
      await kirimDenganKunci(() => hapusLogSingleKeSheets(logEksisting.id));
      return;
    }

    const isBuka = jenisSesi === 'BUKA';
    const jenisAbsen = isBuka
      ? (lok.tipe === 'KANTOR' ? 'MASUK KANTOR' : 'BUKA TOKO')
      : (lok.tipe === 'KANTOR' ? 'PULANG KANTOR' : 'CLOSING TOKO');

    let statusTelatBaru = 'TEPAT WAKTU';
    let telatMenitBaru = 0;
    let dikoreksi = true;
    if (isBuka) {
      if (kodeStatus === 'NORMAL') {
        statusTelatBaru = 'TEPAT WAKTU';
        telatMenitBaru = 0;
        dikoreksi = true;
      } else if (kodeStatus === 'TELAT') {
        statusTelatBaru = 'TERLAMBAT (DIATUR ADMIN)';
        telatMenitBaru = Math.max(15, Number(logEksisting?.telatMenit) || 15);
        dikoreksi = false;
      } else if (kodeStatus === 'TIDAK_HADIR') {
        statusTelatBaru = 'TIDAK HADIR';
        telatMenitBaru = 0;
        dikoreksi = false;
      } else if (kodeStatus === 'TOKO_LIBUR') {
        statusTelatBaru = 'TOKO LIBUR';
        telatMenitBaru = 0;
        dikoreksi = true;
      }
    } else {
      if (kodeStatus === 'NORMAL') {
        statusTelatBaru = 'CLOSING NORMAL';
        dikoreksi = true;
      } else if (kodeStatus === 'TUTUP_CEPAT') {
        statusTelatBaru = 'PULANG AWAL (DIATUR ADMIN)';
        dikoreksi = false;
      } else if (kodeStatus === 'TIDAK_CLOSING') {
        statusTelatBaru = 'TIDAK CLOSING';
        dikoreksi = false;
      } else if (kodeStatus === 'TOKO_LIBUR') {
        statusTelatBaru = 'TOKO LIBUR';
        dikoreksi = true;
      }
    }

    const isTidakMasuk =
      kodeStatus === 'TIDAK_HADIR' || kodeStatus === 'TIDAK_CLOSING' || kodeStatus === 'TOKO_LIBUR';
    const kryFinal = isTidakMasuk ? null : (karyawanBertugas || null);

    if (logEksisting) {
      let itemUbah = null;
      const updated = riwayatAbsen.map((r) => {
        if (r.id === logEksisting.id) {
          itemUbah = {
            ...r,
            karyawanId: isTidakMasuk ? 'ADMIN-TIDAK-HADIR' : (kryFinal ? kryFinal.id : r.karyawanId),
            karyawan: isTidakMasuk ? 'Tidak Hadir' : (kryFinal ? kryFinal.nama : r.karyawan),
            karyawanNama: isTidakMasuk ? 'Tidak Hadir' : (kryFinal ? kryFinal.nama : r.karyawanNama),
            telatMenit: telatMenitBaru,
            statusTelat: statusTelatBaru,
            dikoreksiAdmin: dikoreksi,
          };
          return itemUbah;
        }
        return r;
      });
      setRiwayatAbsen(updated);
      await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
      if (itemUbah) {
        await kirimDenganKunci(() => updateLogSingleKeSheets(itemUbah));
      }
      return;
    }

    const d = new Date(`${tanggal}T12:00:00`);
    const bulanTahunStr = !isNaN(d.getTime())
      ? d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
      : '';
    const logBaru = {
      id: 'LOG-ADM-' + Date.now(),
      karyawanId: kryFinal ? kryFinal.id : 'ADMIN-TIDAK-HADIR',
      karyawan: kryFinal ? kryFinal.nama : 'Tidak Hadir',
      karyawanNama: kryFinal ? kryFinal.nama : 'Tidak Hadir',
      roleKaryawan: 'TETAP',
      lokasiId: lok.id,
      namaLokasi: lok.nama,
      jenis: jenisAbsen,
      shift: Number(shift) || 1,
      tanggal,
      bulanTahun: bulanTahunStr,
      jam: isBuka
        ? (Number(shift) === 2 ? formatJamBersih(lok.jamBuka2, '13:00') : formatJamBersih(lok.jamBuka1, '10:00'))
        : (Number(shift) === 2 ? formatJamBersih(lok.jamTutup2, '22:00') : formatJamBersih(lok.jamTutup1, '22:00')),
      telatMenit: telatMenitBaru,
      statusTelat: statusTelatBaru,
      statusRadius: 'DIATUR ADMIN',
      dikoreksiAdmin: dikoreksi,
    };
    const updated = [logBaru, ...riwayatAbsen];
    setRiwayatAbsen(updated);
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(updated));
    await kirimDenganKunci(() => kirimAbsenSajaKeSheets(logBaru));
  };

  const verifikasiPinAbsen = (pinMasuk) => {
    const cocok = daftarKaryawan.find((k) => String(k.pin) === String(pinMasuk).trim());
    if (!cocok) {
      Alert.alert('PIN Tidak Dikenal', 'Pastikan Anda memasukkan 4 angka PIN pribadi.');
      return false;
    }
    if (cocok.status === 'RESIGN') {
      Alert.alert('Akses Ditolak', 'Akun karyawan ini sudah dinonaktifkan.');
      return false;
    }
    setKaryawanAbsen(cocok);
    return true;
  };

  const [roleAdminAktif, setRoleAdminAktif] = useState('STAF');

  const verifikasiPinAdmin = (pinMasuk) => {
    const pinClean = String(pinMasuk).trim();
    if (pinClean === String(pinPengaturan)) {
      setRoleAdminAktif('UTAMA');
      const sesiUtama = { tipe: 'ADMIN_UTAMA', nama: 'Admin Utama' };
      setSesiPerangkat(sesiUtama);
      AsyncStorage.setItem('AURA_V3_SESI_PERANGKAT', JSON.stringify(sesiUtama));
      setModalAdmin(false);
      setLayarAdminAktif(true);
      return true;
    }
    if (pinClean === String(pinAdmin)) {
      setRoleAdminAktif('STAF');
      setModalAdmin(false);
      setLayarAdminAktif(true);
      return true;
    }
    Alert.alert('PIN Salah', 'Masukkan PIN Admin Staf atau PIN Admin Utama.');
    return false;
  };

  const verifikasiAktivasiPerangkat = async (pinMasuk) => {
    const pinClean = String(pinMasuk).trim();
    if (pinClean === String(pinPengaturan)) {
      const sesiUtama = { tipe: 'ADMIN_UTAMA', nama: 'Admin Utama' };
      setSesiPerangkat(sesiUtama);
      AsyncStorage.setItem('AURA_V3_SESI_PERANGKAT', JSON.stringify(sesiUtama));
      setModalAktivasiPin(false);
      return true;
    }
    if (pinClean === String(pinAdmin)) {
      const sesiStaf = { tipe: 'ADMIN_STAF', nama: 'Admin Staf' };
      setSesiPerangkat(sesiStaf);
      AsyncStorage.setItem('AURA_V3_SESI_PERANGKAT', JSON.stringify(sesiStaf));
      setModalAktivasiPin(false);
      return true;
    }
    let listKryCek = daftarKaryawan;
    try {
      const cloudFresh = await tarikDataDariSheets();
      if (cloudFresh && Array.isArray(cloudFresh.karyawan) && cloudFresh.karyawan.length > 0) {
        listKryCek = cloudFresh.karyawan;
        await terapkanDataCloud(cloudFresh);
      }
    } catch (e) {}
    const cocok = listKryCek.find((k) => String(k.pin) === pinClean);
    if (!cocok) {
      Alert.alert('PIN Tidak Dikenal', 'Masukkan 4 angka PIN pribadi Anda yang terdaftar di Admin.');
      return false;
    }
    if (String(cocok.status || '').toUpperCase() === 'RESIGN') {
      Alert.alert('Akses Ditolak', 'Akun karyawan ini sudah dinonaktifkan (Resign).');
      return false;
    }
    const devTersimpan = String(cocok.deviceId || '').trim();
    if (devTersimpan !== '' && devTersimpan !== 'BEBAS' && devTersimpan !== deviceIdHp) {
      Alert.alert(
        'Perangkat Terkunci 🔒',
        `Akun ${cocok.nama} sudah aktif di HP lain. Hubungi Admin Pusat jika Anda ganti HP atau HP hilang.`
      );
      return false;
    }
    if (devTersimpan === '') {
      const listBaru = daftarKaryawan.map((k) =>
        String(k.id) === String(cocok.id) ? { ...k, deviceId: deviceIdHp } : k
      );
      setDaftarKaryawan(listBaru);
      AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(listBaru));
      kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, listBaru, riwayatAbsen, daftarLibur));
    }
    const sesiKry = { tipe: 'KARYAWAN', karyawanId: String(cocok.id), nama: cocok.nama };
    setSesiPerangkat(sesiKry);
    AsyncStorage.setItem('AURA_V3_SESI_PERANGKAT', JSON.stringify(sesiKry));
    setModalAktivasiPin(false);
    Alert.alert('Aktivasi Berhasil ✅', `Selamat datang, ${cocok.nama}! Perangkat ini sekarang terhubung ke akun Anda.`);
    return true;
  };

  const simpanDanUpdateSemua = async () => {
    await AsyncStorage.setItem('AURA_V3_LOKASI', JSON.stringify(daftarLokasi));
    await AsyncStorage.setItem('AURA_V3_KARYAWAN', JSON.stringify(daftarKaryawan));
    await AsyncStorage.setItem('AURA_V3_ABSEN', JSON.stringify(riwayatAbsen));
    await AsyncStorage.setItem('AURA_V3_LIBUR', JSON.stringify(daftarLibur));
    return await kirimDenganKunci(() => kirimSemuaKeSheets(daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur));
  };

  if (siapCekSesi && !sesiPerangkat) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', padding: 20 }]}>
        <StatusBar barStyle="light-content" backgroundColor="#8c6239" />
        <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 22, elevation: 5, borderWidth: 1, borderColor: '#e5dcd2' }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#8c6239', textAlign: 'center' }}>
            🔐 AURA PERFUME
          </Text>
          <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#2c2520', textAlign: 'center', marginTop: 4, marginBottom: 14 }}>
            Aktivasi Perangkat Karyawan
          </Text>

          <View style={{ backgroundColor: '#faf6f0', borderRadius: 12, padding: 14, borderLeftWidth: 4, borderLeftColor: '#8c6239', marginBottom: 16 }}>
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#2c2520', marginBottom: 6 }}>
              📢 Pemberitahuan Keamanan Sistem:
            </Text>
            <Text style={{ fontSize: 12, color: '#475569', lineHeight: 18 }}>
              • Masukkan <Text style={{ fontWeight: 'bold' }}>4 angka PIN pribadi Anda</Text> untuk mendaftarkan HP ini (cukup <Text style={{ fontWeight: 'bold' }}>1 kali saja</Text>).{'\n'}
              • Demi keamanan data toko, <Text style={{ fontWeight: 'bold' }}>1 akun hanya aktif di 1 HP pribadi</Text>.{'\n'}
              • Jika Anda ganti HP atau HP hilang, segera hubungi <Text style={{ fontWeight: 'bold' }}>Admin Pusat</Text> untuk reset perangkat.
            </Text>
          </View>

          <TouchableOpacity
            style={{ backgroundColor: '#8c6239', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginBottom: 10 }}
            onPress={() => setModalAktivasiPin(true)}
          >
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>🔑 Aktivasi & Masuk Sekarang</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{ backgroundColor: '#f3e5d8', paddingVertical: 11, borderRadius: 12, alignItems: 'center' }}
            disabled={sedangSyncData}
            onPress={() => segarkanDataDariCloud(false)}
          >
            <Text style={{ color: '#8c6239', fontWeight: 'bold', fontSize: 12 }}>
              {sedangSyncData ? '⏳ Menyegarkan Data...' : '🔄 Segarkan Data dari Server'}
            </Text>
          </TouchableOpacity>
        </View>

        <PinPadModal
          visible={modalAktivasiPin}
          judul="🔐 AKTIVASI PERANGKAT"
          subjudul="Masukkan 4 angka PIN Karyawan Anda"
          onClose={() => setModalAktivasiPin(false)}
          onSubmitPin={verifikasiAktivasiPerangkat}
        />
      </SafeAreaView>
    );
  }

  if (layarAdminAktif) {
    return (
      <AdminScreen
        roleAdmin={roleAdminAktif}
        onResetSesiPerangkat={async () => {
          await AsyncStorage.removeItem('AURA_V3_SESI_PERANGKAT');
          setSesiPerangkat(null);
          setLayarAdminAktif(false);
        }}
        daftarLokasi={daftarLokasi}
        daftarKaryawan={daftarKaryawan}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        daftarPerbaikan={daftarPerbaikan}
        onSimpanPerbaikan={simpanAtauUpdatePerbaikan}
        onHapusPerbaikan={hapusPerbaikan}
        pinAdmin={pinAdmin}
        pinPengaturan={pinPengaturan}
        bobotPoin={bobotPoin}
        waktuSekarang={waktuSekarang}
        onUpdateLokasi={updateLokasi}
        onUpdateKaryawan={updateKaryawan}
        onResponLibur={responLiburAdmin}
        onTambahLiburAdmin={tambahLiburLangsungAdmin}
        onAturStatusCabangAdmin={aturStatusCabangAdmin}
        onResetLogAbsen={resetLogAbsenAdmin}
        onTolakResetAbsen={tolakResetAbsenAdmin}
        onUpdateBobotPoin={updateBobotPoin}
        onGantiPinAdmin={async (p) => {
          setPinAdmin(p);
          await AsyncStorage.setItem('AURA_V3_PIN_ADMIN', p);
          await kirimDenganKunci(() => simpanPengaturanAdminKeSheets(p));
        }}
        onGantiPinPengaturan={async (pSet) => {
          setPinPengaturan(pSet);
          await AsyncStorage.setItem('AURA_V3_PIN_PENGATURAN', pSet);
          await kirimDenganKunci(() => simpanPengaturanAdminKeSheets(undefined, undefined, undefined, pSet));
        }}
        onSimpanSemuaAdmin={simpanDanUpdateSemua}
        onTutupAdmin={() => setLayarAdminAktif(false)}
      />
    );
  }

  if (lokasiDipilih && karyawanAbsen) {
    const lokasiBersih = {
      ...lokasiDipilih,
      jamBuka1: formatJamBersih(lokasiDipilih.jamBuka1, '10:00'),
      jamTutup1: formatJamBersih(lokasiDipilih.jamTutup1, '22:00'),
      jamBuka2: formatJamBersih(lokasiDipilih.jamBuka2, '13:00'),
      jamTutup2: formatJamBersih(lokasiDipilih.jamTutup2, '22:00'),
    };
    return (
      <KaryawanScreen
        karyawan={karyawanAbsen}
        lokasiAktif={lokasiBersih}
        shiftAwal={shiftTerpilihAwal}
        daftarLokasi={daftarLokasi}
        daftarKaryawan={daftarKaryawan}
        riwayatAbsen={riwayatAbsen}
        daftarLibur={daftarLibur}
        daftarPerbaikan={daftarPerbaikan}
        tiketPerbaikanAktif={tiketPerbaikanAktif}
        onSimpanPerbaikan={simpanAtauUpdatePerbaikan}
        onKerjakanPerbaikan={kerjakanPerbaikanDariKaryawan}
        bobotPoin={bobotPoin}
        waktuSekarang={waktuSekarang}
        jumlahAntreanOffline={jumlahAntreanOffline}
        onTambahAbsen={tambahLogAbsen}
        onAjukanResetAbsen={ajukanResetAbsenKaryawan}
        onAjukanBanyakLibur={ajukanBanyakLiburBaru}
        onAjukanHapusLibur={ajukanHapusLiburKaryawan}
        onKembali={() => { setKaryawanAbsen(null); setLokasiDipilih(null); setShiftTerpilihAwal(1); setTiketPerbaikanAktif(null); }}
      />
    );
  }

  const labelShiftJudul =
    shiftTerpilihAwal === '1_LEMBUR'
      ? ' • Shift 1 + Lembur'
      : Number(lokasiDipilih?.jumlahShift) === 2
      ? ` • Shift ${shiftTerpilihAwal}`
      : '';
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#8c6239" />
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>AURA PERFUME</Text>
          <Text style={styles.topSub}>Pilih Cabang Toko untuk Masuk</Text>
        </View>
        <TouchableOpacity style={styles.btnSyncHeader} onPress={() => segarkanDataDariCloud(false)} disabled={sedangSyncData}>
          <Text style={styles.btnUpdateHeaderText}>{sedangSyncData ? '⏳' : '🔄 Data'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnAdminHeader}
          onPress={() => {
            if (sesiPerangkat?.tipe === 'ADMIN_UTAMA') {
              setRoleAdminAktif('UTAMA');
              setLayarAdminAktif(true);
            } else if (sesiPerangkat?.tipe === 'ADMIN_STAF') {
              setRoleAdminAktif('STAF');
              setLayarAdminAktif(true);
            } else {
              setModalAdmin(true);
            }
          }}
        >
          <Text style={styles.btnAdminHeaderText}>
            {sesiPerangkat?.tipe === 'ADMIN_UTAMA'
              ? '👑 Admin'
              : sesiPerangkat?.tipe === 'ADMIN_STAF'
              ? '👤 Admin'
              : '⚙️ Admin'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.gridContainer}>
        {[...daftarLokasi]
          .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { numeric: true }))
          .map((lok) => {
          const isKantor = lok.tipe === 'KANTOR';
          const buka = formatJamBersih(lok.jamBuka1, '10:00');
          const tutup = formatJamBersih(
            Number(lok.jumlahShift) === 2 ? (lok.jamTutup2 || lok.jamTutup1) : lok.jamTutup1,
            '22:00'
          );
          const prbAktifLok = (daftarPerbaikan || []).filter((p) => {
            const st = String(p.status || '').toUpperCase();
            if (st !== 'MENUNGGU' && st !== 'DIKERJAKAN') return false;
            return String(p.lokasiId) === String(lok.id) || String(p.lokasiNama) === String(lok.nama);
          });
          const adaSedangDikerjakan = prbAktifLok.some(
            (p) => String(p.status || '').toUpperCase() === 'DIKERJAKAN'
          );

          const tglSkrStr = `${waktuSekarang.getFullYear()}-${String(waktuSekarang.getMonth() + 1).padStart(2, '0')}-${String(waktuSekarang.getDate()).padStart(2, '0')}`;
          const jamSkrStr = waktuSekarang.toTimeString().slice(0, 5);
          const logHariIniLok = (riwayatAbsen || []).filter(
            (r) =>
              (String(r.lokasiId) === String(lok.id) || String(r.namaLokasi || r.lokasiNama) === String(lok.nama)) &&
              normalisasiTanggalStr(r.tanggal) === tglSkrStr &&
              (isKantor || !r.modeRenovasi)
          );
          const isDuaShiftDepan = Number(lok.jumlahShift) === 2;
          const isLemburDepan = isDuaShiftDepan && logHariIniLok.some(
            (r) => r.isShiftLembur || String(r.keterangan || '').toUpperCase().includes('SHIFT 1 + LEMBUR')
          );
          const liburNasionalHariIni = (daftarLibur || []).some(
            (l) => String(l.karyawanId) === 'SEMUA_TOKO' && l.status === 'DISETUJUI' && normalisasiTanggalStr(l.tanggalDiminta || l.tanggal) === tglSkrStr
          );

          const hitungLampuDepan = (shiftNum, modeLemburFull = false) => {
            const logS = modeLemburFull || !isDuaShiftDepan
              ? logHariIniLok
              : logHariIniLok.filter((r) => Number(r.shift || 1) === Number(shiftNum));
            const logB = logS.find((r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR');
            const logT = [...logS].reverse().find((r) => r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR');
            const jBuka = shiftNum === 2 && !modeLemburFull ? formatJamBersih(lok.jamBuka2, '13:00') : formatJamBersih(lok.jamBuka1, '10:00');
            const jTutup = shiftNum === 2 || modeLemburFull ? formatJamBersih(lok.jamTutup2, '22:00') : formatJamBersih(lok.jamTutup1, '22:00');
            const isLiburS =
              liburNasionalHariIni ||
              String(logB?.statusTelat || '').toUpperCase().includes('TOKO LIBUR') ||
              String(logT?.statusTelat || '').toUpperCase().includes('TOKO LIBUR');

            let openColor = '#95a5a6';
            let jamOpen = '--:--';
            if (isLiburS) {
              openColor = '#2980b9';
              jamOpen = 'Libur';
            } else if (logB) {
              if (String(logB.statusTelat || '').toUpperCase().includes('TIDAK HADIR')) {
                openColor = '#c0392b';
              } else {
                jamOpen = formatJamBersih(logB.jamServer || logB.jam, '--:--');
                openColor = (Number(logB.telatMenit) || 0) > 0 && !logB.dikoreksiAdmin ? '#f39c12' : '#27ae60';
              }
            } else if (!isKantor && jamSkrStr > jBuka) {
              openColor = '#c0392b';
            }

            let closeColor = '#95a5a6';
            let jamClose = isKantor ? 'Auto' : '--:--';
            if (isLiburS) {
              closeColor = '#2980b9';
              jamClose = 'Libur';
            } else if (logT) {
              if (String(logT.statusTelat || '').toUpperCase().includes('TIDAK CLOSING')) {
                closeColor = '#c0392b';
              } else {
                jamClose = formatJamBersih(logT.jamServer || logT.jam, '--:--');
                closeColor = !logT.dikoreksiAdmin && String(logT.statusTelat || '').toUpperCase().includes('PULANG AWAL') ? '#f39c12' : '#27ae60';
              }
            } else if (!isKantor && jamSkrStr > jTutup) {
              closeColor = '#c0392b';
            } else if (isKantor && logB) {
              closeColor = '#27ae60';
            }
            return { openColor, jamOpen, closeColor, jamClose };
          };

          const s1Depan = hitungLampuDepan(1, isLemburDepan);
          const s2Depan = isDuaShiftDepan && !isLemburDepan ? hitungLampuDepan(2, false) : null;
          const stafTokoIni = (daftarKaryawan || []).filter(
            (k) => k.status !== 'RESIGN' && (String(k.lokasiId) === String(lok.id) || String(k.lokasiId) === String(lok.nama))
          );
          const logMasukHariIni = logHariIniLok.find(
            (r) =>
              (r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR') &&
              !String(r.statusTelat || '').toUpperCase().includes('TIDAK HADIR') &&
              !String(r.statusTelat || '').toUpperCase().includes('TOKO LIBUR')
          );
          const kryMasukAktual = logMasukHariIni
            ? (daftarKaryawan || []).find((k) => String(k.id) === String(logMasukHariIni.karyawanId) && k.status !== 'RESIGN')
            : null;
          const isPenggantiHariIni =
            !isKantor &&
            Boolean(kryMasukAktual) &&
            !stafTokoIni.some((s) => String(s.id) === String(kryMasukAktual.id));
          const kryTampilDepan = kryMasukAktual || stafTokoIni.at(0) || null;
          const inisialDepan = isKantor ? '🏢' : '👤';

          const krySesiIni =
            sesiPerangkat?.tipe === 'KARYAWAN'
              ? daftarKaryawan.find((k) => String(k.id) === String(sesiPerangkat.karyawanId) && k.status !== 'RESIGN')
              : null;
          const isCabangSendiri =
            Boolean(krySesiIni) &&
            (String(krySesiIni.lokasiId) === String(lok.id) || String(krySesiIni.lokasiId) === String(lok.nama));

          return (
            <TouchableOpacity
              key={lok.id}
              style={[styles.tokoBox, isKantor && { backgroundColor: '#f3e5d8', borderColor: '#8c6239' }]}
              onPress={() => {
                if (Number(lok.jumlahShift) === 2) {
                  setLokasiPilihShift(lok);
                } else {
                  setShiftTerpilihAwal(1);
                  setLokasiDipilih(lok);
                  if (isCabangSendiri && krySesiIni) setKaryawanAbsen(krySesiIni);
                }
              }}
            >
              {prbAktifLok.length > 0 && (
                <View style={{ alignSelf: 'flex-end', backgroundColor: adaSedangDikerjakan ? '#ea580c' : '#dc2626', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, marginBottom: 4 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>
                    {adaSedangDikerjakan ? `${prbAktifLok.length} • Sedang dikerjakan` : `${prbAktifLok.length}`}
                  </Text>
                </View>
              )}

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 4 }}>
                  <Text style={styles.tokoTitle} numberOfLines={1}>{lok.nama}</Text>
                  {isPenggantiHariIni && (
                    <Text style={{ fontSize: 9, fontWeight: 'bold', color: '#ea580c', marginTop: 1 }}>
                      🔄 Pengganti
                    </Text>
                  )}
                  {isDuaShiftDepan && !isLemburDepan ? (
                    <View style={{ gap: 5, marginTop: 5 }}>
                      {[['S1', s1Depan], ['S2', s2Depan]].map(([lblS, dS]) => (
                        <View key={lblS} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <View style={{ width: 28, alignItems: 'center' }}>
                            <Text style={{ fontSize: 7.5, fontWeight: 'bold', color: '#475569', marginBottom: 1 }}>{dS.jamOpen}</Text>
                            <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: dS.openColor }} />
                          </View>
                          <View style={{ width: 28, alignItems: 'center' }}>
                            <Text style={{ fontSize: 7.5, fontWeight: 'bold', color: '#475569', marginBottom: 1 }}>{dS.jamClose}</Text>
                            <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: dS.closeColor }} />
                          </View>
                          <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#8c6239' }}>{lblS}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 }}>
                      <View style={{ width: 28, alignItems: 'center' }}>
                        <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{s1Depan.jamOpen}</Text>
                        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: s1Depan.openColor }} />
                        <Text style={{ fontSize: 7.5, fontWeight: 'bold', color: '#64748b', marginTop: 2 }}>Open</Text>
                      </View>
                      <View style={{ width: 28, alignItems: 'center' }}>
                        <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#475569', marginBottom: 2 }}>{s1Depan.jamClose}</Text>
                        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: s1Depan.closeColor }} />
                        <Text style={{ fontSize: 7.5, fontWeight: 'bold', color: '#64748b', marginTop: 2 }}>Close</Text>
                      </View>
                      {isLemburDepan && <Text style={{ fontSize: 8, fontWeight: 'bold', color: '#8c6239' }}>S1+L</Text>}
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#e9dfd4', borderWidth: isPenggantiHariIni ? 2 : 1.5, borderColor: isPenggantiHariIni ? '#ea580c' : '#8c6239', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
                  onPress={() => {
                    const daftarPopup = isPenggantiHariIni && kryMasukAktual
                      ? [{ ...kryMasukAktual, _isPengganti: true }, ...stafTokoIni]
                      : stafTokoIni;
                    if (daftarPopup.length === 0) {
                      Alert.alert('Belum Ada Staf', `Belum ada karyawan terdaftar di ${lok.nama}.`);
                      return;
                    }
                    const idxAwal = !isPenggantiHariIni && kryTampilDepan
                      ? Math.max(0, daftarPopup.findIndex((s) => String(s.id) === String(kryTampilDepan.id)))
                      : 0;
                    setProfilPopup({ lok, stafList: daftarPopup, idxAktif: idxAwal });
                  }}
                >
                  {kryTampilDepan?.fotoProfil ? (
                    <Image source={{ uri: kryTampilDepan.fotoProfil }} style={{ width: '100%', height: '100%' }} />
                  ) : (
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#8c6239' }}>{inisialDepan}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
              <Modal visible={!!profilPopup} transparent animationType="fade" onRequestClose={() => setProfilPopup(null)}>
        <TouchableOpacity
          activeOpacity={1}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', alignItems: 'center', padding: 24 }}
          onPress={() => setProfilPopup(null)}
        >
          {profilPopup && (() => {
            const stafAktif = profilPopup.stafList.at(profilPopup.idxAktif) || profilPopup.stafList.at(0);
            const bolehUbahFoto =
              sesiPerangkat?.tipe === 'ADMIN_UTAMA' ||
              (sesiPerangkat?.tipe === 'KARYAWAN' &&
                profilPopup.stafList.some((s) => String(s.id) === String(sesiPerangkat.karyawanId)));
            return (
              <TouchableOpacity activeOpacity={1} onPress={() => {}} style={{ width: '100%', maxWidth: 320, alignItems: 'center' }}>
                <View style={{ width: '100%', aspectRatio: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: '#2c2520', elevation: 10 }}>
                  {stafAktif?.fotoProfil ? (
                    <Image source={{ uri: stafAktif.fotoProfil }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3e5d8' }}>
                      <Text style={{ fontSize: 72, fontWeight: 'bold', color: '#8c6239' }}>
                        {String(stafAktif?.nama || 'A').trim().slice(0, 1).toUpperCase()}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#8c6239', fontWeight: 'bold', marginTop: 6 }}>Belum ada foto profil</Text>
                    </View>
                  )}

                  <View style={{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.52)', paddingVertical: 10, paddingHorizontal: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <Text style={{ color: '#fff', fontSize: 15, fontWeight: 'bold', flex: 1 }} numberOfLines={1}>
                        {stafAktif?.nama || 'Karyawan'}
                      </Text>
                      {stafAktif?._isPengganti && (
                        <View style={{ backgroundColor: '#ea580c', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                          <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>🔄 PENGGANTI</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ color: '#f5d08a', fontSize: 11, fontWeight: '600' }}>
                      {stafAktif?._isPengganti ? `🔄 Pengganti Jaga di ${profilPopup.lok?.nama}` : `🏪 ${profilPopup.lok?.nama}`}
                    </Text>
                  </View>

                  {bolehUbahFoto && stafAktif && (
                    <View style={{ position: 'absolute', bottom: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
                      {Boolean(stafAktif.fotoProfil) && (
                        <TouchableOpacity
                          disabled={sedangUploadProfil}
                          style={{ backgroundColor: 'rgba(220, 38, 38, 0.92)', paddingVertical: 8, paddingHorizontal: 11, borderRadius: 20 }}
                          onPress={() => hapusFotoProfilKaryawan(stafAktif)}
                        >
                          <Text style={{ color: '#fff', fontSize: 11, fontWeight: 'bold' }}>🗑️ Hapus</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        disabled={sedangUploadProfil}
                        style={{ backgroundColor: 'rgba(37, 99, 235, 0.92)', paddingVertical: 8, paddingHorizontal: 11, borderRadius: 20 }}
                        onPress={() => bukaKameraSelfieProfil(stafAktif)}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: 'bold' }}>
                          {sedangUploadProfil ? '⏳...' : '🤳 Selfie'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={sedangUploadProfil}
                        style={{ backgroundColor: 'rgba(22, 163, 74, 0.92)', paddingVertical: 8, paddingHorizontal: 11, borderRadius: 20 }}
                        onPress={() => pilihGaleriProfil(stafAktif)}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: 'bold' }}>
                          {sedangUploadProfil ? '⏳ Mengupload...' : '🖼️ Galeri'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                {profilPopup.stafList.length > 1 && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                    {profilPopup.stafList.map((s, idxS) => {
                      const aktifTab = idxS === profilPopup.idxAktif;
                      return (
                        <TouchableOpacity
                          key={`${s.id}-${idxS}`}
                          style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, backgroundColor: aktifTab ? (s._isPengganti ? '#ea580c' : '#8c6239') : 'rgba(255,255,255,0.2)' }}
                          onPress={() => setProfilPopup({ ...profilPopup, idxAktif: idxS })}
                        >
                          <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                            {s._isPengganti ? `🔄 ${s.nama} (Pengganti)` : s.nama}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </TouchableOpacity>
            );
          })()}
        </TouchableOpacity>
      </Modal>

      <Modal visible={!!kameraSelfieProfilKry} animationType="slide" onRequestClose={() => setKameraSelfieProfilKry(null)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <CameraView ref={kameraProfilRef} style={{ flex: 1 }} facing="front" />
          <View style={{ position: 'absolute', top: 44, left: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.68)', padding: 12, borderRadius: 12 }}>
            <Text style={{ color: '#f5d08a', fontWeight: 'bold', fontSize: 14, textAlign: 'center' }}>
              🤳 Selfie Foto Profil: {kameraSelfieProfilKry?.nama}
            </Text>
          </View>
          <View style={{ position: 'absolute', bottom: 32, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => setKameraSelfieProfilKry(null)} style={{ backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 }}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>✕ Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ backgroundColor: '#16a34a', paddingVertical: 14, paddingHorizontal: 26, borderRadius: 30, borderWidth: 3, borderColor: '#fff' }}
              onPress={async () => {
                if (!kameraProfilRef.current || !kameraSelfieProfilKry) return;
                try {
                  const foto = await kameraProfilRef.current.takePictureAsync({ quality: 0.5 });
                  const target = kameraSelfieProfilKry;
                  setKameraSelfieProfilKry(null);
                  if (foto?.uri) await simpanUriProfilKeCloud(target, foto.uri);
                } catch (e) {
                  Alert.alert('Gagal Memotret', 'Silakan coba lagi.');
                }
              }}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>📸 POTRET</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={!!lokasiPilihShift} transparent animationType="fade" onRequestClose={() => setLokasiPilihShift(null)}>
        <View style={styles.shiftModalBg}>
          <View style={styles.shiftModalCard}>
            {lokasiPilihShift && (
              <View>
                <Text style={styles.shiftModalTitle}>📍 {lokasiPilihShift.nama}</Text>
                <Text style={styles.shiftModalSub}>Pilih Shift Kerja Anda Hari Ini:</Text>
                <TouchableOpacity
                  style={styles.shiftOptionBtn}
                  onPress={() => {
                    const t = lokasiPilihShift;
                    const kryAuto = sesiPerangkat?.tipe === 'KARYAWAN'
                      ? daftarKaryawan.find((k) => String(k.id) === String(sesiPerangkat.karyawanId) && k.status !== 'RESIGN' && (String(k.lokasiId) === String(t.id) || String(k.lokasiId) === String(t.nama)))
                      : null;
                    setLokasiPilihShift(null);
                    setShiftTerpilihAwal(1);
                    setLokasiDipilih(t);
                    if (kryAuto) setKaryawanAbsen(kryAuto);
                  }}
                >
                  <Text style={styles.shiftOptionTitle}>☀️ SHIFT 1</Text>
                  <Text style={styles.shiftOptionDesc}>Jadwal {formatJamBersih(lokasiPilihShift.jamBuka1, '08:00')} - {formatJamBersih(lokasiPilihShift.jamTutup1, '20:00')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.shiftOptionBtn}
                  onPress={() => {
                    const t = lokasiPilihShift;
                    const kryAuto = sesiPerangkat?.tipe === 'KARYAWAN'
                      ? daftarKaryawan.find((k) => String(k.id) === String(sesiPerangkat.karyawanId) && k.status !== 'RESIGN' && (String(k.lokasiId) === String(t.id) || String(k.lokasiId) === String(t.nama)))
                      : null;
                    setLokasiPilihShift(null);
                    setShiftTerpilihAwal(2);
                    setLokasiDipilih(t);
                    if (kryAuto) setKaryawanAbsen(kryAuto);
                  }}
                >
                  <Text style={styles.shiftOptionTitle}>🌙 SHIFT 2</Text>
                  <Text style={styles.shiftOptionDesc}>Jadwal {formatJamBersih(lokasiPilihShift.jamBuka2, '10:00')} - {formatJamBersih(lokasiPilihShift.jamTutup2, '22:00')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.shiftOptionBtn, { backgroundColor: '#fef3c7', borderColor: '#d97706' }]}
                  onPress={() => {
                    const t = lokasiPilihShift;
                    const kryAuto = sesiPerangkat?.tipe === 'KARYAWAN'
                      ? daftarKaryawan.find((k) => String(k.id) === String(sesiPerangkat.karyawanId) && k.status !== 'RESIGN' && (String(k.lokasiId) === String(t.id) || String(k.lokasiId) === String(t.nama)))
                      : null;
                    setLokasiPilihShift(null);
                    setShiftTerpilihAwal('1_LEMBUR');
                    setLokasiDipilih(t);
                    if (kryAuto) setKaryawanAbsen(kryAuto);
                  }}
                >
                  <Text style={[styles.shiftOptionTitle, { color: '#92400e' }]}>🔥 SHIFT 1 + LEMBUR</Text>
                  <Text style={[styles.shiftOptionDesc, { color: '#b45309' }]}>Masuk {formatJamBersih(lokasiPilihShift.jamBuka1, '08:00')} • Closing {formatJamBersih(lokasiPilihShift.jamTutup2, '22:00')} (+{bobotPoin?.bonusLembur ?? 20} Poin)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.shiftCancelBtn} onPress={() => setLokasiPilihShift(null)}>
                  <Text style={styles.shiftCancelText}>Batal</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <PinPadModal
        visible={!!lokasiDipilih && !karyawanAbsen}
        judul={`${lokasiDipilih?.nama || ''}${labelShiftJudul}`}
        subjudul="Ketuk 4 angka PIN Pribadi Anda"
        onClose={() => setLokasiDipilih(null)}
        onSubmitPin={verifikasiPinAbsen}
      />

      <PinPadModal
        visible={modalAdmin}
        judul="⚙️ MASUK ADMIN"
        subjudul="Ketuk 4 angka PIN rahasia Admin"
        isAdminMode={true}
        onClose={() => setModalAdmin(false)}
        onSubmitPin={verifikasiPinAdmin}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f5' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 12 : 16,
    backgroundColor: '#8c6239', elevation: 4
  },
  topTitle: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  topSub: { color: '#f3e5d8', fontSize: 11, marginTop: 2 },
  btnSyncHeader: { backgroundColor: '#2980b9', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, marginRight: 6 },
  btnUpdateHeaderText: { color: '#fff', fontWeight: 'bold', fontSize: 11 },
  btnAdminHeader: { backgroundColor: '#2c2520', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#f5d08a' },
  btnAdminHeaderText: { color: '#f5d08a', fontWeight: 'bold', fontSize: 11 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 14, paddingBottom: 80 },
  tokoBox: { width: '48%', backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e5dcd2', elevation: 2 },
  tokoTitle: { fontSize: 13, fontWeight: 'bold', color: '#2c2520', marginBottom: 4 },
  tokoSub: { fontSize: 11, color: '#8c6239' },
  shiftModalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  shiftModalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 18, elevation: 6 },
  shiftModalTitle: { fontSize: 16, fontWeight: 'bold', color: '#2c2520', textAlign: 'center' },
  shiftModalSub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 14 },
  shiftOptionBtn: { backgroundColor: '#faf6f0', borderWidth: 1.5, borderColor: '#8c6239', borderRadius: 12, padding: 13, marginBottom: 10 },
  shiftOptionTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c2520' },
  shiftOptionDesc: { fontSize: 11, color: '#8c6239', marginTop: 3, fontWeight: '600' },
  shiftCancelBtn: { backgroundColor: '#e2e8f0', paddingVertical: 11, borderRadius: 10, alignItems: 'center', marginTop: 4 },
  shiftCancelText: { color: '#334155', fontWeight: 'bold', fontSize: 13 },
});
