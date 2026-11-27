import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, TextInput } from 'react-native';

export default function PinPadModal({
  visible,
  judul,
  subJudul,
  isAdmin = false,
  onBatal,
  onSubmitPin,
  onSubmitBantuan
}) {
  const [pin, setPin] = useState('');
  const [modeBantuan, setModeBantuan] = useState(false);
  const [namaBantuan, setNamaBantuan] = useState('');

  useEffect(() => {
    if (visible) {
      setPin('');
      setModeBantuan(false);
      setNamaBantuan('');
    }
  }, [visible]);

  const tekanAngka = (angka) => {
    if (pin.length >= 4) return;
    const pinBaru = pin + angka;
    setPin(pinBaru);
    if (pinBaru.length === 4) {
      setTimeout(() => {
        onSubmitPin(pinBaru);
        setPin('');
      }, 150);
    }
  };

  const tombolAngka = new Array(
    new Array('1', '2', '3'),
    new Array('4', '5', '6'),
    new Array('7', '8', '9'),
    new Array('C', '0', '⌫')
  );

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalBg}>
        <View style={styles.modalCard}>
          <Text style={styles.title}>{judul}</Text>
          <Text style={styles.sub}>{subJudul}</Text>

          {!modeBantuan ? (
            <View>
              <View style={styles.dotsRow}>
                {new Array(0, 1, 2, 3).map((idx) => (
                  <View key={idx} style={[styles.dotBox, pin.length > idx && styles.dotFilled]}>
                    <Text style={styles.dotText}>{pin.length > idx ? '●' : ''}</Text>
                  </View>
                ))}
              </View>

              {tombolAngka.map((baris, rIdx) => (
                <View key={rIdx} style={styles.keyRow}>
                  {baris.map((btn) => (
                    <TouchableOpacity
                      key={btn}
                      style={[styles.keyBtn, (btn === 'C' || btn === '⌫') && styles.keyAction]}
                      onPress={() => {
                        if (btn === 'C') setPin('');
                        else if (btn === '⌫') setPin(pin.slice(0, -1));
                        else tekanAngka(btn);
                      }}
                    >
                      <Text style={[styles.keyText, (btn === 'C' || btn === '⌫') && { color: '#8c6239' }]}>
                        {btn}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <View>
              <TextInput
                style={styles.input}
                placeholder="Ketik Nama Staf Bantuan..."
                value={namaBantuan}
                onChangeText={setNamaBantuan}
              />
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => onSubmitBantuan(namaBantuan)}
              >
                <Text style={styles.btnText}>MASUK MODE BANTUAN</Text>
              </TouchableOpacity>
            </View>
          )}

          {!isAdmin && (
            <TouchableOpacity onPress={() => setModeBantuan(!modeBantuan)} style={{ marginTop: 12 }}>
              <Text style={styles.linkText}>
                {modeBantuan ? '← Kembali ke Papan PIN Angka' : '🆘 Staf Bantuan Pusat (Belum Punya PIN)?'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.btnBatal} onPress={onBatal}>
            <Text style={styles.btnText}>Batal</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', padding: 20, borderRadius: 16, alignItems: 'center' },
  title: { fontSize: 16, fontWeight: 'bold', color: '#2c2520', textAlign: 'center' },
  sub: { fontSize: 12, color: '#666', marginBottom: 14, textAlign: 'center' },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginBottom: 18 },
  dotBox: { width: 44, height: 48, borderRadius: 10, borderWidth: 1.5, borderColor: '#d0c4b6', justifyContent: 'center', alignItems: 'center', backgroundColor: '#faf8f5' },
  dotFilled: { borderColor: '#8c6239', backgroundColor: '#f3e5d8' },
  dotText: { fontSize: 18, color: '#8c6239' },
  keyRow: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  keyBtn: { width: 72, height: 54, borderRadius: 12, backgroundColor: '#f4f0eb', justifyContent: 'center', alignItems: 'center', elevation: 1 },
  keyAction: { backgroundColor: '#e9dfd4' },
  keyText: { fontSize: 22, fontWeight: 'bold', color: '#2c2520' },
  input: { width: 250, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 10 },
  btnPrimary: { backgroundColor: '#8c6239', padding: 12, borderRadius: 8, width: 250, alignItems: 'center' },
  btnBatal: { marginTop: 14, backgroundColor: '#444', paddingVertical: 10, paddingHorizontal: 28, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  linkText: { color: '#8c6239', fontSize: 12, fontWeight: 'bold', textAlign: 'center' }
});
