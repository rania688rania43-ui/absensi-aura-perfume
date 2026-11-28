import { Platform } from 'react-native';

// URL Web App (/exec) dari Google Apps Script Anda:
export const SHEETS_WEB_APP_URL = 'https://google.com';

const isUrlValid = () =>
  SHEETS_WEB_APP_URL && SHEETS_WEB_APP_URL.startsWith('https://google.com');

export const tarikDataDariSheets = async () => {
  if (!isUrlValid()) return null;
  try {
    const res = await fetch(`${SHEETS_WEB_APP_URL}?app=absensi`);
    return await res.json();
  } catch (e) {
    return null;
  }
};

const postKeSheets = async (type, data) => {
  if (Platform.OS === 'web') {
    await fetch(SHEETS_WEB_APP_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify({ app: 'absensi', type, data })
    });
    return;
  }
  await fetch(SHEETS_WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ app: 'absensi', type, data })
  });
};

export const kirimSemuaKeSheets = async (daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur) => {
  if (!isUrlValid()) return false;
  try {
    await postKeSheets('ABSEN_SYNC_LOKASI', daftarLokasi);
    await postKeSheets('ABSEN_SYNC_KARYAWAN', daftarKaryawan);
    await postKeSheets('ABSEN_SYNC_LOG', riwayatAbsen);
    await postKeSheets('ABSEN_SYNC_LIBUR', daftarLibur);
    return true;
  } catch (e) {
    return false;
  }
};
