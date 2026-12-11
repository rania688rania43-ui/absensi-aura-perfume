export const DEFAULT_BOBOT_POIN = {
  ontime: 100,
  telatDasar: 90,
  potonganPerMenit: 1,
  bonusLembur: 20,
  dinasLapangan: 100,
  bantuanToko: 70,
  bonusPerbaikan: 15,
  standbyPusat: 50,
  tutupCepat: -30,
  tidakClosing: -30,
  alpha: 0,
};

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
  if (s.includes('T')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return formatTanggalBaku(d);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const cocokSlash = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (cocokSlash) {
    const hari = String(cocokSlash.at(1)).padStart(2, '0');
    const bulan = String(cocokSlash.at(2)).padStart(2, '0');
    const thnRaw = String(cocokSlash.at(3));
    const tahun = thnRaw.length === 2 ? `20${thnRaw}` : thnRaw;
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

export function formatJamBersih(jamVal, fallback = '00:00') {
  if (!jamVal) return fallback;
  const s = String(jamVal).trim();
  if (s.includes('T')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      if (s.startsWith('1899-') || s.startsWith('1900-')) {
        const wibMs = d.getTime() + 7 * 3600000 + 7 * 60000 + 12000;
        const wibDate = new Date(wibMs);
        return `${String(wibDate.getUTCHours()).padStart(2, '0')}:${String(wibDate.getUTCMinutes()).padStart(2, '0')}`;
      }
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  const cocok = s.match(/(\d{1,2}):(\d{2})/);
  if (cocok) {
    return `${String(cocok.at(1)).padStart(2, '0')}:${cocok.at(2)}`;
  }
  return s.slice(0, 5) || fallback;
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
  const bersih = formatJamBersih(jamStr, '00:00');
  const bagian = bersih.split(':');
  const jam = Number(bagian.at(0)) || 0;
  const menit = Number(bagian.at(1)) || 0;
  return jam * 60 + menit;
}

export function evaluasiWaktuAbsen(jenis, jamSekarang, jamBuka, jamTutup, toleransiMenit = 0) {
  const mSkrg = keMenit(jamSekarang);
  const mBuka = keMenit(jamBuka);
  const mTutup = keMenit(jamTutup);
  const batasToleransi = Number(toleransiMenit) || 0;

  if (jenis === 'BUKA TOKO' || jenis === 'MASUK KANTOR') {
    const selisih = mSkrg - mBuka;
    if (selisih < 0) {
      return { telatMenit: 0, statusTelat: `DATANG AWAL ${Math.abs(selisih)} MENIT`, diLuarJam: false };
    }
    if (selisih <= batasToleransi) {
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

const isLogBantuan = (a) =>
  String(a?.statusTelat || '').toUpperCase().includes('BANTUAN') ||
  String(a?.keterangan || '').toUpperCase().includes('BANTUAN');

const isLogRenovasi = (a) =>
  Boolean(a?.modeRenovasi) ||
  String(a?.statusTelat || '').toUpperCase().includes('RENOVASI') ||
  String(a?.statusTelat || '').toUpperCase().includes('DINAS');

const isLogLemburShift = (a) =>
  Boolean(a?.isShiftLembur) || String(a?.keterangan || '').toUpperCase().includes('SHIFT 1 + LEMBUR');

export function hitungRaporKaryawan(
  karyawan,
  daftarAbsen,
  daftarLibur,
  tahunBulanPrefix = null,
  bobotPoin = DEFAULT_BOBOT_POIN,
  daftarPerbaikan = []
) {
  const skr = new Date();
  const prefixBaku =
    tahunBulanPrefix && /^\d{4}-\d{2}$/.test(String(tahunBulanPrefix))
      ? String(tahunBulanPrefix)
      : `${skr.getFullYear()}-${String(skr.getMonth() + 1).padStart(2, '0')}`;

  const bobot = {
    ontime: Number(bobotPoin?.ontime ?? DEFAULT_BOBOT_POIN.ontime),
    telatDasar: Number(bobotPoin?.telatDasar ?? bobotPoin?.telat ?? DEFAULT_BOBOT_POIN.telatDasar),
    potonganPerMenit: Number(bobotPoin?.potonganPerMenit ?? DEFAULT_BOBOT_POIN.potonganPerMenit),
    bonusLembur: Number(bobotPoin?.bonusLembur ?? DEFAULT_BOBOT_POIN.bonusLembur),
    dinasLapangan: Number(bobotPoin?.dinasLapangan ?? DEFAULT_BOBOT_POIN.dinasLapangan),
    bantuanToko: Number(bobotPoin?.bantuanToko ?? DEFAULT_BOBOT_POIN.bantuanToko),
    bonusPerbaikan: Number(bobotPoin?.bonusPerbaikan ?? DEFAULT_BOBOT_POIN.bonusPerbaikan),
    standbyPusat: Number(bobotPoin?.standbyPusat ?? DEFAULT_BOBOT_POIN.standbyPusat),
    tutupCepat: Number(bobotPoin?.tutupCepat ?? -30),
    tidakClosing: Number(bobotPoin?.tidakClosing ?? -30),
    alpha: Number(bobotPoin?.alpha ?? DEFAULT_BOBOT_POIN.alpha),
  };
  const isPengganti =
    String(karyawan.role || '').toUpperCase() === 'PENGGANTI' ||
    String(karyawan.lokasiId || '').toUpperCase().includes('PUSAT') ||
    String(karyawan.lokasiId || '').toUpperCase().includes('STANDBY');

  const absenBulanIni = (daftarAbsen || []).filter(
    (a) =>
      String(a.karyawanId) === String(karyawan.id) &&
      normalisasiTanggalStr(a.tanggal).startsWith(prefixBaku)
  );

  const absenMasukBulan = absenBulanIni.filter(
    (a) =>
      (a.jenis === 'BUKA TOKO' || a.jenis === 'MASUK KANTOR') &&
      !String(a.statusTelat || '').toUpperCase().includes('TIDAK HADIR')
  );
  const absenClosingBulan = absenBulanIni.filter(
    (a) => a.jenis === 'CLOSING TOKO' || a.jenis === 'PULANG KANTOR'
  );

  const liburBulan = (daftarLibur || []).filter(
    (l) =>
      String(l.karyawanId) === String(karyawan.id) &&
      (l.status === 'DISETUJUI' || l.status === 'AJUKAN HAPUS') &&
      normalisasiTanggalStr(l.tanggalDiminta || l.tanggal).startsWith(prefixBaku)
  );

  const setTglLibur = new Set(liburBulan.map((l) => normalisasiTanggalStr(l.tanggalDiminta || l.tanggal)));
  const hariMasuk = new Set(absenMasukBulan.map((a) => normalisasiTanggalStr(a.tanggal))).size;
  const hariLibur = setTglLibur.size;

  const [thnStr, blnStr] = prefixBaku.split('-');
  const thnNum = Number(thnStr);
  const blnNum = Number(blnStr);
  const totalHariBulan = new Date(thnNum, blnNum, 0).getDate();
  const isBulanIni = thnNum === skr.getFullYear() && blnNum === skr.getMonth() + 1;
  const isBulanDepan = thnNum > skr.getFullYear() || (thnNum === skr.getFullYear() && blnNum > skr.getMonth() + 1);
  const tglHariIniStr = formatTanggalBaku(skr);
  const sudahMasukHariIni = absenMasukBulan.some((a) => normalisasiTanggalStr(a.tanggal) === tglHariIniStr);
  const hariBerjalan = isBulanDepan
    ? 0
    : isBulanIni
    ? Math.max(0, skr.getDate() - (sudahMasukHariIni ? 0 : 1))
    : totalHariBulan;

  const hariLiburSudahLewat = liburBulan.filter((l) => {
    const t = normalisasiTanggalStr(l.tanggalDiminta || l.tanggal);
    return !isBulanIni || t < tglHariIniStr || (t === tglHariIniStr && sudahMasukHariIni);
  }).length;
  const tidakMasukTotal = Math.max(0, hariBerjalan - hariMasuk);
  const alphaTanpaKeterangan = isPengganti ? 0 : Math.max(0, tidakMasukTotal - hariLiburSudahLewat);

  const setTglBantuanUnik = new Set(
    absenMasukBulan.filter((a) => isLogRenovasi(a) && isLogBantuan(a)).map((a) => normalisasiTanggalStr(a.tanggal))
  );
  const kaliBantuanToko = setTglBantuanUnik.size;
  const poinBantuanToko = kaliBantuanToko * bobot.bantuanToko;

  const setTglDinasUnik = new Set(
    absenMasukBulan
      .filter((a) => isLogRenovasi(a) && !isLogBantuan(a) && !setTglBantuanUnik.has(normalisasiTanggalStr(a.tanggal)))
      .map((a) => normalisasiTanggalStr(a.tanggal))
  );
  const kaliDinasLapangan = setTglDinasUnik.size;
  const poinDinasLapangan = kaliDinasLapangan * bobot.dinasLapangan;

  const perbaikanSelesaiBulan = (daftarPerbaikan || []).filter(
    (p) =>
      String(p.status || '').toUpperCase() === 'SELESAI' &&
      String(p.teknisiId) === String(karyawan.id) &&
      normalisasiTanggalStr(p.tanggalSelesai || p.tanggalLapor).startsWith(prefixBaku)
  );
  const kaliPerbaikanSelesai = perbaikanSelesaiBulan.length;
  const poinPerbaikan = kaliPerbaikanSelesai * bobot.bonusPerbaikan;
  const setTglAdaPerbaikan = new Set(
    perbaikanSelesaiBulan.map((p) => normalisasiTanggalStr(p.tanggalSelesai || p.tanggalLapor))
  );
  const logStandbyPusatList = absenMasukBulan.filter((a) => !isLogRenovasi(a) && a.jenis === 'MASUK KANTOR');
  const kaliKantorJadiLapangan = logStandbyPusatList.filter((a) =>
    setTglAdaPerbaikan.has(normalisasiTanggalStr(a.tanggal))
  ).length;
  const kaliStandbyPusat = Math.max(0, logStandbyPusatList.length - kaliKantorJadiLapangan);
  const poinStandbyPusat = kaliStandbyPusat * bobot.standbyPusat;
  const poinDinasTotalGabung = poinDinasLapangan + kaliKantorJadiLapangan * bobot.dinasLapangan;

  const bersihkanMenitTelat = (itemLog) => {
    if (!itemLog || itemLog.dikoreksiAdmin) return 0;
    const st = String(itemLog.statusTelat || '').toUpperCase();
    if (st.includes('TEPAT WAKTU') || st.includes('DATANG AWAL') || st.includes('BUKA NORMAL')) return 0;
    let m = Number(itemLog.telatMenit) || 0;
    if (m >= 1440) m = m % 1440;
    if (m < 0) return 0;
    return Math.min(240, m);
  };

  const mapTelatPerHari = new Map();
  absenMasukBulan.forEach((a) => {
    if (isLogRenovasi(a) || a.jenis === 'MASUK KANTOR') return;
    const menit = bersihkanMenitTelat(a);
    if (menit <= 0) return;
    const tglKey = `${normalisasiTanggalStr(a.tanggal)}_${Number(a.shift || 1)}`;
    const lama = mapTelatPerHari.get(tglKey);
    if (!lama || menit > bersihkanMenitTelat(lama)) {
      mapTelatPerHari.set(tglKey, a);
    }
  });
  const logTelatList = Array.from(mapTelatPerHari.values());
  const kaliTelat = logTelatList.length;
  const jumlahOntime = Math.max(0, hariMasuk - kaliTelat - kaliDinasLapangan - kaliBantuanToko - kaliStandbyPusat);
  const totalTelatMenit = logTelatList.reduce((acc, a) => acc + bersihkanMenitTelat(a), 0);
  const poinTelat = logTelatList.reduce(
    (acc, a) => acc + Math.max(0, bobot.telatDasar - bersihkanMenitTelat(a) * bobot.potonganPerMenit),
    0
  );

  const logDatangReguler = absenMasukBulan.filter((a) => !isLogRenovasi(a) && a.jenis !== 'MASUK KANTOR');
  const rataMenitDatangPagi =
    logDatangReguler.length > 0
      ? Math.round(
          logDatangReguler.reduce((acc, a) => acc + keMenit(formatJamBersih(a.jamServer || a.jam, '10:00')), 0) /
            logDatangReguler.length
        )
      : 9999;

  const kaliLemburShift = absenMasukBulan.filter((a) => isLogLemburShift(a)).length;
  const poinLembur = kaliLemburShift * bobot.bonusLembur;

  const kaliTutupCepat = absenClosingBulan.filter(
    (a) => !isLogRenovasi(a) && !a.dikoreksiAdmin && String(a.statusTelat || '').toUpperCase().includes('PULANG AWAL')
  ).length;

  const dKemarin = new Date(skr.getFullYear(), skr.getMonth(), skr.getDate() - 1);
  const batasSudahLewatBaku = skr.getHours() < 7 ? formatTanggalBaku(dKemarin) : formatTanggalBaku(skr);

  let kaliTidakClosing = 0;
  const setTglTidakClosing = new Set();
  absenMasukBulan.forEach((masukLog) => {
    if (isLogRenovasi(masukLog) || masukLog.jenis === 'MASUK KANTOR') return;
    const tglMasuk = normalisasiTanggalStr(masukLog.tanggal);
    const shiftMasuk = Number(masukLog.shift || 1);
    const isLmbr = isLogLemburShift(masukLog);
    const closingCocok = (daftarAbsen || []).find(
      (c) =>
        (c.jenis === 'CLOSING TOKO' || c.jenis === 'PULANG KANTOR') &&
        normalisasiTanggalStr(c.tanggal) === tglMasuk &&
        (isLmbr || Number(c.shift || 1) === shiftMasuk) &&
        (String(c.lokasiId) === String(masukLog.lokasiId) ||
          String(c.namaLokasi) === String(masukLog.namaLokasi))
    );
    if (closingCocok) {
      if (String(closingCocok.statusTelat || '').toUpperCase().includes('TIDAK CLOSING')) {
        kaliTidakClosing += 1;
        setTglTidakClosing.add(tglMasuk);
      }
    } else if (tglMasuk < batasSudahLewatBaku) {
      kaliTidakClosing += 1;
      setTglTidakClosing.add(tglMasuk);
    }
  });
  const dataGrafikHarian = [];
  for (let h = 1; h <= totalHariBulan; h += 1) {
    const tglStr = `${prefixBaku}-${String(h).padStart(2, '0')}`;
    const masukHari = absenMasukBulan.find((a) => normalisasiTanggalStr(a.tanggal) === tglStr);
    const tutupHari = absenClosingBulan.find((a) => normalisasiTanggalStr(a.tanggal) === tglStr);

    if (masukHari) {
      const jamOpenStr = formatJamBersih(masukHari.jamServer || masukHari.jam, '10:00');
      const mOpen = keMenit(jamOpenStr);
      const tlt = isLogRenovasi(masukHari) ? 0 : bersihkanMenitTelat(masukHari);
      const prbHariIni = perbaikanSelesaiBulan.filter(
        (p) => normalisasiTanggalStr(p.tanggalSelesai || p.tanggalLapor) === tglStr
      ).length;
      let poinHari = isLogRenovasi(masukHari)
        ? isLogBantuan(masukHari)
          ? bobot.bantuanToko
          : bobot.dinasLapangan
        : masukHari.jenis === 'MASUK KANTOR'
        ? prbHariIni > 0
          ? bobot.dinasLapangan
          : bobot.standbyPusat
        : tlt > 0
        ? Math.max(0, bobot.telatDasar - tlt * bobot.potonganPerMenit)
        : bobot.ontime;
      if (isLogLemburShift(masukHari)) poinHari += bobot.bonusLembur;
      if (prbHariIni > 0) poinHari += prbHariIni * bobot.bonusPerbaikan;

      let jamCloseStr = null;
      let mClose = null;
      if (tutupHari && !String(tutupHari.statusTelat || '').toUpperCase().includes('TIDAK CLOSING')) {
        jamCloseStr = formatJamBersih(tutupHari.jamServer || tutupHari.jam, '22:00');
        let mc = keMenit(jamCloseStr);
        if (mc < 420) mc += 1440;
        mClose = mc;
        if (!isLogRenovasi(tutupHari) && !tutupHari.dikoreksiAdmin && String(tutupHari.statusTelat || '').toUpperCase().includes('PULANG AWAL')) {
          poinHari += bobot.tutupCepat;
        }
      } else if (setTglTidakClosing.has(tglStr)) {
        poinHari += bobot.tidakClosing;
      }

      dataGrafikHarian.push({
        hari: h,
        tglStr,
        statusHari: 'KERJA',
        jamOpenStr,
        mOpen,
        jamCloseStr,
        mClose,
        poinHari,
      });
    } else if (setTglLibur.has(tglStr)) {
      dataGrafikHarian.push({ hari: h, tglStr, statusHari: 'LIBUR' });
    } else if (!isPengganti && !isBulanDepan && tglStr < tglHariIniStr) {
      dataGrafikHarian.push({ hari: h, tglStr, statusHari: 'ALPHA', poinHari: bobot.alpha });
    } else {
      dataGrafikHarian.push({ hari: h, tglStr, statusHari: 'BELUM' });
    }
  }

  const poinOntime = jumlahOntime * bobot.ontime;
  const poinTutupCepat = kaliTutupCepat * bobot.tutupCepat;
  const poinTidakClosing = kaliTidakClosing * bobot.tidakClosing;
  const poinAlpha = alphaTanpaKeterangan * bobot.alpha;
  const totalPoin =
    poinOntime +
    poinDinasTotalGabung +
    poinBantuanToko +
    poinPerbaikan +
    poinStandbyPusat +
    poinTelat +
    poinLembur +
    poinTutupCepat +
    poinTidakClosing +
    poinAlpha;

  return {
    hariHadir: hariMasuk,
    totalHadir: hariMasuk,
    tidakMasukTotal,
    liburTerpakai: hariLibur,
    alphaTanpaKeterangan,
    jumlahTepatWaktu: jumlahOntime,
    jumlahOntime,
    kaliTelat,
    jumlahTerlambat: kaliTelat,
    kaliLemburShift,
    kaliTutupCepat,
    kaliTidakClosing,
    totalTelatMenit,
    totalMenitTelat: totalTelatMenit,
    rataMenitDatangPagi,
    bobot,
    poinOntime,
    poinTelat,
    poinLembur,
    poinTutupCepat,
    poinTidakClosing,
    poinAlpha,
    totalPoin,
    skorDisiplin: totalPoin,
    dataGrafikHarian,
    logBulanIni: absenBulanIni,
  };
}
