import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

const DEFAULT_URL_SHEETS = 'https://' + 'script.google' + '.com/macros/s/AKfycbyfj46Enz2MkB7HxxiPO3xf-HiLfuRfTF7BZx46a-kNZDqESWkI3hAk7WS64qdTafFj/exec';
const KEY_URL_SHEETS = '@url_sheets_aura_v3';
const KEY_ANTREAN_OFFLINE = '@antrean_offline_aura_v2';

export async function ambilUrlSheets() {
  return DEFAULT_URL_SHEETS;
}

export async function simpanUrlSheets(urlBaru) {
  try {
    const bersih = String(urlBaru || '').trim();
    await AsyncStorage.setItem(KEY_URL_SHEETS, bersih);
    return DEFAULT_URL_SHEETS;
  } catch (e) {
    return DEFAULT_URL_SHEETS;
  }
}

export async function postKeSheets(payload) {
  const urlAktif = await ambilUrlSheets();
  if (payload && payload.action !== 'UPLOAD_FOTO' && payload.action !== 'SYNC_KARYAWAN') {
    const resGet = await fetch(
      `${urlAktif}?payload=${encodeURIComponent(JSON.stringify(payload))}&t=${Date.now()}`,
      { method: 'GET', redirect: 'follow' }
    );
    const teksGet = await resGet.text();
    try {
      return JSON.parse(teksGet);
    } catch (e) {
      return { ok: false, error: 'Respon tidak valid' };
    }
  }
  const res = await fetch(urlAktif, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const teks = await res.text();
  try {
    return JSON.parse(teks);
  } catch (e) {
    return { ok: false, error: 'Respon tidak valid' };
  }
}

function kompresFotoWebCanvas(uriLokal) {
  return new Promise((resolve, reject) => {
    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const maxW = 600;
        const skala = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * skala);
        canvas.height = Math.round(img.height * skala);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        resolve(dataUrl.replace(/^data:image\/\w+;base64,/, ''));
      };
      img.onerror = () => reject(new Error('Gagal baca gambar web'));
      img.src = uriLokal;
    } catch (err) {
      reject(err);
    }
  });
}

export async function kompresDanUploadFoto(uriLokal, namaFile) {
  if (!uriLokal) return '';
  if (String(uriLokal).startsWith('http')) return uriLokal;
  let base64Siap = '';
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    base64Siap = await kompresFotoWebCanvas(uriLokal);
  } else {
    const hasilKompres = await ImageManipulator.manipulateAsync(
      uriLokal,
      [{ resize: { width: 600 } }],
      { compress: 0.4, format: ImageManipulator.SaveFormat.JPEG, base64: true }
    );
    base64Siap = hasilKompres?.base64 || '';
  }
  if (!base64Siap) return '';
  const res = await postKeSheets({
    action: 'UPLOAD_FOTO',
    base64: base64Siap,
    namaFile: namaFile || `absen_${Date.now()}.jpg`,
  });
  if (res && res.ok && res.url) return res.url;
  throw new Error('Gagal kirim foto');
}

export async function simpanKeAntreanOffline(itemAntrean) {
  try {
    const lama = await AsyncStorage.getItem(KEY_ANTREAN_OFFLINE);
    const list = lama ? JSON.parse(lama) : [];
    const idx = list.findIndex((x) => x.id === itemAntrean.id);
    if (idx !== -1) list[idx] = itemAntrean;
    else list.push(itemAntrean);
    await AsyncStorage.setItem(KEY_ANTREAN_OFFLINE, JSON.stringify(list));
  } catch (e) {}
}

export async function ambilJumlahAntreanOffline() {
  try {
    const lama = await AsyncStorage.getItem(KEY_ANTREAN_OFFLINE);
    const list = lama ? JSON.parse(lama) : [];
    return Array.isArray(list) ? list.length : 0;
  } catch (e) {
    return 0;
  }
}
export async function kirimLogAbsenDenganAntrean(logBaru) {
  let logBerjalan = { ...logBaru };
  try {
    // 1. Kirim catatan absen terlebih dahulu agar status di Admin langsung hijau seketika
    if (!logBerjalan._catatanTerkirim) {
      const resAwal = await postKeSheets({
        action: 'TAMBAH_LOG_ABSEN',
        data: { ...logBerjalan, statusSync: 'MENGIRIM_FOTO' },
      });
      if (!resAwal || !resAwal.ok) {
        throw new Error('Gagal simpan catatan awal');
      }
      logBerjalan = { ...(resAwal.log || logBerjalan), _catatanTerkirim: true };
    }

    // 2. Upload foto satu per satu & langsung tempel URL-nya ke baris absen
    const ts = Date.now();
    const prefixNama = `${logBerjalan.lokasiId}_${logBerjalan.karyawanId || 'KRY'}_${ts}`;
    const daftarFoto = [
      ['fotoTokoUri', `toko_${prefixNama}.jpg`],
      ['fotoWajahUri', `wajah_${prefixNama}.jpg`],
      ['fotoMejaRacik', `bersih_meja_${prefixNama}.jpg`],
      ['fotoEtalaseBibit', `bersih_etalase_${prefixNama}.jpg`],
      ['fotoRuangTengah', `bersih_tengah_${prefixNama}.jpg`],
      ['fotoRuangCustomer', `bersih_customer_${prefixNama}.jpg`],
    ];

    let adaFotoDiupdate = false;
    for (const [namaField, namaFile] of daftarFoto) {
      const uriVal = namaField === 'fotoTokoUri'
        ? (logBerjalan.fotoTokoUri || logBerjalan.fotoUri || '')
        : (logBerjalan[namaField] || '');
      if (uriVal && !String(uriVal).startsWith('http')) {
        try {
          const urlDrive = await kompresDanUploadFoto(uriVal, namaFile);
          if (urlDrive) {
            logBerjalan[namaField] = urlDrive;
            if (namaField === 'fotoTokoUri') logBerjalan.fotoUri = urlDrive;
            adaFotoDiupdate = true;
          }
        } catch (errFoto) {
          if (String(errFoto?.message || '').includes('Gagal baca gambar web')) {
            logBerjalan[namaField] = '';
            if (namaField === 'fotoTokoUri') logBerjalan.fotoUri = '';
          } else {
            throw errFoto;
          }
        }
      }
    }

    const { _catatanTerkirim, ...logBersihFinal } = logBerjalan;
    logBersihFinal.statusSync = 'TERKIRIM';
    await postKeSheets({ action: 'UPDATE_LOG_SINGLE', data: logBersihFinal });
    return { sukses: true, log: logBersihFinal };
  } catch (e) {
    const logTertunda = { ...logBerjalan, statusSync: 'MENUNGGU_SINYAL' };
    await simpanKeAntreanOffline(logTertunda);
    return { sukses: false, log: logTertunda };
  }
}
export async function prosesAntreanOffline() {
  try {
    const lama = await AsyncStorage.getItem(KEY_ANTREAN_OFFLINE);
    const list = lama ? JSON.parse(lama) : [];
    if (!Array.isArray(list) || list.length === 0) return [];
    const sisaGagal = [];
    const berhasilTerkirim = [];
    for (const item of list) {
      const hasil = await kirimLogAbsenDenganAntrean(item);
      if (hasil.sukses) {
        berhasilTerkirim.push(hasil.log);
      } else {
        sisaGagal.push(item);
      }
    }
    await AsyncStorage.setItem(KEY_ANTREAN_OFFLINE, JSON.stringify(sisaGagal));
    return berhasilTerkirim;
  } catch (e) {
    return [];
  }
}

export async function kirimAbsenSajaKeSheets(logBaru) {
  if (logBaru) {
    await kirimLogAbsenDenganAntrean(logBaru);
  }
  await prosesAntreanOffline();
}

export async function kirimLiburSajaKeSheets(libur) {
  try {
    if (!libur) return false;
    const res = await postKeSheets({ action: 'SYNC_LIBUR', data: libur });
    return Boolean(res && res.ok);
  } catch (e) {
    return false;
  }
}

export async function updateLogSingleKeSheets(logItem) {
  try {
    await postKeSheets({ action: 'UPDATE_LOG_SINGLE', data: logItem });
  } catch (e) {}
}

export async function hapusLogSingleKeSheets(logId) {
  try {
    await postKeSheets({ action: 'HAPUS_LOG_SINGLE', id: logId });
  } catch (e) {}
}

export async function syncMasterKeSheets({ lokasi, karyawan, libur }) {
  try {
    const tugas = [];
    if (lokasi) tugas.push(postKeSheets({ action: 'SYNC_LOKASI', data: lokasi }));
    if (karyawan) tugas.push(postKeSheets({ action: 'SYNC_KARYAWAN', data: karyawan }));
    if (libur) tugas.push(postKeSheets({ action: 'SYNC_LIBUR', data: libur }));
    const hasil = await Promise.all(tugas);
    return hasil.length > 0 && hasil.every((h) => h && h.ok);
  } catch (e) {
    return false;
  }
}

export async function kirimSemuaKeSheets(lokasi, karyawan, absen, libur) {
  const logTerbaru = Array.isArray(absen) && absen.length > 0 ? absen.at(0) : null;
  if (logTerbaru && logTerbaru.statusSync !== 'TERKIRIM') {
    await kirimLogAbsenDenganAntrean(logTerbaru);
  }
  await prosesAntreanOffline();
  return await syncMasterKeSheets({ lokasi, karyawan, libur });
}

export async function simpanPerbaikanKeSheets(itemPrb) {
  try {
    const dataKirim = { ...itemPrb };
    const ts = Date.now();
    if (dataKirim.fotoSebelumUri && !String(dataKirim.fotoSebelumUri).startsWith('http')) {
      const urlSblm = await kompresDanUploadFoto(dataKirim.fotoSebelumUri, `prb_sebelum_${ts}.jpg`);
      if (urlSblm) dataKirim.fotoSebelumUri = urlSblm;
    }
    if (dataKirim.fotoSesudahUri && !String(dataKirim.fotoSesudahUri).startsWith('http')) {
      const urlSsdh = await kompresDanUploadFoto(dataKirim.fotoSesudahUri, `prb_sesudah_${ts}.jpg`);
      if (urlSsdh) dataKirim.fotoSesudahUri = urlSsdh;
    }
    const res = await postKeSheets({ action: 'SIMPAN_PERBAIKAN', data: dataKirim });
    return { sukses: Boolean(res && res.ok), data: dataKirim };
  } catch (e) {
    return { sukses: false, data: itemPrb };
  }
}

export async function hapusPerbaikanKeSheets(idPrb) {
  try {
    const res = await postKeSheets({ action: 'HAPUS_PERBAIKAN', id: idPrb });
    return Boolean(res && res.ok);
  } catch (e) {
    return false;
  }
}

export async function simpanPengaturanAdminKeSheets(pinAdmin, recoveryCode, bobotPoin, pinPengaturan) {
  try {
    await postKeSheets({
      action: 'UPDATE_PENGATURAN_ADMIN',
      pinAdmin: pinAdmin ? String(pinAdmin) : undefined,
      recoveryCode: recoveryCode ? String(recoveryCode) : undefined,
      bobotPoin: bobotPoin && typeof bobotPoin === 'object' ? bobotPoin : undefined,
      pinPengaturan: pinPengaturan ? String(pinPengaturan) : undefined,
    });
  } catch (e) {}
}

export async function tarikDataDariSheets() {
  try {
    const urlAktif = await ambilUrlSheets();
    await prosesAntreanOffline();
    const res = await fetch(`${urlAktif}?t=${Date.now()}`, { method: 'GET', redirect: 'follow' });
    const teks = await res.text();
    const json = JSON.parse(teks);
    if (!json || typeof json !== 'object') return null;
    if (json.pengaturan && json.pengaturan.pinAdmin) {
      json.pinAdmin = String(json.pengaturan.pinAdmin);
    }
    if (json.pengaturan && json.pengaturan.pinPengaturan) {
      json.pinPengaturan = String(json.pengaturan.pinPengaturan);
    }
    if (json.pengaturan && json.pengaturan.bobotPoin) {
      json.bobotPoin = typeof json.pengaturan.bobotPoin === 'string'
        ? JSON.parse(json.pengaturan.bobotPoin)
        : json.pengaturan.bobotPoin;
    }
    if (Array.isArray(json.lokasi)) {
      json.lokasi = json.lokasi.map((lok) => {
        const latNum = Number(lok.latitude ?? lok.lat ?? 0);
        const lngNum = Number(lok.longitude ?? lok.lon ?? 0);
        return {
          ...lok,
          latitude: isNaN(latNum) ? 0 : latNum,
          longitude: isNaN(lngNum) ? 0 : lngNum,
          radiusMeter: Number(lok.radiusMeter) || 50,
          toleransiTelat: Number(lok.toleransiTelat) || 0,
          jumlahShift: Number(lok.jumlahShift) === 2 ? 2 : 1,
        };
      });
    }
    if (Array.isArray(json.absen)) {
      json.absen = json.absen.map((item) => ({
        ...item,
        telatMenit: Number(item.telatMenit) || 0,
        jarakMeter: Number(item.jarakMeter) || 0,
        shift: Number(item.shift) || 1,
      }));
    }
    return json;
  } catch (e) {
    return null;
  }
}
