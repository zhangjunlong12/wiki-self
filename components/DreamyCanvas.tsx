import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Animated,
  TouchableOpacity,
  ScrollView,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Note } from '../types';

const { width: W, height: H } = Dimensions.get('window');
const isAndroid = Platform.OS === 'android';

// ── 梦境调色板 ──
const C = {
  deepSpace: '#060712',
  fogPurple: 'rgba(140,85,210,0.16)',
  fogBlue: 'rgba(75,115,200,0.12)',
  fogPink: 'rgba(195,135,175,0.10)',
  fogGold: 'rgba(210,180,130,0.06)',
  cardFill: 'rgba(255,255,255,0.03)',
  cardBorder: 'rgba(255,255,255,0.07)',
  cardHighlight: 'rgba(255,255,255,0.12)',
  accentPurple: 'rgba(165,140,225,0.5)',
  accentGold: 'rgba(215,190,140,0.4)',
  textGlow: 'rgba(238,235,250,0.93)',
  textBody: 'rgba(200,195,220,0.55)',
  textMuted: 'rgba(160,150,195,0.30)',
  starWhite: 'rgba(255,255,255,0.82)',
  starPurple: 'rgba(200,180,240,0.65)',
  starGold: 'rgba(220,200,150,0.55)',
  starBlue: 'rgba(150,170,220,0.5)',
  nebulaBlue: 'rgba(130,160,220,0.35)',
};

const FONT_FAMILY = Platform.select({ ios: 'System', android: 'sans-serif-light' });
const FW_LIGHT = '300' as const;
const FW_REGULAR = '400' as const;

// ── 粒子数量（大幅增加） ──
const STAR_COUNT = isAndroid ? 35 : 55;
const TRAIL_COUNT = isAndroid ? 10 : 18;
const GLOW_COUNT = 5;

const FILTERS: { key: 'all' | 'year' | 'random'; label: string }[] = [
  { key: 'all', label: '全部时间' },
  { key: 'year', label: '近一年' },
  { key: 'random', label: '随机漫游' },
];

function formatDatePoetic(ts: number): string {
  const d = new Date(ts);
  const seasons = ['深冬', '初春', '早春', '暖春', '初夏', '盛夏', '炎夏', '初秋', '深秋', '晚秋', '初冬', '寒冬'];
  return `${d.getFullYear()} · ${seasons[d.getMonth()]} · ${d.getDate()}日`;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

// ── 粒子类型 ──
interface StarParticle {
  id: number;
  x: number; y: number;
  size: number;
  color: string;
  opacity: Animated.Value;
}

interface TrailParticle {
  id: number;
  x: number; y: number;
  w: number; h: number;
  color: string;
  translateY: Animated.Value;
  opacity: Animated.Value;
}

interface GlowOrb {
  id: number;
  x: number; y: number;
  size: number;
  color: string;
  translateX: Animated.Value;
  translateY: Animated.Value;
  opacity: Animated.Value;
}

interface FogCloud {
  id: number;
  x: number; y: number;
  size: number;
  color: string;
  translateX: Animated.Value;
  translateY: Animated.Value;
  opacity: Animated.Value;
}

interface DreamyCanvasProps {
  notes: Note[];
  onNotePress: (note: Note) => void;
}

export function DreamyCanvas({ notes, onNotePress }: DreamyCanvasProps) {
  const [timeFilter, setTimeFilter] = useState<'all' | 'year' | 'random'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);

  const stars = useRef<StarParticle[]>([]);
  const trails = useRef<TrailParticle[]>([]);
  const glowOrbs = useRef<GlowOrb[]>([]);
  const fogClouds = useRef<FogCloud[]>([]);
  const initRef = useRef(false);
  const scrollX = useRef(new Animated.Value(0)).current;

  // ── 一次性初始化粒子 ──
  if (!initRef.current) {
    initRef.current = true;
    const starColors = [C.starWhite, C.starWhite, C.starWhite, C.starPurple, C.starGold, C.starBlue, C.starWhite, C.starPurple];
    stars.current = Array.from({ length: STAR_COUNT }, (_, i) => ({
      id: i,
      x: rand(0, W), y: rand(0, H),
      size: i < 8 ? rand(2.5, 4.5) : rand(1, 2.5),
      color: starColors[Math.floor(rand(0, starColors.length))],
      opacity: new Animated.Value(rand(0.06, 0.55)),
    }));
    const trailColors = [C.starPurple, C.starPurple, C.starGold, C.starBlue, C.starPurple, C.starGold];
    trails.current = Array.from({ length: TRAIL_COUNT }, (_, i) => ({
      id: i,
      x: rand(10, W - 10), y: rand(H * 0.05, H * 0.95),
      w: rand(1.5, 3.5), h: rand(12, 28),
      color: trailColors[Math.floor(rand(0, trailColors.length))],
      translateY: new Animated.Value(0),
      opacity: new Animated.Value(rand(0.05, 0.32)),
    }));
    glowOrbs.current = Array.from({ length: GLOW_COUNT }, (_, i) => ({
      id: i,
      x: rand(W * 0.05, W * 0.9), y: rand(H * 0.1, H * 0.8),
      size: rand(70, 150),
      color: [C.fogPurple, C.fogBlue, C.nebulaBlue, C.fogPink, C.fogPurple][i],
      translateX: new Animated.Value(0),
      translateY: new Animated.Value(0),
      opacity: new Animated.Value(rand(0.2, 0.5)),
    }));
    fogClouds.current = [
      { id: 0, x: -90, y: 50,  size: 300, color: C.fogPurple, translateX: new Animated.Value(0), translateY: new Animated.Value(0), opacity: new Animated.Value(0.5) },
      { id: 1, x: W - 110, y: H * 0.25, size: 360, color: C.fogBlue, translateX: new Animated.Value(0), translateY: new Animated.Value(0), opacity: new Animated.Value(0.38) },
      { id: 2, x: 40, y: H * 0.45, size: 280, color: C.fogPink, translateX: new Animated.Value(0), translateY: new Animated.Value(0), opacity: new Animated.Value(0.3) },
      { id: 3, x: W - 80, y: H - 200, size: 320, color: C.fogPurple, translateX: new Animated.Value(0), translateY: new Animated.Value(0), opacity: new Animated.Value(0.32) },
      { id: 4, x: 10, y: H * 0.75, size: 240, color: C.fogGold, translateX: new Animated.Value(0), translateY: new Animated.Value(0), opacity: new Animated.Value(0.18) },
      { id: 5, x: W * 0.4, y: H * 0.55, size: 200, color: C.nebulaBlue, translateX: new Animated.Value(0), translateY: new Animated.Value(0), opacity: new Animated.Value(0.25) },
    ];
  }

  const s = stars.current;
  const t = trails.current;
  const g = glowOrbs.current;
  const clouds = fogClouds.current;

  const filteredNotes = useMemo(() => {
    if (timeFilter === 'all') return notes;
    if (timeFilter === 'year') {
      const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
      return notes.filter(n => n.createdAt > cutoff);
    }
    if (notes.length <= 5) return notes;
    return [...notes].sort(() => Math.random() - 0.5).slice(0, Math.max(5, Math.floor(notes.length * 0.3)));
  }, [notes, timeFilter]);

  const totalNotes = filteredNotes.length;

  // ── 星光闪烁 ──
  useEffect(() => {
    const loops = s.map(star =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(star.opacity, { toValue: rand(0.02, 0.12), duration: rand(1500, 4000), useNativeDriver: true }),
          Animated.timing(star.opacity, { toValue: rand(0.4, 0.8), duration: rand(1500, 4000), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, []);

  // ── 流光上浮 ──
  useEffect(() => {
    const loops = t.map(trail => {
      const dur = rand(7000, 15000);
      return Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(trail.translateY, { toValue: -rand(100, 220), duration: dur, useNativeDriver: true }),
            Animated.timing(trail.translateY, { toValue: rand(30, 80), duration: dur * 0.55, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(trail.opacity, { toValue: rand(0.18, 0.45), duration: dur * 0.45, useNativeDriver: true }),
            Animated.timing(trail.opacity, { toValue: rand(0.02, 0.08), duration: dur * 0.55, useNativeDriver: true }),
          ]),
        ]),
      );
    });
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, []);

  // ── 光晕漂移 ──
  useEffect(() => {
    const loops = g.map(orb => {
      const dx = rand(-40, 40);
      const dy = rand(-30, 30);
      const dur = rand(10000, 20000);
      return Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(orb.translateX, { toValue: dx, duration: dur, useNativeDriver: true }),
            Animated.timing(orb.translateX, { toValue: -dx * 0.7, duration: dur * 0.8, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(orb.translateY, { toValue: dy, duration: dur * 0.9, useNativeDriver: true }),
            Animated.timing(orb.translateY, { toValue: -dy * 0.8, duration: dur * 0.7, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(orb.opacity, { toValue: rand(0.35, 0.6), duration: dur * 0.6, useNativeDriver: true }),
            Animated.timing(orb.opacity, { toValue: rand(0.12, 0.28), duration: dur * 0.6, useNativeDriver: true }),
          ]),
        ]),
      );
    });
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, []);

  // ── 流云漂移 ──
  useEffect(() => {
    const loops = clouds.map(cloud => {
      const dx = rand(-55, 55);
      const dy = rand(-40, 40);
      const dur = rand(14000, 24000);
      return Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(cloud.translateX, { toValue: dx, duration: dur, useNativeDriver: true }),
            Animated.timing(cloud.translateX, { toValue: -dx, duration: dur, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(cloud.translateY, { toValue: dy, duration: dur * 1.1, useNativeDriver: true }),
            Animated.timing(cloud.translateY, { toValue: -dy, duration: dur * 1.1, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(cloud.opacity, { toValue: rand(0.3, 0.55), duration: dur * 0.5, useNativeDriver: true }),
            Animated.timing(cloud.opacity, { toValue: rand(0.12, 0.3), duration: dur * 0.5, useNativeDriver: true }),
          ]),
        ]),
      );
    });
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, []);

  // ── 滑动结束切换页码 ──
  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / W);
    if (idx !== currentIndex && idx >= 0 && idx < totalNotes) {
      setCurrentIndex(idx);
    }
  };

  // ── 空状态 ──
  if (notes.length === 0) {
    return (
      <View style={styles.container}>
        {s.map(p => (<Animated.View key={`s${p.id}`} style={[styles.star, { left: p.x, top: p.y, width: p.size, height: p.size, opacity: p.opacity }]} />))}
        {t.map(p => (<Animated.View key={`t${p.id}`} style={[styles.trail, { left: p.x, top: p.y, width: p.w, height: p.h, backgroundColor: p.color, opacity: p.opacity, transform: [{ translateY: p.translateY }] }]} />))}
        {clouds.map(c => (<Animated.View key={`c${c.id}`} style={[styles.fogCloud, { left: c.x, top: c.y, width: c.size, height: c.size, backgroundColor: c.color, opacity: c.opacity, transform: [{ translateX: c.translateX }, { translateY: c.translateY }] }]} />))}
        <View style={styles.emptyCenter}>
          <Text style={styles.emptyMoon}>🌙</Text>
          <Text style={styles.emptyTitle}>漫游于梦境之间</Text>
          <Text style={styles.emptySub}>写下灵感，在此漫游</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* ── 流云背景 ── */}
      {clouds.map(c => (
        <Animated.View key={`c${c.id}`} style={[styles.fogCloud, { left: c.x, top: c.y, width: c.size, height: c.size, backgroundColor: c.color, opacity: c.opacity, transform: [{ translateX: c.translateX }, { translateY: c.translateY }] }]} />
      ))}

      {/* ── 光晕层 ── */}
      {g.map(orb => (
        <Animated.View key={`g${orb.id}`} style={[styles.glowOrb, { left: orb.x, top: orb.y, width: orb.size, height: orb.size, backgroundColor: orb.color, opacity: orb.opacity, transform: [{ translateX: orb.translateX }, { translateY: orb.translateY }] }]} />
      ))}

      {/* ── 流光线条 ── */}
      {t.map(p => (
        <Animated.View key={`t${p.id}`} style={[styles.trail, { left: p.x, top: p.y, width: p.w, height: p.h, backgroundColor: p.color, opacity: p.opacity, transform: [{ translateY: p.translateY }] }]} />
      ))}

      {/* ── 星点 ── */}
      {s.map(p => (
        <Animated.View key={`s${p.id}`} style={[styles.star, { left: p.x, top: p.y, width: p.size, height: p.size, opacity: p.opacity }]} />
      ))}

      {/* ── 顶部过滤标签 ── */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => {
          const active = timeFilter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterTab, active && styles.filterTabActive]}
              onPress={() => { setTimeFilter(f.key); setCurrentIndex(0); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── 笔记计数 ── */}
      {totalNotes > 0 && (
        <Text style={styles.noteCount}>
          {currentIndex + 1} / {totalNotes}
        </Text>
      )}

      {/* ── 水平滑动卡片 ── */}
      <Animated.ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false },
        )}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumScrollEnd}
        decelerationRate="fast"
        snapToInterval={W}
        disableIntervalMomentum
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {filteredNotes.map((note, idx) => {
          // 首行作为标题
          const lines = note.content.trim().split('\n').filter(l => l.trim());
          const title = lines[0] || '';
          const body = lines.slice(1).join('\n');

          return (
            <View key={note.id} style={styles.cardPage}>
              {/* ── 外层柔光 ── */}
              <Animated.View style={[styles.cardGlow, {
                opacity: scrollX.interpolate({
                  inputRange: [(idx - 1) * W, idx * W, (idx + 1) * W],
                  outputRange: [0.2, 0.65, 0.2],
                  extrapolate: 'clamp',
                }),
              }]} />

              {/* ── 磨砂玻璃卡片 ── */}
              <TouchableOpacity
                style={styles.card}
                onPress={() => onNotePress(note)}
                activeOpacity={0.85}
              >
                {/* 顶部高光线 */}
                <View style={styles.cardHighlight} />

                <View style={styles.cardBody}>
                  {/* 标题 */}
                  {title ? (
                    <Text style={styles.cardTitle}>{title}</Text>
                  ) : null}

                  {/* 正文 */}
                  {body ? (
                    <Text style={styles.cardContent} numberOfLines={12}>
                      {body}
                    </Text>
                  ) : null}

                  {/* 只有一行时，直接展示 */}
                  {title && !body ? (
                    <Text style={styles.cardSolo}>——</Text>
                  ) : null}

                  {/* 完全空笔记 */}
                  {!title && !body ? (
                    <Text style={styles.cardEmptyText}>· · ·</Text>
                  ) : null}
                </View>

                {/* 底部信息 */}
                <View style={styles.cardFooter}>
                  <Text style={styles.cardDate}>{formatDatePoetic(note.createdAt)}</Text>
                  {note.isStarred && <Text style={styles.cardStar}>✦</Text>}
                </View>
              </TouchableOpacity>
            </View>
          );
        })}
      </Animated.ScrollView>

      {/* ── 分页指示点 ── */}
      {totalNotes > 1 && (
        <View style={styles.pagination}>
          {filteredNotes.map((_, i) => (
            <Animated.View
              key={i}
              style={[styles.dot, {
                opacity: scrollX.interpolate({
                  inputRange: [(i - 1) * W, i * W, (i + 1) * W],
                  outputRange: [0.25, 0.9, 0.25],
                  extrapolate: 'clamp',
                }),
                transform: [{
                  scale: scrollX.interpolate({
                    inputRange: [(i - 1) * W, i * W, (i + 1) * W],
                    outputRange: [1, 1.5, 1],
                    extrapolate: 'clamp',
                  }),
                }],
              }]}
            />
          ))}
        </View>
      )}

      {/* ── 滑动提示 ── */}
      {totalNotes > 1 && (
        <View style={styles.swipeHint}>
          <Text style={styles.swipeHintText}>← 滑动漫游 →</Text>
        </View>
      )}
    </View>
  );
}

// ═══════════════════════════════════════════
//  Styles
// ═══════════════════════════════════════════
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.deepSpace,
    overflow: 'hidden',
  },

  // ── 流云 ──
  fogCloud: {
    position: 'absolute',
    borderRadius: 999,
  },

  // ── 光晕 ──
  glowOrb: {
    position: 'absolute',
    borderRadius: 999,
  },

  // ── 星点 ──
  star: {
    position: 'absolute',
    borderRadius: 10,
    backgroundColor: C.starWhite,
  },

  // ── 流光 ──
  trail: {
    position: 'absolute',
    borderRadius: 10,
  },

  // ── 过滤标签 ──
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 2,
    paddingHorizontal: 20,
  },
  filterTab: {
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  filterTabActive: {
    backgroundColor: 'rgba(165,140,225,0.16)',
    borderColor: C.accentPurple,
  },
  filterLabel: {
    fontSize: 12,
    color: C.textBody,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
  },
  filterLabelActive: {
    color: C.textGlow,
    fontWeight: FW_REGULAR,
  },

  // ── 笔记计数 ──
  noteCount: {
    textAlign: 'center',
    fontSize: 10,
    color: C.textMuted,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
    letterSpacing: 0,
    paddingTop: 2,
    paddingBottom: 0,
  },

  // ── 水平滑动 ──
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexDirection: 'row',
  },

  // ── 卡片页 ──
  cardPage: {
    width: W,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 12,
  },

  // ── 卡片外发光 ──
  cardGlow: {
    position: 'absolute',
    top: -15,
    left: 14,
    right: 14,
    bottom: -15,
    backgroundColor: 'rgba(150,120,220,0.12)',
    borderRadius: 24,
    shadowColor: '#b090e0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    elevation: 15,
  },

  // ── 磨砂玻璃卡片 ──
  card: {
    width: '100%',
    minHeight: H * 0.50,
    maxHeight: H * 0.76,
    backgroundColor: C.cardFill,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    overflow: 'hidden',
  },
  cardHighlight: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.cardHighlight,
    marginHorizontal: 20,
  },
  cardBody: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    paddingBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: FW_REGULAR,
    fontFamily: FONT_FAMILY,
    color: C.textGlow,
    lineHeight: 26,
    textShadowColor: 'rgba(200,180,240,0.28)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
    marginBottom: 8,
  },
  cardContent: {
    fontSize: 14,
    color: C.textBody,
    lineHeight: 24,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
  },
  cardSolo: {
    fontSize: 18,
    color: C.textMuted,
    textAlign: 'center',
    marginTop: 16,
  },
  cardEmptyText: {
    fontSize: 24,
    color: C.textMuted,
    textAlign: 'center',
    letterSpacing: 8,
    paddingVertical: 40,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  cardDate: {
    fontSize: 11,
    color: C.textMuted,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
    letterSpacing: 1,
  },
  cardStar: {
    fontSize: 13,
    color: C.accentGold,
  },

  // ── 分页点 ──
  pagination: {
    position: 'absolute',
    bottom: 55,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },

  // ── 滑动提示 ──
  swipeHint: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  swipeHintText: {
    fontSize: 11,
    color: C.textMuted,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
    letterSpacing: 3,
  },

  // ── 空状态 ──
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 80,
  },
  emptyMoon: { fontSize: 48, marginBottom: 20 },
  emptyTitle: {
    fontSize: 16,
    color: C.textBody,
    letterSpacing: 4,
    marginBottom: 8,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
    textShadowColor: 'rgba(180,160,220,0.2)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  emptySub: {
    fontSize: 12,
    color: C.textMuted,
    letterSpacing: 2,
    fontFamily: FONT_FAMILY,
    fontWeight: FW_LIGHT,
  },
});
