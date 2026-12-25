import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dayKey, getCheckin, parseDay } from '../../db.ts';
import { syncReminders } from '../../reminders.ts';
import { HEADLINE, suggestedSession } from '../../scoring.ts';
import { Button, callColor, color, SessionLog, styles, titleCase, useRows } from '../../ui.tsx';

const loadToday = async (db: Parameters<typeof getCheckin>[0]) => {
  const day = dayKey();
  return { day, checkin: await getCheckin(db, day) };
};

export default function Today() {
  const today = useRows(loadToday);
  const tapped = Notifications.useLastNotificationResponse();

  useEffect(() => {
    syncReminders().catch(console.warn);
  }, []);

  useEffect(() => {
    if (tapped?.notification.request.content.data?.open !== 'check-in') return;
    Notifications.clearLastNotificationResponse();
    router.navigate('/check-in');
  }, [tapped]);

  if (!today) return null;
  const { day, checkin } = today;
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.screen} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <Text style={styles.dim}>
          {parseDay(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </Text>
        {checkin ? (
          <>
            <View style={[styles.card, { backgroundColor: callColor[checkin.verdict] }]}>
              <Text style={[styles.title, { color: color.ink }]}>{HEADLINE[checkin.verdict]}</Text>
              <Text style={[styles.heading, { color: color.ink }]}>
                {titleCase(checkin.verdict)}: {checkin.reason}
              </Text>
              <Text style={[styles.body, { color: color.ink }]}>
                {suggestedSession(checkin.verdict, !!(checkin.sharp_pain || checkin.red_flag))}
              </Text>
            </View>
            <SessionLog checkin={checkin} />
            <Button title="Redo check-in" quiet onPress={() => router.navigate('/check-in')} />
          </>
        ) : (
          <>
            <Text style={styles.title}>Should I climb?</Text>
            <Text style={styles.body}>Answer seven quick questions about your fingers and how you feel.</Text>
            <Button title="Check in" onPress={() => router.navigate('/check-in')} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
