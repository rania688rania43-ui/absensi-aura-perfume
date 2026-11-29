export function formatTanggalBaku(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (isNaN(d.getTime())) return '';
  const thn = d.getFullYear();
  const bln = String(d.getMonth() + 1).padStart(2, '0');
  const tgl = String(d.getDate()).padStart(2, '0');
  return `${thn}-${bln}-${tgl}`;
}

export function normalisasiTanggalStr(tglStr) {
  const s = String(tglStr || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const cocokSlash = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (cocokSlash) {
    const hari = cocokSlash.padStart(2, '0');
    const bulan = cocokSlash.padStart(2, '0');
    const tahun = cocokSlash.length === 2 ? `20${cocokSlash}` : cocokSlash;
    return `${tahun}-${bulan}-${hari}`;
  }
  return s;
}

export function formatTanggalTampil(tglStr) {
  const baku = normalisasiTanggalStr(tglStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(baku)) return tglStr || '-';
  const [thn, bln, hari] = baku.split('-');
  return `${hari}/${bln}/${thn}`;
}

export function hitungJarakMeter(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = (Number(lat1) * Math.PI) / 180;
  const p2 = (Number(lat2) * Math.PI) / 180;
  const dp = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dl = ((Number(lon2) - Number(lon1)) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return Math.round(R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))));
}

export function keMenit(jamStr) {
  const bagian = String(jamStr || '00:00').split(':');
  return Number(bagian || 0) * 60 + Number(bagian || 0);
}

export function evaluasiWaktuAbsen(jenis, jamSekarang, jamBuka, jamTutup) {
  const mSkrg = keMenit(jamSekarang);
  const mBuka = keMenit(jamBuka);
  const mTutup = keMenit(jamTutup);

  if (jenis === 'BUKA TOKO' || jenis === 'MASUK KANTOR') {
    const selisih = mSkrg - mBuka;
    if (selisih < 0) {
      return { telatMenit: 0, statusTelat: `DATANG AWAL ${Math.abs(selisih)} MENIT`, diLuarJam: false };
    }
    if (selisih === 0) {
      return { telatMenit: 0, statusTelat: 'TEPAT WAKTU', diLuarJam: false };
    }
    return { telatMenit: selisih, statusTelat: `TERLAMBAT ${selisih} MENIT`, diLuarJam: true };
  }

  let mSkrgDisesuaikan = mSkrg;
  if (mTutup >= 1080 && mSkrg < 360) {
    mSkrgDisesuaikan = mSkrg + 1440;
  }
  const selisihTutup = mSkrgDisesuaikan - mTutup;
  if (selisihTutup < 0) {
    return { telatMenit: 0, statusTelat: `PULANG AWAL ${Math.abs(selisihTutup)} MENIT`, diLuarJam: true };
  }
  if (selisihTutup > 30) {
    return { telatMenit: 0, statusTelat: `LEMBUR ${selisihTutup} MENIT`, diLuarJam: false };
  }
  return { telatMenit: 0, statusTelat: 'CLOSING NORMAL', diLuarJam: false };
}

export function hitungRaporKaryawan(karyawan, daftarAbsen, daftarLibur) {
  const absenK = daftarAbsen.filter((a) => a.karyawanId === karyawan.id);
  const liburDisetujui = daftarLibur.filter(
    (l) => l.karyawanId === karyawan.id && (l.status === 'DISETUJUI' || l.status === 'AJUKAN HAPUS')
  );
  const absenMasuk = absenK.filter((a) => a.jenis === 'BUKA TOKO' || a.jenis === 'MASUK KANTOR');
  const hariHadir = new Set(absenMasuk.map((a) => normalisasiTanggalStr(a.tanggal))).size;
  const totalTelatMenit = absenMasuk.reduce((acc, a) => acc + (Number(a.telatMenit) || 0), 0);
  const kaliTelat = absenMasuk.filter((a) => (Number(a.telatMenit) || 0) > 0).length;
  const jatahLibur = Number(karyawan.jatahLibur) || 3;
  const sisaLibur = Math.max(0, jatahLibur - liburDisetujui.length);
  const skorDisiplin =
    absenMasuk.length === 0 ? 100 : Math.max(0, Math.round(100 - kaliTelat * 5 - totalTelatMenit * 0.2));

  return { hariHadir, totalTelatMenit, kaliTelat, liburTerpakai: liburDisetujui.length, sisaLibur, skorDisiplin };
}
