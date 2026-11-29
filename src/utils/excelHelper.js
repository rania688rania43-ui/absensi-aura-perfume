import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import { hitungRaporKaryawan } from './absenHelper';

export async function exportDataKeExcel({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  bulanFilter
}) {
  const wb = XLSX.utils.book_new();
  const bulanStr = bulanFilter || new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  const dataRapor = daftarKaryawan.map((k) => {
    const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
    const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, bulanStr);
    return {
      ID_Karyawan: k.id,
      Nama_Karyawan: k.nama,
      Penempatan: lok ? lok.nama : '-',
      Total_Hadir: r.totalHadir,
      Tepat_Waktu: r.jumlahTepatWaktu,
      Kali_Telat: r.jumlahTerlambat,
      Total_Menit_Telat: r.totalMenitTelat,
      Libur_Terpakai: r.liburTerpakai,
      Jatah_Libur: r.kuotaLibur,
      Sisa_Libur: r.sisaLibur,
      Skor_Disiplin: `${r.skorDisiplin}%`,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataRapor), 'Rapor_Kinerja');

  const dataLog = riwayatAbsen.map((r) => ({
    Tanggal: r.tanggal || '-',
    Jam_HP: r.jam || '-',
    Jam_Server: r.jamServer || r.jam || '-',
    Karyawan: r.karyawan || r.karyawanNama || '-',
    Cabang: r.namaLokasi || r.lokasiNama || '-',
    Jenis_Absen: r.jenis || '-',
    Shift: r.shift || 1,
    Status_Waktu: r.statusTelat || '-',
    Menit_Telat: Number(r.telatMenit) || 0,
    Status_Radius: r.statusRadius || '-',
    Link_Foto_Toko: String(r.fotoTokoUri || r.fotoUri || '').startsWith('http') ? (r.fotoTokoUri || r.fotoUri) : 'Lokal HP',
    Link_Foto_Wajah: String(r.fotoWajahUri || '').startsWith('http') ? r.fotoWajahUri : 'Lokal HP',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(dataLog.length > 0 ? dataLog : [{ Info: 'Belum ada log absen' }]),
    'Log_Absensi'
  );

  const masterLokasi = daftarLokasi.map((l) => ({
    ID_Lokasi: l.id,
    Nama_Cabang_EDIT: l.nama,
    Tipe_EDIT: l.tipe || 'TOKO',
    Latitude_EDIT: l.latitude,
    Longitude_EDIT: l.longitude,
    Radius_Meter_EDIT: l.radiusMeter || 50,
    Jumlah_Shift_EDIT: l.jumlahShift || 1,
    Shift1_Buka_EDIT: l.jamBuka1 || '10:00',
    Shift1_Tutup_EDIT: l.jamTutup1 || '22:00',
    Shift2_Buka_EDIT: l.jamBuka2 || '10:00',
    Shift2_Tutup_EDIT: l.jamTutup2 || '22:00',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masterLokasi), 'Master_Cabang');

  const masterKry = daftarKaryawan.map((k) => ({
    ID_Karyawan: k.id,
    Nama_Lengkap_EDIT: k.nama,
    PIN_Angka_EDIT: String(k.pin),
    ID_Lokasi_Penempatan_EDIT: k.lokasiId,
    Jatah_Libur_Bulanan_EDIT: k.kuotaLibur || 3,
    Status_EDIT: k.status || 'AKTIF',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masterKry), 'Master_Karyawan');

  const namaFile = `Laporan_AuraPerfume_${new Date().toISOString().slice(0, 10)}.xlsx`;
  if (Platform.OS === 'web') {
    XLSX.writeFile(wb, namaFile);
    return;
  }

  const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const uri = FileSystem.cacheDirectory + namaFile;
  await FileSystem.writeAsStringAsync(uri, wbout, { encoding: FileSystem.EncodingType.Base64 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Bagikan Laporan & Master Excel Aura Perfume',
    });
  }
}
export async function importDataDariExcel(daftarLokasiLama, daftarKaryawanLama) {
  const hasil = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ],
    copyToCacheDirectory: true,
  });
  if (hasil.canceled || !hasil.assets || hasil.assets.length === 0) return null;

  const asset = hasil.assets.at(0);
  let wb;

  if (Platform.OS === 'web') {
    const resp = await fetch(asset.uri);
    const arrayBuf = await resp.arrayBuffer();
    wb = XLSX.read(arrayBuf, { type: 'array' });
  } else {
    const base64 = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    wb = XLSX.read(base64, { type: 'base64' });
  }

  let lokasiBaru = [...daftarLokasiLama];
  if (wb.Sheets['Master_Cabang']) {
    const rowsLok = XLSX.utils.sheet_to_json(wb.Sheets['Master_Cabang']);
    if (rowsLok.length > 0) {
      lokasiBaru = rowsLok
        .filter((r) => r.Nama_Cabang_EDIT && r.Latitude_EDIT !== undefined && r.Longitude_EDIT !== undefined)
        .map((r, idx) => ({
          id: String(r.ID_Lokasi || `TOKO-${idx + 1}`).trim(),
          nama: String(r.Nama_Cabang_EDIT).trim(),
          tipe: String(r.Tipe_EDIT || 'TOKO').toUpperCase().trim(),
          latitude: Number(String(r.Latitude_EDIT).replace(',', '.')),
          longitude: Number(String(r.Longitude_EDIT).replace(',', '.')),
          radiusMeter: Number(r.Radius_Meter_EDIT) || 50,
          jumlahShift: Number(r.Jumlah_Shift_EDIT) === 2 ? 2 : 1,
          jamBuka1: String(r.Shift1_Buka_EDIT || '10:00').trim(),
          jamTutup1: String(r.Shift1_Tutup_EDIT || '22:00').trim(),
          jamBuka2: String(r.Shift2_Buka_EDIT || '10:00').trim(),
          jamTutup2: String(r.Shift2_Tutup_EDIT || '22:00').trim(),
        }));
    }
  }

  let karyawanBaru = [...daftarKaryawanLama];
  if (wb.Sheets['Master_Karyawan']) {
    const rowsKry = XLSX.utils.sheet_to_json(wb.Sheets['Master_Karyawan']);
    if (rowsKry.length > 0) {
      karyawanBaru = rowsKry
        .filter((r) => r.Nama_Lengkap_EDIT && (r.PIN_Angka_EDIT || r.PIN_4_Angka_EDIT))
        .map((r, idx) => {
          const lokId = String(r.ID_Lokasi_Penempatan_EDIT || 'TOKO-01').trim();
          const lokCocok = lokasiBaru.find((l) => l.id === lokId);
          return {
            id: String(r.ID_Karyawan || `KRY-${idx + 1}`).trim(),
            nama: String(r.Nama_Lengkap_EDIT).trim(),
            pin: String(r.PIN_Angka_EDIT || r.PIN_4_Angka_EDIT).trim(),
            lokasiId: lokId,
            role: lokCocok?.tipe === 'KANTOR' ? 'PENGGANTI' : 'TETAP',
            kuotaLibur: Number(r.Jatah_Libur_Bulanan_EDIT) || 3,
            status: String(r.Status_EDIT || 'AKTIF').toUpperCase().trim(),
          };
        });
    }
  }

  return { lokasiBaru, karyawanBaru };
}
