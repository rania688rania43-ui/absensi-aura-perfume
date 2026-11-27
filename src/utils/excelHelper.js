import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { hitungRaporKaryawan } from './absenHelper';

// Export 3 Sheet (.xlsx): Rapor Kinerja, Log Harian, dan Master Data (untuk edit massal)
export const exportDataKeExcel = async (daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur, bulanTahunStr) => {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Rapor Kinerja Karyawan
  const dataRapor = daftarKaryawan.map((k) => {
    const r = hitungRaporKaryawan(k, riwayatAbsen, daftarLibur, bulanTahunStr);
    const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
    return {
      ID_Karyawan: k.id,
      Nama: k.nama,
      Penempatan: lok ? lok.nama : '-',
      Total_Hadir: r.totalHadir,
      Tepat_Waktu: r.jumlahTepatWaktu,
      Terlambat_Kali: r.jumlahTerlambat,
      Total_Menit_Telat: r.totalMenitTelat,
      Renovasi_Kali: r.jumlahRenovasi,
      Kuota_Libur: r.kuotaLibur,
      Libur_Terpakai: r.liburTerpakai,
      Sisa_Libur: r.sisaLibur,
      Skor_Disiplin_Persen: r.skorDisiplin
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataRapor), 'Rapor_Kinerja');

  // Sheet 2: Log Absensi Harian
  const dataLog = riwayatAbsen.map((item) => ({
    Tanggal: item.tanggal,
    Jam: item.jam,
    Lokasi: item.namaLokasi,
    Karyawan: item.karyawan,
    Jenis_Absen: item.jenis,
    Shift: item.shift || '-',
    Status_Waktu: item.statusTelat || '-',
    Telat_Menit: item.telatMenit || 0,
    Status_GPS: item.statusRadius,
    Koreksi_Admin: item.dikoreksiAdmin ? 'YA' : 'TIDAK'
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataLog), 'Log_Absensi');

  // Sheet 3: Master Lokasi & Karyawan (Format Import Edit Massal)
  const dataMasterKaryawan = daftarKaryawan.map((k) => ({
    ID_Karyawan: k.id,
    Nama: k.nama,
    PIN: String(k.pin),
    ID_Lokasi: k.lokasiId,
    Role: k.role,
    Kuota_Libur: k.kuotaLibur
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataMasterKaryawan), 'Master_Karyawan');

  const dataMasterLokasi = daftarLokasi.map((l) => ({
    ID_Lokasi: l.id,
    Nama_Lokasi: l.nama,
    Tipe: l.tipe,
    Radius_Meter: l.radiusMeter,
    Jumlah_Shift: l.jumlahShift,
    Jam_Buka_1: l.jamBuka1,
    Jam_Tutup_1: l.jamTutup1,
    Jam_Buka_2: l.jamBuka2,
    Jam_Tutup_2: l.jamTutup2
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataMasterLokasi), 'Master_Lokasi');

  const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const fileUri = `${FileSystem.documentDirectory}Laporan_AuraPerfume_${Date.now()}.xlsx`;
  await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: FileSystem.EncodingType.Base64 });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri);
  }
};

// Import Excel (.xlsx) untuk update massal Master_Karyawan & Master_Lokasi
export const importDataDariExcel = async (lokasiLama, karyawanLama) => {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel']
  });
  if (res.canceled || !res.assets?.length) return null;

  const base64 = await FileSystem.readAsStringAsync(res.assets[0].uri, {
    encoding: FileSystem.EncodingType.Base64
  });
  const wb = XLSX.read(base64, { type: 'base64' });

  let lokasiBaru = [...lokasiLama];
  let karyawanBaru = [...karyawanLama];

  if (wb.Sheets['Master_Lokasi']) {
    const rowsLok = XLSX.utils.sheet_to_json(wb.Sheets['Master_Lokasi']);
    if (rowsLok.length > 0) {
      lokasiBaru = rowsLok.map((r) => {
        const existing = lokasiLama.find((l) => l.id === r.ID_Lokasi);
        return {
          id: String(r.ID_Lokasi),
          nama: String(r.Nama_Lokasi || 'Toko Baru'),
          tipe: String(r.Tipe || 'TOKO'),
          latitude: existing ? existing.latitude : -6.2789,
          longitude: existing ? existing.longitude : 106.7745,
          radiusMeter: Number(r.Radius_Meter || 50),
          jumlahShift: Number(r.Jumlah_Shift || 1),
          jamBuka1: String(r.Jam_Buka_1 || '10:00'),
          jamTutup1: String(r.Jam_Tutup_1 || '22:00'),
          jamBuka2: String(r.Jam_Buka_2 || '10:00'),
          jamTutup2: String(r.Jam_Tutup_2 || '22:00')
        };
      });
    }
  }

  if (wb.Sheets['Master_Karyawan']) {
    const rowsKry = XLSX.utils.sheet_to_json(wb.Sheets['Master_Karyawan']);
    if (rowsKry.length > 0) {
      karyawanBaru = rowsKry.map((r) => ({
        id: String(r.ID_Karyawan || `KRY-${Date.now()}`),
        nama: String(r.Nama),
        pin: String(r.PIN),
        lokasiId: String(r.ID_Lokasi || 'TOKO-01'),
        role: String(r.Role || 'TETAP'),
        kuotaLibur: Number(r.Kuota_Libur || 3)
      }));
    }
  }

  return { lokasiBaru, karyawanBaru };
};
