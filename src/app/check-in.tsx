import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveCheckin, UNIT } from '../db.ts';
import { settings } from '../reminders.ts';
import { RATINGS, type Answers, type Rating } from '../scoring.ts';
import { Button, Choice, color, styles } from '../ui.tsx';

const YES_NO = ['No', 'Yes'] as const;
const STOPS = [
  ['sharpPain', 'Sharp or local pain in one pulley, tendon or joint?'],
  ['redFlag', 'Any pop, swelling or bruising in a finger since last session?'],
] as const;
const QUESTIONS: Record<Rating, string> = {
  soreness: 'Finger soreness',
  stiffness: 'Morning stiffness',
  skin: 'Skin',
  sleep: 'Sleep last night',
  fatigue: 'Body fatigue',
};

export default function CheckIn() {
  const db = useSQLiteContext();
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const [test, setTest] = useState('');
  const [saving, setSaving] = useState(false);
  const kind = settings.testKind;

  const value = Number(test.trim().replace(',', '.')); // some keyboards type a decimal comma
  const testOk = test.trim() === '' || (value >= 0.1 && value < 1000);
  const complete = [...RATINGS, 'sharpPain' as const, 'redFlag' as const].every((key) => answers[key] !== undefined);

  const save = async () => {
    setSaving(true);
    try {
      await saveCheckin(db, answers as Answers, test.trim() ? { kind, value } : null);
      router.replace('/verdict');
    } catch (error) {
      setSaving(false);
      Alert.alert('Your check-in was not saved', String(error));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 12 }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled">
        {STOPS.map(([key, question]) => (
          <View key={key} style={{ gap: 6 }}>
            <Text style={styles.body}>{question}</Text>
            <Choice
              options={YES_NO}
              value={answers[key] === undefined ? null : answers[key] ? 'Yes' : 'No'}
              onChange={(v) => setAnswers({ ...answers, [key]: v === 'Yes' })}
              label={question}
            />
          </View>
        ))}
        <Text style={styles.dim}>1 is the best and 5 is the worst, so a bad night of sleep is a 5.</Text>
        {RATINGS.map((key) => (
          <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.body, { flex: 1, lineHeight: 20 }]}>{QUESTIONS[key]}</Text>
            <View style={{ width: 252 }}>
              <Choice
                options={[1, 2, 3, 4, 5]}
                value={answers[key] ?? null}
                onChange={(v) => setAnswers({ ...answers, [key]: v })}
                label={QUESTIONS[key]}
              />
            </View>
          </View>
        ))}
        <TextInput
          value={test}
          onChangeText={setTest}
          keyboardType="decimal-pad"
          placeholder={`Finger test, ${kind === 'hang_s' ? 'hang time' : 'Tindeq peak'} in ${UNIT[kind]} (optional)`}
          placeholderTextColor={color.dim}
          accessibilityLabel={`Finger test in ${UNIT[kind]}, optional`}
          style={styles.input}
        />
        {!testOk && <Text style={styles.dim}>Enter a number above 0, or leave the test empty.</Text>}
        <Button title="See the call" onPress={save} disabled={!complete || !testOk || saving} />
      </ScrollView>
    </SafeAreaView>
  );
}
