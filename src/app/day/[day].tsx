import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { getCheckin, parseDay, UNIT } from '../../db.ts';
import { RATINGS } from '../../scoring.ts';
import { callColor, color, SessionLog, styles, titleCase, useRows } from '../../ui.tsx';

export default function Day() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const checkin = useRows(useCallback((db: Parameters<typeof getCheckin>[0]) => getCheckin(db, day), [day]));
  if (!checkin) return null;
  const answers: [string, string][] = [
    ['Sharp or local pain', checkin.sharp_pain ? 'Yes' : 'No'],
    ['Pop, swelling or bruising', checkin.red_flag ? 'Yes' : 'No'],
    ...RATINGS.map((key): [string, string] => [titleCase(key), `${checkin[key]} of 5`]),
    ['Strain score', `${checkin.score} of 28`],
    ['Finger test', checkin.test_kind ? `${checkin.test_value} ${UNIT[checkin.test_kind]}` : 'Skipped'],
  ];
  return (
    <ScrollView contentContainerStyle={styles.screen} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{ title: parseDay(day).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) }}
      />
      <View style={[styles.card, { backgroundColor: callColor[checkin.verdict] }]}>
        <Text style={[styles.heading, { color: color.ink }]}>
          {titleCase(checkin.verdict)}: {checkin.reason}
        </Text>
      </View>
      <View style={styles.card}>
        {answers.map(([label, value]) => (
          <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.body}>{label}</Text>
            <Text style={[styles.body, { fontWeight: '700' }]}>{value}</Text>
          </View>
        ))}
      </View>
      <SessionLog checkin={checkin} />
    </ScrollView>
  );
}
