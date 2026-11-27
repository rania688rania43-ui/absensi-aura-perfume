import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal } from 'react-native';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = new Array('Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab');

const cocokkanTanggal = (strTgl, hari, bulan1, tahun) => {
  if (!strTgl) return false;
  const bersih = String(strTgl).trim();
  const partsSlash = bersih.split('/');
  if (partsSlash.length === 3) {
    return Number(partsSlash.at(0)) === hari && Number(partsSlash.at(1)) === bulan1 && Number(partsSlash.at(2)) === tahun;
  }
  const partsDash = bersih.split('-');
  if (partsDash.length === 3) {
    return Number(partsDash.at(2)) === hari && Number(partsDash.at(1)) === bulan1 && Number(partsDash.at(0)) === tahun;
  }
  return false;
};

export default function KalenderLibur({
  daftarLibur,
  daftarKaryawan = new Array(),
  daftarLokasi = new Array(),
  waktuSekarang,
  tampilkanDaftarKaryawan = false
}) {
  const [bulanIdx, setBulanIdx] = useState(waktuSekarang.getMonth());
  const [tahun, setTahun] = useState(waktuSekarang.getFullYear());
  const [detailTanggal, setDetailTanggal] = useState(null);
  const [detailKaryawan, setDetailKaryawan] = useState(null);

  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const hariPertama = new Date(tahun, bulanIdx, 1).getDay();

  const gantiBulan = (arah) => {
    let bBaru = bulanIdx + arah;
    let tBaru = tahun;
    if (bBaru < 0) { bBaru = 11; tBaru -= 1; }
    if (bBaru > 11) { bBaru = 0; tBaru += 1; }
    setBulanIdx(bBaru);
    setTahun(tBaru);
  };

  const kotakKosong = Array.from({ length: hariPertama }, (_, i) => i);
  const daftarTanggal = Array.from({ length: jumlahHari }, (_, i) => i + 1);

  const liburBulanIni = (daftarLibur || []).filter((l) => {
    if (l.status === 'DITOLAK') return false;
    return daftarTanggal.some((tgl) => cocokkanTanggal(l.tanggalDiminta, tgl, bulanIdx + 1, tahun));
  });

  const warnaTitik = (status) => {
    if (status === 'DISETUJUI') return '#2980b9';
    if (status === 'AJUKAN HAPUS') return '#8e44ad';
    return '#f1c40f';
  };
