import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  PanResponder,
} from 'react-native';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

const WIDTH = Dimensions.get('window').width - 64;
const HEIGHT = 160;

function formatTooltipDate(point) {
  const dt = point.datetime || point.date;
  if (!dt) return '-';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  return d.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PriceChart({ data }) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const chart = useMemo(() => {
    if (!data?.length) return null;

    const closes = data.map((d) => d.close);
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const range = max - min || 1;

    const coords = closes.map((c, i) => {
      const x = (i / Math.max(closes.length - 1, 1)) * WIDTH;
      const y = HEIGHT - ((c - min) / range) * (HEIGHT - 20) - 10;
      return { x, y, index: i };
    });

    const points = coords.map((c) => `${c.x},${c.y}`).join(' ');
    const last = closes[closes.length - 1];
    const first = closes[0];
    const change = ((last - first) / first) * 100;

    return { coords, points, last, change, isUp: change >= 0 };
  }, [data]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const x = evt.nativeEvent.locationX;
          selectPoint(x);
        },
        onPanResponderMove: (evt) => {
          const x = evt.nativeEvent.locationX;
          selectPoint(x);
        },
        onPanResponderRelease: () => {},
      }),
    []
  );

  function selectPoint(x) {
    const items = dataRef.current;
    if (!items?.length) return;
    const idx = Math.round((x / WIDTH) * (items.length - 1));
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    setSelected(items[clamped]);
  }

  if (!chart) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.card }]}>
        <Text style={{ color: colors.textSecondary }}>Grafik verisi yok</Text>
      </View>
    );
  }

  const active = selected || data[data.length - 1];
  const activeIdx = selected
    ? data.indexOf(selected)
    : data.length - 1;
  const dot = chart.coords[activeIdx];

  return (
    <View style={[styles.container, { backgroundColor: colors.card }]}>
      <View style={styles.header}>
        <Text style={[styles.price, { color: colors.text }]}>
          {active?.close?.toFixed(2)}
        </Text>
        <Text
          style={{
            color: chart.isUp ? colors.positive : colors.negative,
            fontWeight: '600',
          }}
        >
          {chart.isUp ? '+' : ''}
          {chart.change.toFixed(2)}%
        </Text>
      </View>

      {selected ? (
        <View style={[styles.tooltip, { backgroundColor: colors.background, borderColor: colors.cardBorder }]}>
          <Text style={[styles.tooltipPrice, { color: colors.text }]}>
            {selected.close?.toFixed(2)}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {formatTooltipDate(selected)}
          </Text>
          {selected.volume ? (
            <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>
              Hacim: {Number(selected.volume).toLocaleString('tr-TR')}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Fiyat görmek için grafiğe dokunun
        </Text>
      )}

      <View {...panResponder.panHandlers}>
        <Svg width={WIDTH} height={HEIGHT}>
          <Line
            x1={0}
            y1={HEIGHT / 2}
            x2={WIDTH}
            y2={HEIGHT / 2}
            stroke={colors.cardBorder}
            strokeWidth={1}
            strokeDasharray="4,4"
          />
          <Polyline
            points={chart.points}
            fill="none"
            stroke={chart.isUp ? colors.positive : colors.negative}
            strokeWidth={2}
          />
          {dot ? (
            <Circle
              cx={dot.x}
              cy={dot.y}
              r={5}
              fill={chart.isUp ? colors.positive : colors.negative}
              stroke={colors.background}
              strokeWidth={2}
            />
          ) : null}
        </Svg>
      </View>

      <View style={styles.dates}>
        <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
          {data[0]?.date}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
          {data[data.length - 1]?.date}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, padding: 16, marginBottom: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  price: { fontSize: 24, fontWeight: '700' },
  hint: { fontSize: 11, marginBottom: 8 },
  tooltip: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  tooltipPrice: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  empty: { borderRadius: 16, padding: 40, alignItems: 'center' },
});
