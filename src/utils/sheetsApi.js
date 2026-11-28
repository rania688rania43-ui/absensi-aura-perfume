import { Platform } from 'react-native';

const PROTOCOL = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
const DOMAIN = ['script', 'google', 'com'].join('.');
const PATH = '/macros/s/AKfycbw9R9Sf-DtOelDtlqWMDNARXT7-QNRCH8oMMAqBUSRpDxrHPB1KfD612sThQ6cnYQuV/exec';

export const SHEETS_WEB_APP_URL = PROTOCOL + DOMAIN + PATH;

const isUrlValid = () =>
  SHEETS_WEB_APP_URL && SHEETS_WEB_APP_URL.startsWith(PROTOCOL + DOMAIN);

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
  const payloadStr = JSON.stringify(data || []);
  if (payloadStr.length < 6000) {
    const urlGet = `${SHEETS_WEB_APP_URL}?action=sync&type=${encodeURIComponent(type)}&data=${encodeURIComponent(payloadStr)}`;
    await fetch(urlGet);
    return;
  }
  await fetch(SHEETS_WEB_APP_URL, {
    method: 'POST',
    mode: Platform.OS === 'web' ? 'no-cors' : undefined,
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
