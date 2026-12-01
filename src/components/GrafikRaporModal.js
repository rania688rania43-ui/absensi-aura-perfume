import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView, Modal, SafeAreaView, Platform, StatusBar
} from 'react-native';

function GarisPenghubung({ x1, y1, x2, y2, warna, tebal = 2.5 }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const panjang = Math.sqrt(dx * dx + dy * dy);
  if (panjang < 1) return null;
  const sudut = (Math.atan2(dy, dx) * 180) / Math.PI;
  const tengahX = (x1 + x2) / 2;
  const tengahY = (y1 + y2) / 2;
  return (
    <View
      style={{
        position: 'absolute',
        left: tengahX - panjang / 2,
        top: tengahY - tebal / 2,
        width: panjang,
        height: tebal,
        backgroundColor: warna,
        transform: [{ rotate: `${sudut}deg` }],
      }}
    />
  );
}

function KanvasGrafik({ dataGrafikHarian, tipe, lebarKolom, tinggiPlot, tampilLabelAngka }) {
  const isJam = tipe === 'JAM';
  const minJam = 7 * 60;
  const maxJam = 24 * 60;

  const yDariMenit = (m) => {
    const clamped = Math.max(minJam, Math.min(maxJam + 120, Number(m) || minJam));
    const rasio = (clamped - minJam) / (maxJam - minJam);
    return Math.max(8, Math.min(tinggiPlot - 8, rasio * (tinggiPlot - 18) + 8));
  };

  const yDariPoin = (p) => {
    const clamped = Math.max(-30, Math.min(100, Number(p) || 0));
    const rasio = (100 - clamped) / 100;
    return Math.max(8, Math.min(tinggiPlot - 8, rasio * (tinggiPlot - 18) + 8));
  };

  const yLibur = tinggiPlot * 0.5;
  const totalLebar = Math.max(260, (dataGrafikHarian || []).length * lebarKolom);

  const patokanY = isJam
    ? [
        { label: '08:00', y: yDariMenit(8 * 60) },
        { label: '12:00', y: yDariMenit(12 * 60) },
        { label: '16:00', y: yDariMenit(16 * 60) },
        { label: '20:00', y: yDariMenit(20 * 60) },
        { label: '23:00', y: yDariMenit(23 * 60) },
      ]
    : [
        { label: '100', y: yDariPoin(100) },
        { label: '80', y: yDariPoin(80) },
        { label: '60', y: yDariPoin(60) },
        { label: '30', y: yDariPoin(30) },
        { label: '0', y: yDariPoin(0) },
      ];

  const daftarTitik = (dataGrafikHarian || []).map((d, idx) => {
    const x = idx * lebarKolom + lebarKolom / 2;
    if (d.statusHari === 'KERJA') {
      return {
        ...d,
        x,
        yOpen: yDariMenit(d.mOpen),
        yClose: d.mClose !== null && d.mClose !== undefined ? yDariMenit(d.mClose) : null,
        yPoin: yDariPoin(d.poinHari),
      };
    }
    return { ...d, x, yBerhenti: yLibur };
  });

  const garisOpen = [];
  const garisClose = [];
  const garisPoin = [];
  for (let i = 0; i < daftarTitik.length - 1; i += 1) {
    const a = daftarTitik[i];
    const b = daftarTitik[i + 1];
    if (a.statusHari === 'KERJA' && b.statusHari === 'KERJA') {
      if (isJam) {
        garisOpen.push({ key: `op-${i}`, x1: a.x, y1: a.yOpen, x2: b.x, y2: b.yOpen });
        if (a.yClose !== null && b.yClose !== null) {
          garisClose.push({ key: `cl-${i}`, x1: a.x, y1: a.yClose, x2: b.x, y2: b.yClose });
        }
      } else {
        garisPoin.push({ key: `pt-${i}`, x1: a.x, y1: a.yPoin, x2: b.x, y2: b.yPoin });
      }
    }
  }
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 38, height: tinggiPlot + 22, position: 'relative' }}>
        {patokanY.map((g) => (
          <Text key={g.label} style={[styles.yAxisText, { top: g.y - 6 }]}>
            {g.label}
          </Text>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={{ width: totalLebar, height: tinggiPlot + 22 }}>
          <View style={[styles.plotArea, { width: totalLebar, height: tinggiPlot }]}>
            {patokanY.map((g) => (
              <View key={g.label} style={[styles.gridLine, { top: g.y }]} />
            ))}

            {isJam && garisOpen.map((ln) => (
              <GarisPenghubung key={ln.key} x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2} warna="#16a34a" />
            ))}
            {isJam && garisClose.map((ln) => (
              <GarisPenghubung key={ln.key} x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2} warna="#2563eb" />
            ))}
            {!isJam && garisPoin.map((ln) => (
              <GarisPenghubung key={ln.key} x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2} warna="#7c3aed" />
            ))}

            {daftarTitik.map((t) => {
              if (t.statusHari === 'LIBUR') {
                return (
                  <View
                    key={`lbr-${t.hari}`}
                    style={[styles.dotStop, { left: t.x - 5, top: t.yBerhenti - 5, backgroundColor: '#94a3b8' }]}
                  />
                );
              }
              if (t.statusHari === 'ALPHA') {
                return (
                  <View
                    key={`alp-${t.hari}`}
                    style={[styles.dotStop, { left: t.x - 5, top: t.yBerhenti - 5, backgroundColor: '#dc2626' }]}
                  />
                );
              }
              if (t.statusHari !== 'KERJA') return null;

              if (isJam) {
                return (
                  <React.Fragment key={`wrk-${t.hari}`}>
                    <View style={[styles.dotWork, { left: t.x - 4, top: t.yOpen - 4, backgroundColor: '#16a34a' }]} />
                    {tampilLabelAngka && (
                      <Text style={[styles.pointValLabel, { left: t.x - 14, top: Math.max(0, t.yOpen - 15), color: '#15803d' }]}>
                        {t.jamOpenStr}
                      </Text>
                    )}
                    {t.yClose !== null && (
                      <>
                        <View style={[styles.dotWork, { left: t.x - 4, top: t.yClose - 4, backgroundColor: '#2563eb' }]} />
                        {tampilLabelAngka && (
                          <Text style={[styles.pointValLabel, { left: t.x - 14, top: Math.min(tinggiPlot - 12, t.yClose + 5), color: '#1d4ed8' }]}>
                            {t.jamCloseStr}
                          </Text>
                        )}
                      </>
                    )}
                  </React.Fragment>
                );
              }

              return (
                <React.Fragment key={`ptw-${t.hari}`}>
                  <View style={[styles.dotWork, { left: t.x - 4, top: t.yPoin - 4, backgroundColor: '#7c3aed' }]} />
                  {tampilLabelAngka && (
                    <Text style={[styles.pointValLabel, { left: t.x - 11, top: Math.max(0, t.yPoin - 15), color: '#6d28d9' }]}>
                      {t.poinHari}
                    </Text>
                  )}
                </React.Fragment>
              );
            })}
          </View>

          <View style={[styles.xAxisRow, { width: totalLebar }]}>
            {daftarTitik.map((t) => (
              <Text key={`x-${t.hari}`} style={[styles.xAxisText, { width: lebarKolom }]}>
                {t.hari}
              </Text>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
function KeteranganGrafik({ tipe }) {
  const isJam = tipe === 'JAM';
  return (
    <View style={styles.legendBox}>
      <Text style={styles.legendHeading}>
        {isJam ? 'Grafik berdasarkan jam' : 'Grafik berdasarkan poin'}
      </Text>
      <View style={styles.legendItemsRow}>
        {isJam ? (
          <>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, { backgroundColor: '#16a34a' }]} />
              <Text style={styles.legendText}>Open</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, { backgroundColor: '#2563eb' }]} />
              <Text style={styles.legendText}>Close</Text>
            </View>
          </>
        ) : (
          <View style={styles.legendItem}>
            <View style={[styles.legendLine, { backgroundColor: '#7c3aed' }]} />
            <Text style={styles.legendText}>Poin Harian</Text>
          </View>
        )}
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#94a3b8' }]} />
          <Text style={styles.legendText}>Libur</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#dc2626' }]} />
          <Text style={styles.legendText}>Libur Tanpa Persetujuan</Text>
        </View>
      </View>
    </View>
  );
}

export default function BagianGrafikRapor({ dataGrafikHarian, namaKaryawan, labelBulan }) {
  const [fullScreenTipe, setFullScreenTipe] = useState(null);
  const [skalaZoom, setSkalaZoom] = useState(1);

  const bukaLayarPenuh = (tipe) => {
    setSkalaZoom(1.4);
    setFullScreenTipe(tipe);
  };

  const ubahZoom = (delta) => {
    setSkalaZoom((prev) => Math.max(0.8, Math.min(2.6, Number((prev + delta).toFixed(1)))));
  };

  return (
    <View>
      <TouchableOpacity style={styles.chartCard} activeOpacity={0.85} onPress={() => bukaLayarPenuh('JAM')}>
        <View style={styles.chartTopRow}>
          <Text style={styles.chartTitle}>📈 Grafik Jam Open & Close</Text>
          <Text style={styles.zoomHint}>🔍 Perbesar</Text>
        </View>
        <KanvasGrafik
          dataGrafikHarian={dataGrafikHarian}
          tipe="JAM"
          lebarKolom={18}
          tinggiPlot={120}
          tampilLabelAngka={false}
        />
        <KeteranganGrafik tipe="JAM" />
      </TouchableOpacity>

      <TouchableOpacity style={styles.chartCard} activeOpacity={0.85} onPress={() => bukaLayarPenuh('POIN')}>
        <View style={styles.chartTopRow}>
          <Text style={styles.chartTitle}>📊 Grafik Poin Harian</Text>
          <Text style={styles.zoomHint}>🔍 Perbesar</Text>
        </View>
        <KanvasGrafik
          dataGrafikHarian={dataGrafikHarian}
          tipe="POIN"
          lebarKolom={18}
          tinggiPlot={110}
          tampilLabelAngka={false}
        />
        <KeteranganGrafik tipe="POIN" />
      </TouchableOpacity>

      <Modal
        visible={!!fullScreenTipe}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setFullScreenTipe(null)}
      >
        <SafeAreaView style={styles.fsContainer}>
          <View style={styles.fsHeader}>
            <TouchableOpacity style={styles.fsBackBtn} onPress={() => setFullScreenTipe(null)}>
              <Text style={styles.fsBackText}>← Kembali</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, marginHorizontal: 8 }}>
              <Text style={styles.fsTitle} numberOfLines={1}>
                {fullScreenTipe === 'JAM' ? '📈 Grafik Jam Kerja' : '📊 Grafik Poin Harian'}
              </Text>
              <Text style={styles.fsSub} numberOfLines={1}>{namaKaryawan} • {labelBulan}</Text>
            </View>
            <View style={styles.zoomControlRow}>
              <TouchableOpacity style={styles.zoomBtn} onPress={() => ubahZoom(-0.3)}>
                <Text style={styles.zoomBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.zoomPctText}>{Math.round(skalaZoom * 100)}%</Text>
              <TouchableOpacity style={styles.zoomBtn} onPress={() => ubahZoom(0.3)}>
                <Text style={styles.zoomBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.fsBody}>
            <View style={styles.fsChartBox}>
              <KanvasGrafik
                dataGrafikHarian={dataGrafikHarian}
                tipe={fullScreenTipe || 'JAM'}
                lebarKolom={Math.round(28 * skalaZoom)}
                tinggiPlot={Math.round(240 * Math.min(1.5, skalaZoom))}
                tampilLabelAngka={skalaZoom >= 1.2}
              />
              <KeteranganGrafik tipe={fullScreenTipe || 'JAM'} />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  chartCard: { backgroundColor: '#fff', borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#e5dcd2' },
  chartTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  chartTitle: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  zoomHint: { fontSize: 10, fontWeight: 'bold', color: '#2980b9', backgroundColor: '#eff6ff', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  yAxisText: { position: 'absolute', right: 4, fontSize: 9, color: '#64748b', fontWeight: '600' },
  plotArea: { backgroundColor: '#faf8f5', borderLeftWidth: 1, borderBottomWidth: 1, borderColor: '#cbd5e1', position: 'relative' },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#e2e8f0' },
  dotWork: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  dotStop: { position: 'absolute', width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: '#fff' },
  pointValLabel: { position: 'absolute', fontSize: 8, fontWeight: 'bold' },
  xAxisRow: { flexDirection: 'row', alignItems: 'center', height: 20 },
  xAxisText: { textAlign: 'center', fontSize: 9, color: '#475569', fontWeight: '600' },
  legendBox: { marginTop: 8, paddingTop: 7, borderTopWidth: 1, borderColor: '#f1f5f9' },
  legendHeading: { fontSize: 10, fontWeight: 'bold', color: '#475569', marginBottom: 4 },
  legendItemsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendLine: { width: 14, height: 3, borderRadius: 2 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontSize: 10, color: '#334155', fontWeight: '600' },
  fsContainer: { flex: 1, backgroundColor: '#faf8f5' },
  fsHeader: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#2c2520',
    paddingHorizontal: 12, paddingBottom: 12,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 14,
  },
  fsBackBtn: { backgroundColor: '#8c6239', paddingVertical: 8, paddingHorizontal: 11, borderRadius: 8 },
  fsBackText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  fsTitle: { color: '#f5d08a', fontWeight: 'bold', fontSize: 14 },
  fsSub: { color: '#d7ccc8', fontSize: 11 },
  zoomControlRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3f352e', borderRadius: 8, padding: 3 },
  zoomBtn: { backgroundColor: '#8c6239', width: 28, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  zoomBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  zoomPctText: { color: '#fff', fontSize: 11, fontWeight: 'bold', paddingHorizontal: 6 },
  fsBody: { padding: 14 },
  fsChartBox: { backgroundColor: '#fff', padding: 12, borderRadius: 12, elevation: 2 },
});
