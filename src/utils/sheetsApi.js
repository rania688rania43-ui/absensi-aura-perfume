// Tempelkan URL Web App (/exec) dari Google Apps Script Anda di bawah ini:
export const SHEETS_WEB_APP_URL = 'PASTE_URL_WEB_APP_ANDA_DISINI';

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

export const kirimSemuaKeSheets = async (daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur) => {
  if (!isUrlValid()) return false;
  try {
    await fetch(SHEETS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: 'absensi', type: 'ABSEN_SYNC_LOKASI', data: daftarLokasi })
    });
    await fetch(SHEETS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: 'absensi', type: 'ABSEN_SYNC_KARYAWAN', data: daftarKaryawan })
    });
    await fetch(SHEETS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: 'absensi', type: 'ABSEN_SYNC_LOG', data: riwayatAbsen })
    });
    await fetch(SHEETS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: 'absensi', type: 'ABSEN_SYNC_LIBUR', data: daftarLibur })
    });
    return true;
  } catch (e) {
    return false;
  }
};
