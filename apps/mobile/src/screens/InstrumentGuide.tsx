import { Linking, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import { instrumentGuide } from '@financial-life/domain/instrument-guide';
import { Page } from '../components';

export function InstrumentGuide() {
  const { colors } = useTheme();
  const source = ({ label, url }: { label: string; url: string }) => (
    <Button
      accessibilityRole="link"
      icon="open-in-new"
      onPress={() => void Linking.openURL(url)}
      textColor={colors.onSurface}
      style={{ alignSelf: 'flex-start' }}
      contentStyle={{ minHeight: 48 }}
      labelStyle={{ flexShrink: 1, textAlign: 'left' }}
    >
      {label}
    </Button>
  );

  return (
    <Page>
      <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', gap: 24 }}>
        <Text variant="bodyLarge">{instrumentGuide.introduction}</Text>
        {instrumentGuide.sections.map(section => (
          <View key={section.title} style={{ gap: 8 }}>
            <Text variant="titleLarge" accessibilityRole="header">{section.title}</Text>
            <Text variant="bodyMedium">{section.description}</Text>
            <Text variant="bodyMedium" selectable>{section.example.text}</Text>
            {source(section.example)}
          </View>
        ))}
        <View style={{ gap: 8 }}>
          <Text variant="titleLarge" accessibilityRole="header">Choosing an exposure</Text>
          {instrumentGuide.exposures.map(exposure => (
            <View key={exposure.text}>
              <Text variant="bodyMedium">{exposure.text}</Text>
              {exposure.source && source(exposure.source)}
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}
