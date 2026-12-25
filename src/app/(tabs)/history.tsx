import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dayKey, listCheckins, listOutcomes, parseDay, UNIT, type Checkin, type Outcome } from '../../db.ts';
import { CALLS } from '../../scoring.ts';
import { callColor, color, styles, titleCase, useRows } from '../../ui.tsx';

export default function History() {
  const rows = useRows(listCheckins);
  const outcomes = useRows(listOutcomes);
  if (!rows || !outcomes) return null;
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
            {rows.length > 0 && <Outcomes outcomes={outcomes} />}
          </View>
        }
        ListEmptyComponent={<Text style={styles.body}>No check-ins yet. Your first one shows up here.</Text>}
        renderItem={({ item }) => <Row checkin={item} />}
      />
    </SafeAreaView>
  );
}

const ENOUGH_DAYS = 30;

/** Were the calls right? Compares each call with the next morning, once there is enough to compare. */
function Outcomes({ outcomes }: { outcomes: Outcome[] }) {
  const days = outcomes.reduce((sum, row) => sum + row.days, 0);
  const cell = (call: string, hard: number) => {
    const row = outcomes.find((o) => o.verdict === call && o.hard === hard);
    return row ? `${row.sore} of ${row.days}` : 'none';
  };
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Sore the next morning</Text>
      {days < ENOUGH_DAYS ? (
        <Text style={styles.dim}>
          {days} of {ENOUGH_DAYS} days so far. A day counts when you log the session and check in the next morning.
        </Text>
      ) : (
        <>
          <Line cells={['Call', 'Hard session', 'Other days']} dim />
          {CALLS.map((call) => (
            <Line key={call} cells={[titleCase(call), cell(call, 1), cell(call, 0)]} />
          ))}
          <Text style={styles.dim}>
            Sore means soreness or stiffness of 4 or more, or a hard stop. If hard sessions on green days often end sore, the
            green limit is too loose for you.
          </Text>
        </>
      )}
    </View>
  );
}

function Line({ cells, dim }: { cells: string[]; dim?: boolean }) {
  return (
    <View accessible style={styles.row}>
      {cells.map((text, i) => (
        <Text key={i} style={[dim ? styles.dim : styles.body, { flex: 1 }]}>{text}</Text>
      ))}
    </View>
  );
}

function Square({ day, checkin }: { day: string; checkin?: Checkin }) {
  const hard = checkin?.did_intensity === 'hard';
  return (
    <View
      accessible
      accessibilityLabel={`${day}: ${checkin?.verdict ?? 'no check-in'}${hard ? ', hard session' : ''}`}
      // Not 10%, because rounding to whole pixels then leaves room for only 9 in a row.
      style={{ width: '9.9%', aspectRatio: 1, padding: 2 }}>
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
