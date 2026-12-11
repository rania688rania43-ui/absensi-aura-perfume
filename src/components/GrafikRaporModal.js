import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';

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

function KanvasGrafik({
  dataGrafikHarian,
  tipe,
  lebarKolom,
  tinggiPlot,
  hariTerpilih,
  onPilihHari,
}) {
  const isOpen = tipe === 'OPEN';
  const isClose = tipe === 'CLOSE';
  const isPoin = tipe === 'POIN';

  const minMenit = isOpen ? 8 * 60 : 19 * 60;
  const maxMenit = isOpen ? 14 * 60 : 25 * 60;

  // Jam terkecil di BAWAH, jam terbesar di ATAS
  const yDariMenit = (m) => {
    const val = Number(m) || minMenit;
    const clamped = Math.max(minMenit, Math.min(maxMenit, val));
    const rasio = (clamped - minMenit) / (maxMenit - minMenit);
    const areaTinggi = tinggiPlot - 28;
    return tinggiPlot - 14 - rasio * areaTinggi;
  };

  // Poin terkecil (-30) di BAWAH, poin terbesar (100) di ATAS
  const yDariPoin = (p) => {
    const val = Number(p) || 0;
    const clamped = Math.max(-30, Math.min(100, val));
    const rasio = (clamped - -30) / (100 - -30);
    const areaTinggi = tinggiPlot - 28;
    return tinggiPlot - 14 - rasio * areaTinggi;
  };

  const yBerhenti = tinggiPlot * 0.5;
  const totalLebar = Math.max(280, (dataGrafikHarian || []).length * lebarKolom);
  const warnaGaris = isOpen ? '#16a34a' : isClose ? '#2563eb' : '#7c3aed';

  const patokanY = isOpen
    ? [
        { label: '14:00', y: yDariMenit(14 * 60) },
        { label: '13:00', y: yDariMenit(13 * 60) },
        { label: '12:00', y: yDariMenit(12 * 60) },
        { label: '11:00', y: yDariMenit(11 * 60) },
        { label: '10:00', y: yDariMenit(10 * 60) },
        { label: '09:00', y: yDariMenit(9 * 60) },
        { label: '08:00', y: yDariMenit(8 * 60) },
      ]
    : isClose
    ? [
        { label: '01:00', y: yDariMenit(25 * 60) },
        { label: '24:00', y: yDariMenit(24 * 60) },
        { label: '23:00', y: yDariMenit(23 * 60) },
        { label: '22:00', y: yDariMenit(22 * 60) },
        { label: '21:00', y: yDariMenit(21 * 60) },
        { label: '20:00', y: yDariMenit(20 * 60) },
        { label: '19:00', y: yDariMenit(19 * 60) },
      ]
    : [
        { label: '100', y: yDariPoin(100) },
        { label: '75', y: yDariPoin(75) },
        { label: '50', y: yDariPoin(50) },
        { label: '25', y: yDariPoin(25) },
        { label: '0', y: yDariPoin(0) },
        { label: '-30', y: yDariPoin(-30) },
      ];
  const daftarTitik = (dataGrafikHarian || []).map((d, idx) => {
    const x = idx * lebarKolom + lebarKolom / 2;
    if (d.statusHari === 'KERJA') {
      const yVal = isOpen
        ? yDariMenit(d.mOpen)
        : isClose
        ? d.mClose !== null && d.mClose !== undefined
          ? yDariMenit(d.mClose)
          : null
        : yDariPoin(d.poinHari);
      const labelTitik = isOpen
        ? d.jamOpenStr || ''
        : isClose
        ? d.jamCloseStr || ''
        : `${d.poinHari ?? 0}`;
      return { ...d, x, yVal, labelTitik };
    }
    return { ...d, x, yVal: null, yStop: yBerhenti, labelTitik: '' };
  });

  const daftarGaris = [];
  for (let i = 0; i < daftarTitik.length - 1; i += 1) {
    const a = daftarTitik[i];
    const b = daftarTitik[i + 1];
    if (a.statusHari === 'KERJA' && b.statusHari === 'KERJA' && a.yVal !== null && b.yVal !== null) {
      daftarGaris.push({ key: `ln-${tipe}-${i}`, x1: a.x, y1: a.yVal, x2: b.x, y2: b.yVal });
    }
  }

  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 42, height: tinggiPlot + 24, position: 'relative' }}>
        {patokanY.map((g) => (
          <Text key={g.label} style={[styles.yAxisText, { top: g.y - 6 }]}>
            {g.label}
          </Text>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={{ width: totalLebar, height: tinggiPlot + 24 }}>
          <View style={[styles.plotArea, { width: totalLebar, height: tinggiPlot }]}>
            {patokanY.map((g) => (
              <View key={g.label} style={[styles.gridLine, { top: g.y }]} />
            ))}

            {daftarGaris.map((ln) => (
              <GarisPenghubung key={ln.key} x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2} warna={warnaGaris} />
            ))}

            {daftarTitik.map((t) => {
              const aktifHari = hariTerpilih === t.hari;
              if (t.statusHari === 'LIBUR' || t.statusHari === 'ALPHA') {
                const bgStop = t.statusHari === 'LIBUR' ? '#94a3b8' : '#dc2626';
                return (
                  <TouchableOpacity
                    key={`stp-${tipe}-${t.hari}`}
                    activeOpacity={0.75}
                    onPress={() => onPilihHari && onPilihHari(t)}
                    style={[
                      styles.dotStop,
                      {
                        left: t.x - (aktifHari ? 7 : 5),
                        top: t.yStop - (aktifHari ? 7 : 5),
                        width: aktifHari ? 14 : 10,
                        height: aktifHari ? 14 : 10,
                        borderRadius: 7,
                        backgroundColor: bgStop,
                      },
                    ]}
                  />
                );
              }
              if (t.statusHari !== 'KERJA' || t.yVal === null) return null;
              return (
                <React.Fragment key={`wrk-${tipe}-${t.hari}`}>
                  {t.labelTitik ? (
                    <Text
                      style={[
                        styles.pointValLabel,
                        {
                          left: t.x - 16,
                          top: Math.max(2, t.yVal - 15),
                          color: isPoin && Number(t.poinHari) < 0 ? '#dc2626' : warnaGaris,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {t.labelTitik}
                    </Text>
                  ) : null}
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => onPilihHari && onPilihHari(t)}
                    style={[
                      styles.dotWork,
                      {
                        left: t.x - (aktifHari ? 6 : 4.5),
                        top: t.yVal - (aktifHari ? 6 : 4.5),
                        width: aktifHari ? 12 : 9,
                        height: aktifHari ? 12 : 9,
                        borderRadius: 6,
                        backgroundColor: warnaGaris,
                        borderWidth: aktifHari ? 2 : 0,
                        borderColor: '#f59e0b',
                      },
                    ]}
                  />
                </React.Fragment>
              );
            })}
          </View>

          <View style={[styles.xAxisRow, { width: totalLebar }]}>
            {daftarTitik.map((t) => {
              const aktifHari = hariTerpilih === t.hari;
              return (
                <TouchableOpacity
                  key={`x-${tipe}-${t.hari}`}
                  style={{ width: lebarKolom, alignItems: 'center' }}
                  onPress={() => onPilihHari && onPilihHari(t)}
                >
                  <Text
                    style={[
                      styles.xAxisText,
                      aktifHari && { color: '#8c6239', fontWeight: 'bold', textDecorationLine: 'underline' },
                    ]}
                  >
                    {t.hari}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function KeteranganGrafik({ labelUtama, warnaUtama }) {
  return (
    <View style={styles.legendBox}>
      <View style={styles.legendItemsRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: warnaUtama }]} />
          <Text style={styles.legendText}>{labelUtama}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#94a3b8' }]} />
          <Text style={styles.legendText}>Libur</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#dc2626' }]} />
          <Text style={styles.legendText}>Alpha</Text>
        </View>
      </View>
    </View>
  );
}
export default function BagianGrafikRapor({ dataGrafikHarian, labelBulan }) {
  const [detailHari, setDetailHari] = useState(null);

  const infoStatus =
    detailHari?.statusHari === 'KERJA'
      ? `Open ${detailHari.jamOpenStr || '-'} • Close ${detailHari.jamCloseStr || '-'} • Poin ${detailHari.poinHari ?? 0}`
      : detailHari?.statusHari === 'LIBUR'
      ? 'Status: Libur Disetujui'
      : detailHari?.statusHari === 'ALPHA'
      ? `Status: Tanpa Persetujuan (Poin ${detailHari.poinHari ?? 0})`
      : 'Belum ada data absen';

  return (
    <View>
      {detailHari && (
        <View style={styles.detailBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailBannerTitle}>
              📅 Tanggal {detailHari.hari} {labelBulan || ''}
            </Text>
            <Text style={styles.detailBannerSub}>{infoStatus}</Text>
          </View>
          <TouchableOpacity onPress={() => setDetailHari(null)}>
            <Text style={{ color: '#8c6239', fontWeight: 'bold', fontSize: 12 }}>Tutup ✕</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.chartCard}>
        <View style={styles.chartTopRow}>
          <Text style={styles.chartTitle}>🌅 Grafik Jam Open (Bawah → Atas)</Text>
          <Text style={styles.scrollHint}>Ketuk titik • Geser ◀▶</Text>
        </View>
        <KanvasGrafik
          dataGrafikHarian={dataGrafikHarian}
          tipe="OPEN"
          lebarKolom={38}
          tinggiPlot={190}
          hariTerpilih={detailHari?.hari}
          onPilihHari={setDetailHari}
        />
        <KeteranganGrafik labelUtama="Jam Open" warnaUtama="#16a34a" />
      </View>

      <View style={styles.chartCard}>
        <View style={styles.chartTopRow}>
          <Text style={styles.chartTitle}>🌙 Grafik Jam Close (Bawah → Atas)</Text>
          <Text style={styles.scrollHint}>Ketuk titik • Geser ◀▶</Text>
        </View>
        <KanvasGrafik
          dataGrafikHarian={dataGrafikHarian}
          tipe="CLOSE"
          lebarKolom={38}
          tinggiPlot={190}
          hariTerpilih={detailHari?.hari}
          onPilihHari={setDetailHari}
        />
        <KeteranganGrafik labelUtama="Jam Close" warnaUtama="#2563eb" />
      </View>

      <View style={styles.chartCard}>
        <View style={styles.chartTopRow}>
          <Text style={styles.chartTitle}>📊 Grafik Poin Harian</Text>
          <Text style={styles.scrollHint}>Ketuk titik • Geser ◀▶</Text>
        </View>
        <KanvasGrafik
          dataGrafikHarian={dataGrafikHarian}
          tipe="POIN"
          lebarKolom={38}
          tinggiPlot={180}
          hariTerpilih={detailHari?.hari}
          onPilihHari={setDetailHari}
        />
        <KeteranganGrafik labelUtama="Poin Harian" warnaUtama="#7c3aed" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  detailBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef9e7', borderWidth: 1, borderColor: '#f59e0b', borderRadius: 10, padding: 10, marginBottom: 10 },
  detailBannerTitle: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  detailBannerSub: { fontSize: 11, fontWeight: '600', color: '#8c6239', marginTop: 2 },
  chartCard: { backgroundColor: '#fff', borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#e5dcd2' },
  chartTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  chartTitle: { fontSize: 12, fontWeight: 'bold', color: '#2c2520' },
  scrollHint: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },
  yAxisText: { position: 'absolute', right: 4, fontSize: 9, color: '#475569', fontWeight: '700' },
  plotArea: { backgroundColor: '#faf8f5', borderLeftWidth: 1, borderBottomWidth: 1, borderColor: '#cbd5e1', position: 'relative' },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#e2e8f0' },
  dotWork: { position: 'absolute' },
  dotStop: { position: 'absolute', borderWidth: 1.5, borderColor: '#fff' },
  pointValLabel: { position: 'absolute', width: 32, textAlign: 'center', fontSize: 8, fontWeight: 'bold' },
  xAxisRow: { flexDirection: 'row', alignItems: 'center', height: 22 },
  xAxisText: { textAlign: 'center', fontSize: 9, color: '#475569', fontWeight: '600' },
  legendBox: { marginTop: 8, paddingTop: 7, borderTopWidth: 1, borderColor: '#f1f5f9' },
  legendItemsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendLine: { width: 14, height: 3, borderRadius: 2 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontSize: 10, color: '#334155', fontWeight: '600' },
});
