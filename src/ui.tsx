import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { INTENSITIES, logSession, type Checkin, type Intensity } from './db.ts';
import type { Call } from './scoring.ts';

export const color = {
  bg: '#14171A',
  card: '#20252A',
  line: '#39414A',
  text: '#F3F5F7',
  dim: '#A3ADB8',
  ink: '#14171A',
  none: '#39414A',
};
export const callColor: Record<Call, string> = { green: '#4CC27A', yellow: '#F4C430', red: '#F0665C' };

export const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Runs a query when the screen gains focus, and when the app returns to the front, since the day can have changed. */
export function useRows<T>(query: (db: SQLiteDatabase) => Promise<T>) {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<T>();
  const reload = useCallback(() => {
    query(db).then(setRows);
  }, [db, query]);
  useFocusEffect(reload);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && reload());
    return () => sub.remove();
  }, [reload]);
  return rows;
}

export function Choice<T extends string | number>(props: {
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  label: string;
  format?: (value: T) => string;
}) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={props.label}>
      {props.options.map((option) => {
        const selected = option === props.value;
        const text = props.format?.(option) ?? String(option);
        return (
          <Pressable
            key={option}
            onPress={() => props.onChange(option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${props.label}: ${text}`}
            style={[styles.option, selected && styles.selected]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.optionText, selected && { color: color.ink }]}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button(props: { title: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: props.disabled }}
      style={({ pressed }) => [
        styles.button,
        props.quiet && { backgroundColor: color.card, borderWidth: 1, borderColor: color.line },
        { opacity: props.disabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}>
      <Text style={[styles.buttonText, props.quiet && { color: color.text }]}>{props.title}</Text>
    </Pressable>
  );
}

/** "What did you do?" Saves on each tap, and when the note loses focus. */
export function SessionLog({ checkin }: { checkin: Checkin }) {
  // The key starts the form over when the row was changed elsewhere, so that an old copy can't overwrite it.
  return <SessionForm key={`${checkin.day} ${checkin.did_intensity} ${checkin.note}`} checkin={checkin} />;
}

function SessionForm({ checkin }: { checkin: Checkin }) {
  const db = useSQLiteContext();
  const [intensity, setIntensity] = useState(checkin.did_intensity);
  const [note, setNote] = useState(checkin.note ?? '');
  const save = (next: Intensity | null) => {
    setIntensity(next);
    logSession(db, checkin.day, next, note);
  };
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>What did you do?</Text>
      <Choice options={INTENSITIES} value={intensity} onChange={save} label="Session" format={titleCase} />
      <TextInput
        value={note}
        onChangeText={setNote}
        onBlur={() => save(intensity)}
        placeholder="Note"
        placeholderTextColor={color.dim}
        accessibilityLabel="Note"
        returnKeyType="done"
        style={styles.input}
      />
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16 },
  card: { backgroundColor: color.card, borderRadius: 16, padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  option: {
    flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: color.line,
    alignItems: 'center', justifyContent: 'center',
  },
  selected: { backgroundColor: color.text, borderColor: color.text },
  optionText: { color: color.text, fontSize: 14, fontWeight: '600' },
  title: { color: color.text, fontSize: 32, fontWeight: '800' },
  heading: { color: color.text, fontSize: 17, fontWeight: '700' },
  body: { color: color.text, fontSize: 16, lineHeight: 23 },
  dim: { color: color.dim, fontSize: 14, lineHeight: 20 },
  input: {
    color: color.text, fontSize: 16, minHeight: 44, borderRadius: 10, borderWidth: 1,
    borderColor: color.line, paddingHorizontal: 12,
  },
  button: { backgroundColor: color.text, borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: color.ink, fontSize: 17, fontWeight: '700' },
});
