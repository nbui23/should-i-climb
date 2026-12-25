import DateTimePicker from '@react-native-community/datetimepicker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dayKey, importBackup, listCheckins, type TestKind } from '../../db.ts';
import { expiresAt, settings, syncReminders } from '../../reminders.ts';
import { Button, Choice, styles } from '../../ui.tsx';

const KINDS: readonly TestKind[] = ['hang_s', 'tindeq_kg'];

export default function Settings() {
  const db = useSQLiteContext();
  const [time, setTime] = useState(() => {
    const { hour, minute } = settings.reminder;
    return new Date(2000, 0, 1, hour, minute);
  });
  const [kind, setKind] = useState(settings.testKind);
  const [lastExport, setLastExport] = useState(settings.lastExport);
  const [blocked, setBlocked] = useState(false);

  const changeTime = async (date: Date) => {
    setTime(date);
    settings.reminder = { hour: date.getHours(), minute: date.getMinutes() };
    setBlocked(!(await syncReminders()));
  };

  const exportBackup = async () => {
    try {
      const file = new File(Paths.cache, `should-i-climb-${dayKey()}.json`);
      await file.write(JSON.stringify(await listCheckins(db), null, 2));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
      settings.lastExport = Date.now();
      setLastExport(settings.lastExport);
    } catch (error) {
      Alert.alert('The export failed', String(error));
    }
  };

  const restoreBackup = async () => {
    try {
      const picked = await File.pickFileAsync({ mimeTypes: 'application/json' });
      if (picked.canceled) return;
      const added = await importBackup(db, await picked.result.text());
      Alert.alert(`Added ${added} ${added === 1 ? 'day' : 'days'}`, 'Days that were already on this phone did not change.');
    } catch (error) {
      Alert.alert('The import failed', error instanceof Error ? error.message : String(error));
    }
  };

  const daysLeft = expiresAt && Math.max(0, Math.ceil((expiresAt - Date.now()) / 86_400_000));
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.screen}>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.heading}>Morning reminder</Text>
            <DateTimePicker value={time} mode="time" display="compact" onValueChange={(_, date) => changeTime(date)} />
          </View>
          {blocked && (
            <>
              <Text style={styles.dim}>Notifications are off for this app, so the reminder can not fire.</Text>
              <Button title="Open iPhone settings" quiet onPress={() => Linking.openSettings()} />
            </>
          )}
        </View>
        <View style={styles.card}>
          <Text style={styles.heading}>Finger test</Text>
          <Choice
            options={KINDS}
            value={kind}
            onChange={(next) => setKind((settings.testKind = next))}
            label="Finger test"
            format={(k) => (k === 'hang_s' ? 'Hang (s)' : 'Tindeq (kg)')}
          />
          <Text style={styles.dim}>Each type has its own baseline, which starts after 5 tests.</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.heading}>Backup</Text>
          <Text style={styles.dim}>
            {lastExport ? `Last export: ${new Date(lastExport).toLocaleString()}` : 'Not exported yet.'} Your data is only on
            this phone, and deleting the app deletes it.
          </Text>
          <Button title="Export backup" quiet onPress={exportBackup} />
          <Button title="Import backup" quiet onPress={restoreBackup} />
        </View>
        <Text style={styles.dim}>
          {daysLeft === null ? 'Development build, no expiry.' : `This build expires in ${daysLeft} days.`}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
