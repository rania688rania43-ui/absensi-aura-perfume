import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, TextInput, StyleSheet, Alert, Platform } from 'react-native';

export default function PinPadModal({
  visible,
  judul,
  subjudul,
  subJudul,
  isAdminMode = false,
  isAdmin = false,
  recoveryCodeServer = 'AURA2026',
  onClose,
  onBatal,
  onSubmitPin,
  onResetPinAdminSukses,
}) {
  const [pin, setPin] = useState('');
  const [modeLupaPin, setModeLupaPin] = useState(false);
  const [inputRecovery, setInputRecovery] = useState('');
  const [pinAdminBaru, setPinAdminBaru] = useState('');

  const tutupPapan = onClose || onBatal || (() => {});
  const teksSubjudul = subjudul || subJudul || 'Ketuk 4 angka PIN Anda';
  const modeAdmin = isAdminMode || isAdmin;

  useEffect(() => {
    if (!visible) {
      setPin('');
      setModeLupaPin(false);
      setInputRecovery('');
      setPinAdminBaru('');
    }
  }, [visible]);

  const tampilkanPesan = (jdl, isi) => {
    if (Platform.OS === 'web') {
      window.alert(`${jdl}: ${isi}`);
    } else {
      Alert.alert(jdl, isi);
    }
  };

  const tekanAngka = (angka) => {
    if (pin.length >= 4) return;
    const baru = pin + angka;
    setPin(baru);
    if (baru.length === 4) {
      setTimeout(() => {
        const hasil = onSubmitPin(baru);
        if (hasil === false) {
          setPin('');
        }
      }, 120);
    }
  };

  const hapusSatu = () => setPin((prev) => prev.slice(0, -1));

  const prosesMasuk = () => {
    if (pin.length < 4) {
      tampilkanPesan('PIN Kurang', 'Masukkan 4 angka PIN Anda.');
      return;
    }
    const hasil = onSubmitPin(pin);
    if (hasil === false) {
      setPin('');
    }
  };

  const prosesResetPinAdmin = () => {
    const kodeValid = String(recoveryCodeServer || 'AURA2026').trim().toUpperCase();
    if (inputRecovery.trim().toUpperCase() !== kodeValid) {
      tampilkanPesan('Kode Pemulihan Salah', 'Periksa Kode Pemulihan di lembar Pengaturan_Admin pada catatan Google Anda.');
      return;
    }
    if (!/^\d{4}$/.test(pinAdminBaru.trim())) {
      tampilkanPesan('PIN Baru Tidak Valid', 'PIN Admin baru harus berupa 4 angka.');
      return;
    }
    if (onResetPinAdminSukses) {
      onResetPinAdminSukses(pinAdminBaru.trim());
    }
    tampilkanPesan('Berhasil', 'PIN Admin baru telah disimpan!');
    setModeLupaPin(false);
    setPin('');
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={tutupPapan}>
      <View style={styles.overlay}>
        <View style={styles.box}>
          <Text style={styles.title}>{modeLupaPin ? '🔑 Pemulihan PIN Admin' : judul}</Text>
          <Text style={styles.sub}>
            {modeLupaPin
              ? 'Masukkan Kode Pemulihan dari lembar Pengaturan_Admin di catatan Google'
              : teksSubjudul}
          </Text>

          {modeLupaPin ? (
            <View style={{ width: '100%' }}>
              <Text style={styles.label}>Kode Pemulihan Catatan Google</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: AURA2026"
                autoCapitalize="characters"
                value={inputRecovery}
                onChangeText={setInputRecovery}
              />
              <Text style={styles.label}>Buat PIN Admin Baru (4 Angka)</Text>
              <TextInput
                style={styles.input}
                placeholder="Masukkan 4 angka PIN baru"
                keyboardType="numeric"
                maxLength={4}
                value={pinAdminBaru}
                onChangeText={setPinAdminBaru}
              />
              <TouchableOpacity style={styles.btnPrimary} onPress={prosesResetPinAdmin}>
                <Text style={styles.btnPrimaryText}>Simpan PIN Admin Baru</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnLink} onPress={() => setModeLupaPin(false)}>
                <Text style={styles.btnLinkText}>← Kembali ke Papan Ketik PIN</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.dotsRow}>
{(new Array(0, 1, 2, 3)).map((i) => (
                  <View
                    key={i}
                    style={[styles.dot, i < pin.length && styles.dotActive]}
                  />
                ))}
              </View>

              <View style={styles.grid}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.key,
                      t === 'OK' && styles.keyOk,
                      t === '⌫' && styles.keyDel,
                    ]}
                    onPress={() => {
                      if (t === '⌫') hapusSatu();
                      else if (t === 'OK') prosesMasuk();
                      else tekanAngka(t);
                    }}
                  >
                    <Text style={[styles.keyText, (t === 'OK' || t === '⌫') && { color: '#fff' }]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {modeAdmin && (
                <TouchableOpacity style={styles.btnLink} onPress={() => setModeLupaPin(true)}>
                  <Text style={styles.btnLinkText}>❓ Lupa PIN Admin?</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={styles.btnBatal} onPress={tutupPapan}>
                <Text style={styles.btnBatalText}>← Batal / Kembali</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  box: { width: '100%', maxWidth: 360, backgroundColor: '#fff', borderRadius: 20, padding: 22, alignItems: 'center', elevation: 6 },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  sub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 16 },
  dotsRow: { flexDirection: 'row', gap: 14, marginBottom: 18 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#cbd5e1' },
  dotActive: { backgroundColor: '#8c6239', borderColor: '#8c6239' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, width: 250 },
  key: { width: 72, height: 54, borderRadius: 14, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
  keyOk: { backgroundColor: '#15803d' },
  keyDel: { backgroundColor: '#dc2626' },
  keyText: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  btnLink: { marginTop: 14, paddingVertical: 6 },
  btnLinkText: { color: '#8c6239', fontSize: 13, fontWeight: '700' },
  btnBatal: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 28, backgroundColor: '#f1f5f9', borderRadius: 10 },
  btnBatalText: { color: '#334155', fontWeight: '800', fontSize: 13 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: '#f8fafc', marginBottom: 6 },
  btnPrimary: { backgroundColor: '#8c6239', paddingVertical: 12, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
