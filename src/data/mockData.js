export const PIN_ADMIN_DEFAULT = '9999';

// 19 Toko (18 Toko 1 Shift 10:00-22:00, 1 Toko 2 Shift 08:00-20:00 & 10:00-22:00) + 1 Kantor
export const DEFAULT_LOKASI = [
  {
    id: 'KANTOR-01',
    nama: 'Kantor Pusat (Homebase)',
    tipe: 'KANTOR',
    latitude: -6.2789,
    longitude: 106.7745,
    radiusMeter: 50,
    jumlahShift: 1,
    jamBuka1: '09:00',
    jamTutup1: '18:00',
    jamBuka2: '10:00',
    jamTutup2: '22:00'
  },
  ...Array.from({ length: 19 }, (_, index) => {
    const nomor = String(index + 1).padStart(2, '0');
    const isDuaShift = index === 0; // Toko 01 default 2 shift (bisa diubah kapan saja di Admin)
    return {
      id: `TOKO-${nomor}`,
      nama: index === 0 ? `Toko ${nomor} - Pusat` : `Toko ${nomor} - Cabang`,
      tipe: 'TOKO',
      latitude: -6.2789 + index * 0.001,
      longitude: 106.7745 + index * 0.001,
      radiusMeter: 50,
      jumlahShift: isDuaShift ? 2 : 1,
      jamBuka1: isDuaShift ? '08:00' : '10:00',
      jamTutup1: isDuaShift ? '20:00' : '22:00',
      jamBuka2: '10:00',
      jamTutup2: '22:00'
    };
  })
];

// 21 Karyawan Default (19 karyawan toko + 2 pengganti kantor) dengan PIN unik & kuota libur
export const DEFAULT_KARYAWAN = [
  { id: 'KRY-P1', nama: 'Pengganti 1 (Andi)', pin: '1001', lokasiId: 'KANTOR-01', role: 'PENGGANTI', kuotaLibur: 4 },
  { id: 'KRY-P2', nama: 'Pengganti 2 (Budi)', pin: '1002', lokasiId: 'KANTOR-01', role: 'PENGGANTI', kuotaLibur: 4 },
  { id: 'KRY-01A', nama: 'Karyawan Toko 01 (Shift 1)', pin: '1101', lokasiId: 'TOKO-01', role: 'TETAP', kuotaLibur: 4 },
  { id: 'KRY-01B', nama: 'Karyawan Toko 01 (Shift 2)', pin: '1102', lokasiId: 'TOKO-01', role: 'TETAP', kuotaLibur: 4 },
  ...Array.from({ length: 18 }, (_, index) => {
    const nomor = String(index + 2).padStart(2, '0');
    return {
      id: `KRY-${nomor}`,
      nama: `Karyawan Toko ${nomor}`,
      pin: String(1100 + index + 3),
      lokasiId: `TOKO-${nomor}`,
      role: 'TETAP',
      kuotaLibur: (index + 2) % 2 === 0 ? 3 : 4
    };
  })
];
