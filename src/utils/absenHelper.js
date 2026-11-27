export const hitungJarakMeter = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
};

const keMenit = (jamStr) => {
  const bagian = String(jamStr || '00:00').split(':');
  return Number(bagian.at(0) || 0) * 60 + Number(bagian.at(1) || 0);
};

// Evaluasi status waktu masuk/buka toko dan pulang/closing toko secara akurat
export const evaluasiWaktuAbsen = (jenisAksi, jamAbsenStr, jamBukaStr, jamTutupStr) => {
  const mAbsen = keMenit(jamAbsenStr);
  const mBuka = keMenit(jamBukaStr || '10:00');
  const mTutup = keMenit(jamTutupStr || '22:00');

  if (jenisAksi === 'CLOSING TOKO' || jenisAksi === 'PULANG KANTOR') {
    if (mAbsen < mTutup) {
      const selisihAwal = mTutup - mAbsen;
      return {
        telatMenit: 0,
        status: `PULANG AWAL ${selisihAwal} MENIT`,
        diLuarJam: selisihAwal > 120
      };
    }
    const selisihLembur = mAbsen - mTutup;
    if (selisihLembur > 30) {
      return {
        telatMenit: 0,
        status: `LEMBUR ${selisihLembur} MENIT`,
        diLuarJam: false
      };
    }
    return {
      telatMenit: 0,
      status: 'CLOSING NORMAL',
      diLuarJam: false
    };
  }

  // Untuk BUKA TOKO / MASUK KANTOR / RENOVASI TOKO
  if (mAbsen < mBuka - 60 || mAbsen > mTutup) {
    return {
      telatMenit: 0,
      status: 'DI LUAR JAM KERJA',
      diLuarJam: true
    };
  }
  if (mAbsen < mBuka) {
    const selisihDatangAwal = mBuka - mAbsen;
    return {
      telatMenit: 0,
      status: `DATANG AWAL ${selisihDatangAwal} MENIT`,
      diLuarJam: false
    };
  }
  const telatMenit = mAbsen - mBuka;
  return {
    telatMenit,
    status: telatMenit > 0 ? `TERLAMBAT ${telatMenit} MENIT` : 'TEPAT WAKTU',
    diLuarJam: false
  };
};

export const cekStatusAbsenHariIni = (riwayatAbsen, karyawanId, tanggalStr, lokasiId, modeKantor = 'TOKO') => {
  if (modeKantor === 'RENOVASI') {
    const logRenov = riwayatAbsen.find(
      (r) => r.karyawanId === karyawanId && r.tanggal === tanggalStr && r.lokasiId === lokasiId && r.jenis === 'RENOVASI TOKO'
    );
    return { sudahMasuk: !!logRenov, sudahPulang: !!logRenov, logMasuk: logRenov };
  }
  const logMasuk = riwayatAbsen.find(
    (r) => r.karyawanId === karyawanId && r.tanggal === tanggalStr && (r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR')
  );
  const logPulang = riwayatAbsen.find(
    (r) => r.karyawanId === karyawanId && r.tanggal === tanggalStr && (r.jenis === 'CLOSING TOKO' || r.jenis === 'PULANG KANTOR')
  );
  return { sudahMasuk: !!logMasuk, sudahPulang: !!logPulang, logMasuk, logPulang };
};

export const hitungRaporKaryawan = (karyawan, riwayatAbsen, daftarLibur, bulanTahunStr) => {
  const logBulanIni = riwayatAbsen.filter(
    (r) => r.karyawanId === karyawan.id && r.bulanTahun === bulanTahunStr
  );
  const absenMasuk = logBulanIni.filter((r) => r.jenis === 'BUKA TOKO' || r.jenis === 'MASUK KANTOR');
  const jumlahTerlambat = absenMasuk.filter((r) => (r.telatMenit || 0) > 0).length;
  const totalMenitTelat = absenMasuk.reduce((acc, r) => acc + (r.telatMenit || 0), 0);
  const jumlahTepatWaktu = absenMasuk.length - jumlahTerlambat;
  const jumlahRenovasi = logBulanIni.filter((r) => r.jenis === 'RENOVASI TOKO').length;

  const liburDisetujui = daftarLibur.filter(
    (l) => l.karyawanId === karyawan.id && l.bulanTahun === bulanTahunStr && l.status === 'DISETUJUI'
  ).length;
  const kuotaLibur = karyawan.kuotaLibur || 3;
  const sisaLibur = Math.max(0, kuotaLibur - liburDisetujui);
  const skorDisiplin = absenMasuk.length === 0 ? 100 : Math.round((jumlahTepatWaktu / absenMasuk.length) * 100);

  return {
    totalHadir: absenMasuk.length,
    jumlahTepatWaktu,
    jumlahTerlambat,
    totalMenitTelat,
    jumlahRenovasi,
    kuotaLibur,
    liburTerpakai: liburDisetujui,
    sisaLibur,
    skorDisiplin
  };
};
