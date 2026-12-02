import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import { hitungRaporKaryawan, formatJamBersih, DEFAULT_BOBOT_POIN } from './absenHelper';

export async function exportDataKeExcel({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  bobotPoin = DEFAULT_BOBOT_POIN,
}) {
  const wb = XLSX.utils.book_new();
  const skr = new Date();
  const prefixBulan = `${skr.getFullYear()}-${String(skr.getMonth() + 1).padStart(2, '0')}`;

  const dataRapor = (daftarKaryawan || [])
    .filter((k) => k.status !== 'RESIGN')
    .map((k) => {
      const lok = (daftarLokasi || []).find(
        (l) => String(l.id) === String(k.lokasiId) || String(l.nama) === String(k.lokasiId)
      );
      const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, prefixBulan, bobotPoin);
      return {
        ID_Karyawan: k.id,
        Nama_Karyawan: k.nama,
        Penempatan: lok ? lok.nama : (k.lokasiId || '-'),
        Total_Hadir: r.totalHadir,
        Ontime: r.jumlahOntime,
        Kali_Telat: r.kaliTelat,
        Total_Menit_Telat: r.totalTelatMenit,
        Tutup_Cepat: r.kaliTutupCepat,
        Tidak_Closing: r.kaliTidakClosing || 0,
        Libur_Disetujui: r.liburTerpakai,
        Tidak_Hadir: r.alphaTanpaKeterangan,
        Total_Poin: r.totalPoin,
      };
    })
    .sort((a, b) => b.Total_Poin - a.Total_Poin);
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
    Foto_Meja_Racik: String(r.fotoMejaRacik || '').startsWith('http') ? r.fotoMejaRacik : '-',
    Foto_Etalase_Bibit: String(r.fotoEtalaseBibit || '').startsWith('http') ? r.fotoEtalaseBibit : '-',
    Foto_Ruang_Tengah: String(r.fotoRuangTengah || '').startsWith('http') ? r.fotoRuangTengah : '-',
    Foto_Ruang_Customer: String(r.fotoRuangCustomer || '').startsWith('http') ? r.fotoRuangCustomer : '-',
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
    Toleransi_Telat_EDIT: l.toleransiTelat ?? 0,
    Jumlah_Shift_EDIT: l.jumlahShift || 1,
    Shift1_Buka_EDIT: formatJamBersih(l.jamBuka1, '10:00'),
    Shift1_Tutup_EDIT: formatJamBersih(l.jamTutup1, '22:00'),
    Shift2_Buka_EDIT: formatJamBersih(l.jamBuka2, '10:00'),
    Shift2_Tutup_EDIT: formatJamBersih(l.jamTutup2, '22:00'),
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
  await FileSystem.writeAsStringAsync(uri, wbout, { encoding: 'base64' });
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
      encoding: 'base64',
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
          toleransiTelat: Number(r.Toleransi_Telat_EDIT) || 0,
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
