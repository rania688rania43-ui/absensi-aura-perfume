import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export const exportDataKeExcel = async ({
  daftarLokasi = [],
  daftarKaryawan = [],
  riwayatAbsen = [],
  daftarLibur = [],
  bulanFilter = ''
}) => {
  try {
    const wb = XLSX.utils.book_new();

    const raporRows = (daftarKaryawan || []).map((k) => {
      const absenK = (riwayatAbsen || []).filter((a) => a.karyawanId === k.id && (!bulanFilter || a.bulanTahun === bulanFilter));
      const liburK = (daftarLibur || []).filter((l) => l.karyawanId === k.id && (!bulanFilter || l.bulanTahun === bulanFilter) && l.status === 'DISETUJUI');
      const hariHadir = new Set(absenK.filter((a) => a.jenis === 'MASUK').map((a) => a.tanggal)).size;
      const totalTelat = absenK.reduce((acc, cur) => acc + (cur.telatMenit || 0), 0);
      const jatah = k.kuotaLibur || 3;
      const sisaLibur = jatah - liburK.length;
      const lokasi = (daftarLokasi || []).find((l) => l.id === k.lokasiId);

      return {
        Nama_Karyawan: k.nama || '',
        Status: k.role || '',
        Penempatan: lokasi ? lokasi.nama : '-',
        Total_Hadir_Hari: hariHadir,
        Total_Telat_Menit: totalTelat,
        Jatah_Libur_Bulanan: jatah,
        Libur_Terpakai: liburK.length,
        Sisa_Jatah_Libur: sisaLibur,
        Keterangan_Libur: sisaLibur < 0 ? `OVER LIMIT (${Math.abs(sisaLibur)} Hari)` : 'AMAN'
      };
    });
    if (raporRows.length === 0) {
      raporRows.push({ Nama_Karyawan: 'Belum ada data', Status: '-', Penempatan: '-', Total_Hadir_Hari: 0, Total_Telat_Menit: 0, Jatah_Libur_Bulanan: 0, Libur_Terpakai: 0, Sisa_Jatah_Libur: 0, Keterangan_Libur: '-' });
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(raporRows), 'Rapor_Kinerja');

    const filteredLog = (riwayatAbsen || []).filter((a) => !bulanFilter || a.bulanTahun === bulanFilter);
    const logRows = filteredLog.length > 0
      ? filteredLog.map((a) => ({
          Tanggal: a.tanggal || '',
          Jam: a.jam || '',
          Nama_Karyawan: a.karyawan || '',
          Cabang_Lokasi: a.namaLokasi || '',
          Jenis_Absen: a.jenis || '',
          Shift: `Shift ${a.shift || 1}`,
          Status_Waktu: a.statusTelat || '',
          Status_GPS: a.statusRadius || '',
          Alamat_Terdeteksi: a.alamat || ''
        }))
      : [{ Tanggal: '-', Jam: '-', Nama_Karyawan: 'Belum ada data absen', Cabang_Lokasi: '-', Jenis_Absen: '-', Shift: '-', Status_Waktu: '-', Status_GPS: '-', Alamat_Terdeteksi: '-' }];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logRows), 'Log_Absensi');

    const karyawanRows = (daftarKaryawan || []).map((k) => {
      const lok = (daftarLokasi || []).find((l) => l.id === k.lokasiId);
      return {
        ID_Karyawan_JANGAN_UBAH: k.id || '',
        Nama_EDIT: k.nama || '',
        PIN_EDIT: String(k.pin || ''),
        ID_Lokasi_EDIT: k.lokasiId || '',
        Nama_Cabang_INFO: lok ? lok.nama : '',
        Role_EDIT: k.role || 'TETAP',
        Kuota_Libur_EDIT: k.kuotaLibur || 3
      };
    });
    if (karyawanRows.length === 0) {
      karyawanRows.push({ ID_Karyawan_JANGAN_UBAH: 'KRY-01', Nama_EDIT: 'Contoh Nama', PIN_EDIT: '1234', ID_Lokasi_EDIT: 'TOKO-01', Nama_Cabang_INFO: 'Cabang 01', Role_EDIT: 'TETAP', Kuota_Libur_EDIT: 3 });
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(karyawanRows), 'Master_Karyawan_EDIT');

    const lokasiRows = (daftarLokasi || []).map((l) => ({
      ID_Lokasi_JANGAN_UBAH: l.id || '',
      Nama_Lokasi_EDIT: l.nama || '',
      Tipe_EDIT: l.tipe || 'CABANG',
      Radius_Meter_EDIT: l.radiusMeter || 50,
      Jumlah_Shift_EDIT: l.jumlahShift || 1,
      Jam_Buka_1_EDIT: l.jamBuka1 || '09:00',
      Jam_Tutup_1_EDIT: l.jamTutup1 || '21:00',
      Jam_Buka_2_EDIT: l.jamBuka2 || '',
      Jam_Tutup_2_EDIT: l.jamTutup2 || ''
    }));
    if (lokasiRows.length === 0) {
      lokasiRows.push({ ID_Lokasi_JANGAN_UBAH: 'TOKO-01', Nama_Lokasi_EDIT: 'Cabang 01', Tipe_EDIT: 'CABANG', Radius_Meter_EDIT: 50, Jumlah_Shift_EDIT: 1, Jam_Buka_1_EDIT: '09:00', Jam_Tutup_1_EDIT: '21:00', Jam_Buka_2_EDIT: '', Jam_Tutup_2_EDIT: '' });
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lokasiRows), 'Master_Lokasi_EDIT');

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
  } catch (err) {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert('Error Export Excel: ' + (err && err.message ? err.message : String(err)));
    }
    throw err;
  }
};

export const importDataDariExcel = async (lokasiSaatIni, karyawanSaatIni) => {
  const res = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ],
    copyToCacheDirectory: true
  });

  if (res.canceled || !res.assets || res.assets.length === 0) {
    return null;
  }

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

  let lokasiBaru = [...lokasiSaatIni];
  let karyawanBaru = [...karyawanSaatIni];

  const sheetLokName = wb.SheetNames.find((n) => n.startsWith('Master_Lokasi'));
  if (sheetLokName) {
    const rawLok = XLSX.utils.sheet_to_json(wb.Sheets[sheetLokName]);
    if (rawLok.length > 0) {
      lokasiBaru = rawLok.map((row, idx) => {
        const idLok = String(row.ID_Lokasi_JANGAN_UBAH || row.ID_Lokasi || `TOKO-${idx + 1}`).trim();
        const lama = lokasiSaatIni.find((l) => l.id === idLok);
        return {
          id: idLok,
          nama: String(row.Nama_Lokasi_EDIT || row.Nama_Lokasi || (lama ? lama.nama : `Cabang ${idx + 1}`)).trim(),
          tipe: String(row.Tipe_EDIT || row.Tipe || (lama ? lama.tipe : 'CABANG')).trim(),
          latitude: lama ? lama.latitude : -6.2,
          longitude: lama ? lama.longitude : 106.8,
          radiusMeter: Number(row.Radius_Meter_EDIT || row.Radius_Meter || 50),
          jumlahShift: Number(row.Jumlah_Shift_EDIT || row.Jumlah_Shift || 1),
          jamBuka1: String(row.Jam_Buka_1_EDIT || row.Jam_Buka_1 || '09:00').trim(),
          jamTutup1: String(row.Jam_Tutup_1_EDIT || row.Jam_Tutup_1 || '21:00').trim(),
          jamBuka2: String(row.Jam_Buka_2_EDIT || row.Jam_Buka_2 || '').trim(),
          jamTutup2: String(row.Jam_Tutup_2_EDIT || row.Jam_Tutup_2 || '').trim()
        };
      });
    }
  }

  const sheetKryName = wb.SheetNames.find((n) => n.startsWith('Master_Karyawan'));
  if (sheetKryName) {
    const rawKry = XLSX.utils.sheet_to_json(wb.Sheets[sheetKryName]);
    if (rawKry.length > 0) {
      karyawanBaru = rawKry
        .filter((row) => row.Nama_EDIT || row.Nama)
        .map((row, idx) => {
          const inputLok = String(row.ID_Lokasi_EDIT || row.ID_Lokasi || 'TOKO-01').trim();
          const cocokLok = lokasiBaru.find(
            (l) => l.id.toLowerCase() === inputLok.toLowerCase() || l.nama.toLowerCase() === inputLok.toLowerCase()
          );
          return {
            id: String(row.ID_Karyawan_JANGAN_UBAH || row.ID_Karyawan || `KRY-${Date.now()}-${idx}`).trim(),
            nama: String(row.Nama_EDIT || row.Nama).trim(),
            pin: String(row.PIN_EDIT || row.PIN || '1234').trim(),
            lokasiId: cocokLok ? cocokLok.id : inputLok,
            role: String(row.Role_EDIT || row.Role || 'TETAP').trim().toUpperCase(),
            kuotaLibur: Number(row.Kuota_Libur_EDIT || row.Kuota_Libur || 3),
            status: 'AKTIF'
          };
        });
    }
  }

  return { lokasiBaru, karyawanBaru };
};
