import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export const exportDataKeExcel = async ({
  daftarLokasi,
  daftarKaryawan,
  riwayatAbsen,
  daftarLibur,
  bulanFilter
}) => {
  const wb = XLSX.utils.book_new();

  // 1. TAB RAPOR KINERJA (LAPORAN SAJA)
  const raporRows = daftarKaryawan.map((k) => {
    const absenK = riwayatAbsen.filter((a) => a.karyawanId === k.id && a.bulanTahun === bulanFilter);
    const liburK = daftarLibur.filter((l) => l.karyawanId === k.id && l.bulanTahun === bulanFilter && l.status === 'DISETUJUI');
    const hariHadir = new Set(absenK.filter((a) => a.jenis === 'MASUK').map((a) => a.tanggal)).size;
    const totalTelat = absenK.reduce((acc, cur) => acc + (cur.telatMenit || 0), 0);
    const jatah = k.kuotaLibur || 3;
    const sisaLibur = jatah - liburK.length;
    const lokasi = daftarLokasi.find((l) => l.id === k.lokasiId);

    return {
      Nama_Karyawan: k.nama,
      Status: k.role,
      Penempatan: lokasi ? lokasi.nama : '-',
      Total_Hadir_Hari: hariHadir,
      Total_Telat_Menit: totalTelat,
      Jatah_Libur_Bulanan: jatah,
      Libur_Terpakai: liburK.length,
      Sisa_Jatah_Libur: sisaLibur,
      Keterangan_Libur: sisaLibur < 0 ? `OVER LIMIT (${Math.abs(sisaLibur)} Hari)` : 'AMAN'
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(raporRows), 'Rapor_Kinerja (LAPORAN)');

  // 2. TAB LOG ABSENSI HARIAN (LAPORAN SAJA)
  const logRows = riwayatAbsen
    .filter((a) => a.bulanTahun === bulanFilter)
    .map((a) => ({
      Tanggal: a.tanggal,
      Jam: a.jam,
      Nama_Karyawan: a.karyawan,
      Cabang_Lokasi: a.namaLokasi,
      Jenis_Absen: a.jenis,
      Shift: `Shift ${a.shift}`,
      Status_Waktu: a.statusTelat,
      Status_GPS: a.statusRadius,
      Alamat_Terdeteksi: a.alamat
    }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logRows), 'Log_Absensi (LAPORAN)');

  // 3. TAB MASTER KARYAWAN (BOLEH EDIT)
  const karyawanRows = daftarKaryawan.map((k) => {
    const lok = daftarLokasi.find((l) => l.id === k.lokasiId);
    return {
      'ID_Karyawan [JANGAN_UBAH]': k.id,
      'Nama [BOLEH_EDIT]': k.nama,
      'PIN [BOLEH_EDIT]': String(k.pin),
      'ID_Lokasi [KODE_TOKO]': k.lokasiId,
      'Nama_Cabang [INFO_SAJA]': lok ? lok.nama : '',
      'Role [TETAP/PENGGANTI]': k.role,
      'Kuota_Libur [BOLEH_EDIT]': k.kuotaLibur || 3
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(karyawanRows), 'Master_Karyawan (EDIT)');

  // 4. TAB MASTER LOKASI (BOLEH EDIT)
  const lokasiRows = daftarLokasi.map((l) => ({
    'ID_Lokasi [JANGAN_UBAH]': l.id,
    'Nama_Lokasi [BOLEH_EDIT]': l.nama,
    'Tipe [PUSAT/CABANG]': l.tipe,
    'Radius_Meter [BOLEH_EDIT]': l.radiusMeter,
    'Jumlah_Shift [1_ATAU_2]': l.jumlahShift,
    'Jam_Buka_1 [BOLEH_EDIT]': l.jamBuka1,
    'Jam_Tutup_1 [BOLEH_EDIT]': l.jamTutup1,
    'Jam_Buka_2 [BOLEH_EDIT]': l.jamBuka2 || '',
    'Jam_Tutup_2 [BOLEH_EDIT]': l.jamTutup2 || ''
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lokasiRows), 'Master_Lokasi (EDIT)');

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
    const resp = await fetch(res.assets.uri);
    const buf = await resp.arrayBuffer();
    wb = XLSX.read(buf, { type: 'array' });
  } else {
    const base64 = await FileSystem.readAsStringAsync(res.assets.uri, {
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
        const idLok = String(row['ID_Lokasi [JANGAN_UBAH]'] || row.ID_Lokasi || `TOKO-${idx + 1}`).trim();
        const lama = lokasiSaatIni.find((l) => l.id === idLok);
        return {
          id: idLok,
          nama: String(row['Nama_Lokasi [BOLEH_EDIT]'] || row.Nama_Lokasi || (lama ? lama.nama : `Cabang ${idx + 1}`)).trim(),
          tipe: String(row['Tipe [PUSAT/CABANG]'] || row.Tipe || (lama ? lama.tipe : 'CABANG')).trim(),
          latitude: lama ? lama.latitude : -6.2,
          longitude: lama ? lama.longitude : 106.8,
          radiusMeter: Number(row['Radius_Meter [BOLEH_EDIT]'] || row.Radius_Meter || 50),
          jumlahShift: Number(row['Jumlah_Shift [1_ATAU_2]'] || row.Jumlah_Shift || 1),
          jamBuka1: String(row['Jam_Buka_1 [BOLEH_EDIT]'] || row.Jam_Buka_1 || '09:00').trim(),
          jamTutup1: String(row['Jam_Tutup_1 [BOLEH_EDIT]'] || row.Jam_Tutup_1 || '21:00').trim(),
          jamBuka2: String(row['Jam_Buka_2 [BOLEH_EDIT]'] || row.Jam_Buka_2 || '').trim(),
          jamTutup2: String(row['Jam_Tutup_2 [BOLEH_EDIT]'] || row.Jam_Tutup_2 || '').trim()
        };
      });
    }
  }

  const sheetKryName = wb.SheetNames.find((n) => n.startsWith('Master_Karyawan'));
  if (sheetKryName) {
    const rawKry = XLSX.utils.sheet_to_json(wb.Sheets[sheetKryName]);
    if (rawKry.length > 0) {
      karyawanBaru = rawKry
        .filter((row) => row['Nama [BOLEH_EDIT]'] || row.Nama)
        .map((row, idx) => {
          const inputLok = String(row['ID_Lokasi [KODE_TOKO]'] || row.ID_Lokasi || 'TOKO-01').trim();
          const cocokLok = lokasiBaru.find(
            (l) => l.id.toLowerCase() === inputLok.toLowerCase() || l.nama.toLowerCase() === inputLok.toLowerCase()
          );
          return {
            id: String(row['ID_Karyawan [JANGAN_UBAH]'] || row.ID_Karyawan || `KRY-${Date.now()}-${idx}`).trim(),
            nama: String(row['Nama [BOLEH_EDIT]'] || row.Nama).trim(),
            pin: String(row['PIN [BOLEH_EDIT]'] || row.PIN || '1234').trim(),
            lokasiId: cocokLok ? cocokLok.id : inputLok,
            role: String(row['Role [TETAP/PENGGANTI]'] || row.Role || 'TETAP').trim().toUpperCase(),
            kuotaLibur: Number(row['Kuota_Libur [BOLEH_EDIT]'] || row.Kuota_Libur || 3),
            status: 'AKTIF'
          };
        });
    }
  }

  return { lokasiBaru, karyawanBaru };
};
