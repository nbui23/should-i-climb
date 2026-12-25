import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dayKey, listCheckins, parseDay, UNIT, type Checkin } from '../../db.ts';
import { callColor, color, styles, titleCase, useRows } from '../../ui.tsx';

export default function History() {
  const rows = useRows(listCheckins);
  if (!rows) return null;
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const days = Array.from({ length: 30 }, (_, i) => dayKey(i - 29));
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <FlatList
        data={rows}
        contentInsetAdjustmentBehavior="automatic"
        keyExtractor={(row) => row.day}
        contentContainerStyle={[styles.screen, { gap: 8 }]}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 12 }}>
            <Text style={styles.title}>History</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {days.map((day) => (
                <Square key={day} day={day} checkin={byDay.get(day)} />
              ))}
            </View>
            <Text style={styles.dim}>Last 30 days, newest at the bottom right. A dot marks a hard session.</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.body}>No check-ins yet. Your first one shows up here.</Text>}
        renderItem={({ item }) => <Row checkin={item} />}
      />
    </SafeAreaView>
  );
}

function Square({ day, checkin }: { day: string; checkin?: Checkin }) {
  const hard = checkin?.did_intensity === 'hard';
  return (
    <View
      accessible
      accessibilityLabel={`${day}: ${checkin?.verdict ?? 'no check-in'}${hard ? ', hard session' : ''}`}
      style={{ width: '10%', aspectRatio: 1, padding: 2 }}>
      <View
        style={{
          flex: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center',
          backgroundColor: checkin ? callColor[checkin.verdict] : color.none,
        }}>
        {hard && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.ink }} />}
      </View>
    </View>
  );
}

function Row({ checkin }: { checkin: Checkin }) {
  const details = [
    `score ${checkin.score}`,
    checkin.test_kind && `test ${checkin.test_value} ${UNIT[checkin.test_kind]}`,
    checkin.did_intensity && `did ${checkin.did_intensity}`,
  ].filter(Boolean);
  return (
    <Pressable
      onPress={() => router.navigate(`/day/${checkin.day}`)}
      accessibilityRole="button"
      style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
      <View style={{ width: 14, height: 40, borderRadius: 5, backgroundColor: callColor[checkin.verdict] }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.heading}>
          {parseDay(checkin.day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          {'  '}
          {titleCase(checkin.verdict)}
        </Text>
        <Text style={styles.dim}>{details.join(', ')}</Text>
      </View>
    </Pressable>
  );
}
