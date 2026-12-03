import { View } from 'react-native';
import { Divider, List, Switch, Text, useTheme } from 'react-native-paper';
import { useAppUnlock } from '../AppUnlock';
import { Notice, Page, Section } from '../components';

export const settingsTitles = {
  sync: 'Google Drive sync',
  transfer: 'Import & export',
};
export type SettingsPage = keyof typeof settingsTitles;

export function Settings({ syncBlocked, onOpen }: {
  syncBlocked: boolean;
  onOpen: (page: SettingsPage) => void;
}) {
  const theme = useTheme();
  const unlock = useAppUnlock();
  return (
    <Page>
      <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', gap: 12 }}>
        <View style={{ backgroundColor: theme.colors.surface, borderRadius: 16, overflow: 'hidden' }}>
          <List.Item
            title={settingsTitles.sync}
            description={syncBlocked ? 'Review a sync issue to resume editing.' : 'Sync records across your devices.'}
            titleNumberOfLines={2}
            descriptionNumberOfLines={3}
            accessibilityRole="button"
            left={props => <List.Icon {...props} icon={syncBlocked ? 'sync-alert' : 'sync'} color={syncBlocked ? theme.colors.error : props.color} />}
            right={props => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => onOpen('sync')}
          />
          <Divider />
          <List.Item
            title={settingsTitles.transfer}
            description="Import or export a backup file."
            titleNumberOfLines={2}
            descriptionNumberOfLines={3}
            accessibilityRole="button"
            left={props => <List.Icon {...props} icon="file-swap-outline" />}
            right={props => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => onOpen('transfer')}
          />
        </View>
        <Section title="App unlock">
          <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Text style={{ flex: 1 }}>Verify with this phone</Text>
            <Switch accessibilityLabel="App unlock" value={unlock.enabled} disabled={unlock.busy} onValueChange={enabled => { void unlock.setEnabled(enabled); }} />
          </View>
          <Notice>{unlock.enabled ? 'App unlock is enabled. Verification is required at startup and after 30 seconds in the background.' : 'App unlock is disabled. Screenshots and recordings are allowed.'} Changes require verification. Recent-app previews stay hidden.</Notice>
          <Notice>This setting stays on this phone. It is not included in backups or sync.</Notice>
          {!!unlock.error && <Notice error>{unlock.error}</Notice>}
        </Section>
      </View>
    </Page>
  );
}
