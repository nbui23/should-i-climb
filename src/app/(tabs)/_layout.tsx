import { NativeTabs } from 'expo-router/native-tabs';
import { color } from '../../ui.tsx';

export default function TabLayout() {
  return (
    <NativeTabs tintColor={color.text} backgroundColor={color.bg}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf="hand.raised.fill" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <NativeTabs.Trigger.Icon sf="calendar" />
        <NativeTabs.Trigger.Label>History</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="gearshape.fill" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
