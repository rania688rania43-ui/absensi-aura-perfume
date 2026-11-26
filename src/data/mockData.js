// Data Cabang (Pilot Test Kampung Utan & Kantor Pusat)
export const DATA_CABANG = [
  {
    id: 'CBG-00',
    nama: 'Kantor Pusat Aura Perfume',
    alamat: 'Pondok Pinang, Kebayoran Lama, Jakarta Selatan',
    latitude: -6.2789,
    longitude: 106.7745,
    radiusMeter: 50,
  },
  {
    id: 'CBG-01',
    nama: 'Aura Perfume - Kampung Utan',
    alamat: 'Jl. WR Supratman, Kampung Utan, Ciputat Timur',
    latitude: -6.2995,
    longitude: 106.7485,
    radiusMeter: 50,
  }
];

// Data Pengguna & Karyawan dengan Jatah Libur Berbeda
export const DATA_KARYAWAN = [
  {
    id: 'ADM-01',
    nama: 'Owner Aura Perfume',
    username: 'owner',
    password: '123',
    role: 'OWNER',
    idCabang: 'ALL',
    jabatan: 'Owner Pusat',
    jamMasuk: '09:00',
    jamPulang: '17:00',
    toleransiMenit: 15,
    jatahLibur: 0,
    liburTerpakai: 0,
    statusAktif: true,
  },
  {
    id: 'KPL-01',
    nama: 'Rina (Kepala Cabang)',
    username: 'admin_kut',
    password: '123',
    role: 'ADMIN_CABANG',
    idCabang: 'CBG-01',
    jabatan: 'Admin Cabang Kampung Utan',
    jamMasuk: '09:00',
    jamPulang: '18:00',
    toleransiMenit: 10,
    jatahLibur: 4,
    liburTerpakai: 1,
    statusAktif: true,
  },
  {
    id: 'KRY-01',
    nama: 'Siti Aminah',
    username: 'siti',
    password: '123',
    role: 'KARYAWAN',
    idCabang: 'CBG-01',
    jabatan: 'Beauty Advisor / SPG',
    jamMasuk: '09:00',
    jamPulang: '18:00',
    toleransiMenit: 10,
    jatahLibur: 3, // Jatah libur berbeda tiap karyawan
    liburTerpakai: 1,
    statusAktif: true,
  },
  {
    id: 'MOB-01',
    nama: 'Andi Pratama (Tim Mobile 1)',
    username: 'mobile1',
    password: '123',
    role: 'TIM_MOBILE',
    idCabang: 'MOBILE',
    jabatan: 'Karyawan Pengganti / Mobile',
    jamMasuk: '09:00',
    jamPulang: '18:00',
    toleransiMenit: 15,
    jatahLibur: 4,
    liburTerpakai: 0,
    statusAktif: true,
  },
  {
    id: 'MOB-02',
    nama: 'Budi Santoso (Tim Mobile 2)',
    username: 'mobile2',
    password: '123',
    role: 'TIM_MOBILE',
    idCabang: 'MOBILE',
    jabatan: 'Karyawan Pengganti / Mobile',
    jamMasuk: '09:00',
    jamPulang: '18:00',
    toleransiMenit: 15,
    jatahLibur: 2,
    liburTerpakai: 0,
    statusAktif: true,
  }
];

// Penugasan Harian Khusus 2 Karyawan Tim Mobile
export const PENUGASAN_MOBILE_HARI_INI = {
  'MOB-01': {
    idTugas: 'TGS-001',
    namaLokasi: 'Aura Perfume - Kampung Utan',
    alamat: 'Jl. WR Supratman, Kampung Utan, Ciputat Timur',
    latitude: -6.2995,
    longitude: 106.7485,
    radiusMeter: 50,
    keterangan: 'Menggantikan karyawan libur shift pagi-sore di Cabang Kampung Utan',
  },
  'MOB-02': {
    idTugas: 'TGS-002',
    namaLokasi: 'Kantor Pusat Aura Perfume',
    alamat: 'Pondok Pinang, Jakarta Selatan',
    latitude: -6.2789,
    longitude: 106.7745,
    radiusMeter: 50,
    keterangan: 'Bantuan operasional & pengecekan perlengkapan di Kantor Pusat',
  }
};

