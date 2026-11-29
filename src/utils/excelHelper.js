import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import { formatTanggalBaku, formatTanggalTampil, normalisasiTanggalStr } from './absenHelper';

export async function eksporLaporanDanMasterExcel({ daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur }) {
  const wb = XLSX.utils.book_new();

  const dataRapor = daftarKaryawan.map((k) => {
    const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
    const absenK = riwayatAbsen.filter((a) => a.karyawanId === k.id);
    const absenMasuk = absenK.filter((a) => a.jenis === 'BUKA TOKO' || a.jenis === 'MASUK KANTOR');
    const hariHadir = new Set(absenMasuk.map((a) => normalisasiTanggalStr(a.tanggal))).size;
    const totalTelat = absenMasuk.reduce((acc, a) => acc + (Number(a.telatMenit) || 0), 0);
    const kaliTelat = absenMasuk.filter((a) => (Number(a.telatMenit) || 0) > 0).length;
    const liburK = daftarLibur.filter(
      (l) => l.karyawanId === k.id && (l.status === 'DISETUJUI' || l.status === 'AJUKAN HAPUS')
    ).length;
    const jatah = Number(k.jatahLibur) || 3;
    const skor = absenMasuk.length === 0 ? 100 : Math.max(0, Math.round(100 - kaliTelat * 5 - totalTelat * 0.2));

    return {
      ID_Karyawan: k.id,
      Nama_Karyawan: k.nama,
      Penempatan: lok ? lok.nama : '-',
      Total_Hadir_Hari: hariHadir,
      Kali_Terlambat: kaliTelat,
      Total_Menit_Telat: totalTelat,
      Libur_Terpakai: liburK,
      Sisa_Jatah_Libur: Math.max(0, jatah - liburK),
      Skor_Disiplin: `${skor}%`,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataRapor), 'Rapor_Kinerja');

  const dataLog = riwayatAbsen.map((r) => ({
    Tanggal: formatTanggalTampil(r.tanggal),
    Jam_HP: r.jam || '-',
    Jam_Server: r.jamServer || r.jam || '-',
    Karyawan: r.karyawanNama || '-',
    Cabang: r.lokasiNama || '-',
    Jenis_Absen: r.jenis || '-',
    Shift: r.shift || 1,
    Status_Waktu: r.statusTelat || '-',
    Menit_Telat: Number(r.telatMenit) || 0,
    Jarak_GPS_Meter: Number(r.jarakMeter) || 0,
    Link_Foto_Toko: String(r.fotoTokoUri || '').startsWith('http') ? r.fotoTokoUri : 'Lokal HP',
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
    Latitude_EDIT: l.lat,
    Longitude_EDIT: l.lon,
    Radius_Meter_EDIT: l.radiusMeter,
    Jumlah_Shift_EDIT: l.jumlahShift || 1,
    Shift1_Buka_EDIT: l.jamBuka || '09:00',
    Shift1_Tutup_EDIT: l.jamTutup || '21:00',
    Shift2_Buka_EDIT: l.jamBuka2 || '13:00',
    Shift2_Tutup_EDIT: l.jamTutup2 || '22:00',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masterLokasi), 'Master_Cabang');

  const masterKry = daftarKaryawan.map((k) => ({
    ID_Karyawan: k.id,
    Nama_Lengkap_EDIT: k.nama,
    PIN_4_Angka_EDIT: String(k.pin),
    ID_Lokasi_Penempatan_EDIT: k.lokasiId,
    Jatah_Libur_Bulanan_EDIT: k.jatahLibur || 3,
    Status_EDIT: k.status || 'AKTIF',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masterKry), 'Master_Karyawan');

  const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const namaFile = `Laporan_AuraPerfume_${formatTanggalBaku()}.xlsx`;
  const uri = FileSystem.cacheDirectory + namaFile;
  await FileSystem.writeAsStringAsync(uri, wbout, { encoding: FileSystem.EncodingType.Base64 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Bagikan Laporan & Master Excel Aura Perfume',
    });
  }
}
export async function imporMasterDariExcel({ daftarLokasiLama, daftarKaryawanLama }) {
  const hasil = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ],
    copyToCacheDirectory: true,
  });
  if (hasil.canceled || !hasil.assets || hasil.assets.length === 0) return null;

  const base64 = await FileSystem.readAsStringAsync(hasil.assets.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const wb = XLSX.read(base64, { type: 'base64' });

  let lokasiBaru = [...daftarLokasiLama];
  if (wb.Sheets['Master_Cabang']) {
    const rowsLok = XLSX.utils.sheet_to_json(wb.Sheets['Master_Cabang']);
    if (rowsLok.length > 0) {
      lokasiBaru = rowsLok
        .filter((r) => r.Nama_Cabang_EDIT && r.Latitude_EDIT && r.Longitude_EDIT)
        .map((r, idx) => ({
          id: String(r.ID_Lokasi || `TOKO-${idx + 1}`).trim(),
          nama: String(r.Nama_Cabang_EDIT).trim(),
          tipe: String(r.Tipe_EDIT || 'TOKO').toUpperCase().trim(),
          lat: Number(String(r.Latitude_EDIT).replace(',', '.')),
          lon: Number(String(r.Longitude_EDIT).replace(',', '.')),
          radiusMeter: Number(r.Radius_Meter_EDIT) || 50,
          jumlahShift: Number(r.Jumlah_Shift_EDIT) === 2 ? 2 : 1,
          jamBuka: String(r.Shift1_Buka_EDIT || '09:00').trim(),
          jamTutup: String(r.Shift1_Tutup_EDIT || '21:00').trim(),
          jamBuka2: String(r.Shift2_Buka_EDIT || '13:00').trim(),
          jamTutup2: String(r.Shift2_Tutup_EDIT || '22:00').trim(),
        }));
    }
  }

  let karyawanBaru = [...daftarKaryawanLama];
  if (wb.Sheets['Master_Karyawan']) {
    const rowsKry = XLSX.utils.sheet_to_json(wb.Sheets['Master_Karyawan']);
    if (rowsKry.length > 0) {
      karyawanBaru = rowsKry
        .filter((r) => r.Nama_Lengkap_EDIT && r.PIN_4_Angka_EDIT)
        .map((r, idx) => ({
          id: String(r.ID_Karyawan || `KRY-${idx + 1}`).trim(),
          nama: String(r.Nama_Lengkap_EDIT).trim(),
          pin: String(r.PIN_4_Angka_EDIT).trim(),
          lokasiId: String(r.ID_Lokasi_Penempatan_EDIT || 'TOKO-01').trim(),
          jatahLibur: Number(r.Jatah_Libur_Bulanan_EDIT) || 3,
          status: String(r.Status_EDIT || 'AKTIF').toUpperCase().trim(),
        }));
    }
  }

  return { lokasiBaru, karyawanBaru };
}
