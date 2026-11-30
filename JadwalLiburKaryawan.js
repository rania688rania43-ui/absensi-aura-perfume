import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, Modal, TextInput, StyleSheet, Alert
} from 'react-native';
import KalenderLibur from '../components/KalenderLibur';
import { hitungRaporKaryawan } from '../utils/absenHelper';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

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

export default function JadwalLiburKaryawan({
  daftarKaryawan = [],
  daftarLokasi = [],
  riwayatAbsen = [],
  daftarLibur = [],
  waktuSekarang,
  onAjukanBanyakLibur,
  onAjukanHapusLibur,
}) {
  const karyawanAktifList = daftarKaryawan.filter((k) => k.status !== 'RESIGN');
  const [karyawanDipilihId, setKaryawanDipilihId] = useState(karyawanAktifList[0]?.id || '');
  const [modalPilihNama, setModalPilihNama] = useState(false);
  const [modalPilihTanggal, setModalPilihTanggal] = useState(false);
  const [bulanKalender, setBulanKalender] = useState(waktuSekarang.getMonth());
  const [tahunKalender, setTahunKalender] = useState(waktuSekarang.getFullYear());
  const [tanggalTerpilih, setTanggalTerpilih] = useState([]);
  const [jenisPengajuan, setJenisPengajuan] = useState('Libur Rutin');
  const [keteranganTambahan, setKeteranganTambahan] = useState('');

  const karyawanTerpilih = karyawanAktifList.find((k) => k.id === karyawanDipilihId) || karyawanAktifList[0];
  const bulanTahunStr = `${NAMA_BULAN[bulanKalender]} ${tahunKalender}`;
  const rapor = karyawanTerpilih
    ? hitungRaporKaryawan(karyawanTerpilih, riwayatAbsen, daftarLibur, bulanTahunStr)
    : { kuotaLibur: 3, liburTerpakai: 0, sisaLibur: 3 };

  const totalSetelahAjukan = rapor.liburTerpakai + tanggalTerpilih.length;
  const kelebihanHari = Math.max(0, totalSetelahAjukan - rapor.kuotaLibur);
  const melebihiKuota = tanggalTerpilih.length > 0 && kelebihanHari > 0;

  const toggleTanggal = (tglLabel) => {
    setTanggalTerpilih((prev) =>
      prev.includes(tglLabel) ? prev.filter((x) => x !== tglLabel) : [...prev, tglLabel]
    );
  };

  const kirimPengajuan = () => {
    if (!karyawanTerpilih) {
      Alert.alert('Pilih Nama', 'Silakan pilih nama Anda terlebih dahulu.');
      return;
    }
    if (tanggalTerpilih.length === 0) {
      Alert.alert('Tanggal Kosong', 'Ketuk kolom tanggal lalu tandai minimal 1 kotak tanggal pada kalender.');
      return;
    }
    const lokAsal = daftarLokasi.find((l) => l.id === karyawanTerpilih.lokasiId);
    const labelMelebihi = melebihiKuota ? ' [⚠️ Melebihi Kuota Libur]' : '';
    const alasanFinal = `[${jenisPengajuan}]${labelMelebihi}${keteranganTambahan.trim() ? ' - ' + keteranganTambahan.trim() : ''}`;

    const daftarBaru = tanggalTerpilih.map((tglStr, idx) => {
      const [dd, mm, yyyy] = tglStr.split('/');
      return {
        id: `LBR-${Date.now()}-${idx}`,
        karyawanId: karyawanTerpilih.id,
        karyawanNama: karyawanTerpilih.nama,
        namaKaryawan: karyawanTerpilih.nama,
        lokasiNama: lokAsal?.nama || '-',
        namaLokasiAsal: lokAsal?.nama || '-',
        tanggal: `${yyyy}-${mm}-${dd}`,
        tanggalDiminta: tglStr,
        jenisLibur: jenisPengajuan,
        melebihiKuota,
        alasan: alasanFinal,
        status: 'MENUNGGU',
      };
    });

    if (onAjukanBanyakLibur) {
      onAjukanBanyakLibur(daftarBaru);
    }
    setTanggalTerpilih([]);
    setKeteranganTambahan('');
    Alert.alert(
      'Pengajuan Terkirim ✅',
      `${daftarBaru.length} tanggal (${jenisPengajuan}) untuk ${karyawanTerpilih.nama} telah dikirim ke Admin untuk disetujui.`
    );
  };
