import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dayKey, getCheckin } from '../db.ts';
import { HEADLINE, suggestedSession } from '../scoring.ts';
import { Button, callColor, color, styles, titleCase, useRows } from '../ui.tsx';

const load = (db: Parameters<typeof getCheckin>[0]) => getCheckin(db, dayKey());

export default function VerdictScreen() {
  const checkin = useRows(load);
  if (!checkin) return null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: callColor[checkin.verdict], padding: 24 }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
        <Text style={[styles.title, { color: color.ink, fontSize: 52 }]}>{HEADLINE[checkin.verdict]}</Text>
        <Text style={[styles.title, { color: color.ink, fontSize: 22 }]}>
          {titleCase(checkin.verdict)}: {checkin.reason}
        </Text>
        <Text style={[styles.body, { color: color.ink, fontSize: 18, lineHeight: 26 }]}>
          {suggestedSession(checkin.verdict, !!(checkin.sharp_pain || checkin.red_flag))}
        </Text>
      </View>
      <Button title="Done" quiet onPress={() => router.dismissTo('/')} />
    </SafeAreaView>
  );
}
