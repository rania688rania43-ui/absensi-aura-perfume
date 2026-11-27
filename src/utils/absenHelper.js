export const hitungJarakMeter = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
};

// Hitung selisih telat dalam menit dibanding jam buka shift
export const hitungKeterlambatan = (jamAbsenStr, jamJadwalStr) => {
  if (!jamAbsenStr || !jamJadwalStr) return { telatMenit: 0, status: 'TEPAT WAKTU' };
  const [jamA, menitA] = jamAbsenStr.split(':').map(Number);
  const [jamJ, menitJ] = jamJadwalStr.split(':').map(Number);
  const totalMenitAbsen = jamA * 60 + menitA;
  const totalMenitJadwal = jamJ * 60 + menitJ;
  const selisih = totalMenitAbsen - totalMenitJadwal;
  if (selisih > 0) {
    return { telatMenit: selisih, status: `TERLAMBAT (${selisih} mnt)` };
  }
  return { telatMenit: 0, status: 'TEPAT WAKTU' };
};

// Validasi Anti-Absen Berkali-kali per hari
export const cekStatusAbsenHariIni = (riwayatAbsen, karyawanId, tanggalStr, lokasiId, modeTugas) => {
  const logHariIni = riwayatAbsen.filter(
    (r) => r.karyawanId === karyawanId && r.tanggal === tanggalStr
  );

  // Khusus mode Renovasi: boleh beberapa toko berbeda dalam sehari, tapi maksimal 1x per toko
  if (modeTugas === 'RENOVASI') {
    const sudahRenovasiTokoIni = logHariIni.some(
      (r) => r.jenis === 'RENOVASI TOKO' && r.lokasiId === lokasiId
    );
    return { sudahMasuk: sudahRenovasiTokoIni, sudahPulang: true, logMasuk: null };
  }

  const logMasuk = logHariIni.find((r) => ['BUKA TOKO', 'MASUK KANTOR'].includes(r.jenis));
  const logPulang = logHariIni.find((r) => ['CLOSING TOKO', 'PULANG KANTOR'].includes(r.jenis));
  return {
    sudahMasuk: !!logMasuk,
    sudahPulang: !!logPulang,
    logMasuk
  };
};

// Kalkulator Rapor Kinerja & Jatah Libur per Karyawan dalam 1 Bulan
export const hitungRaporKaryawan = (karyawan, riwayatAbsen, daftarLibur, bulanTahunStr) => {
  const logBulan = riwayatAbsen.filter(
    (r) => r.karyawanId === karyawan.id && r.bulanTahun === bulanTahunStr
  );

  const absenMasuk = logBulan.filter((r) => ['BUKA TOKO', 'MASUK KANTOR'].includes(r.jenis));
  const jumlahTepatWaktu = absenMasuk.filter((r) => (r.telatMenit || 0) === 0).length;
  const jumlahTerlambat = absenMasuk.filter((r) => (r.telatMenit || 0) > 0).length;
  const totalMenitTelat = absenMasuk.reduce((acc, cur) => acc + (cur.telatMenit || 0), 0);
  const jumlahRenovasi = logBulan.filter((r) => r.jenis === 'RENOVASI TOKO').length;

  const liburDisetujui = daftarLibur.filter(
    (l) =>
      l.karyawanId === karyawan.id &&
      l.status === 'DISETUJUI' &&
      l.bulanTahun === bulanTahunStr
  );
  const liburTerpakai = liburDisetujui.length;
  const sisaLibur = Math.max(0, (karyawan.kuotaLibur || 3) - liburTerpakai);

  const skorDisiplin =
    absenMasuk.length === 0
      ? 100
      : Math.round((jumlahTepatWaktu / absenMasuk.length) * 100);

  return {
    totalHadir: absenMasuk.length,
    jumlahTepatWaktu,
    jumlahTerlambat,
    totalMenitTelat,
    jumlahRenovasi,
    liburTerpakai,
    kuotaLibur: karyawan.kuotaLibur || 3,
    sisaLibur,
    skorDisiplin
  };
};
