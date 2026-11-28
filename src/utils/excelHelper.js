import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { hitungRaporKaryawan } from './absenHelper';

export const exportDataKeExcel = async (daftarLokasi, daftarKaryawan, riwayatAbsen, daftarLibur, bulanTahunStr) => {
  const wb = XLSX.utils.book_new();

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
    Latitude: l.latitude,
    Longitude: l.longitude,
    Radius_Meter: l.radiusMeter,
    Jumlah_Shift: l.jumlahShift,
    Jam_Buka_1: l.jamBuka1,
    Jam_Tutup_1: l.jamTutup1,
    Jam_Buka_2: l.jamBuka2,
    Jam_Tutup_2: l.jamTutup2
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataMasterLokasi), 'Master_Lokasi');

  const namaFile = `Laporan_AuraPerfume_${Date.now()}.xlsx`;
  if (Platform.OS === 'web') {
    const wbArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbArray], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  const fileUri = `${baseDir}${namaFile}`;
  await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: 'base64' });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Simpan atau Bagikan Laporan Excel'
    });
  }
};

export const importDataDariExcel = async (lokasiLama, karyawanLama) => {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel']
  });
  if (res.canceled || !res.assets?.length) return null;

  let wb;
  if (Platform.OS === 'web') {
    const resp = await fetch(res.assets[0].uri);
    const buf = await resp.arrayBuffer();
    wb = XLSX.read(buf, { type: 'array' });
  } else {
    const base64 = await FileSystem.readAsStringAsync(res.assets[0].uri, {
      encoding: 'base64'
    });
    wb = XLSX.read(base64, { type: 'base64' });
  }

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
          latitude: r.Latitude !== undefined ? Number(r.Latitude) : (existing ? existing.latitude : -6.2789),
          longitude: r.Longitude !== undefined ? Number(r.Longitude) : (existing ? existing.longitude : 106.7745),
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
