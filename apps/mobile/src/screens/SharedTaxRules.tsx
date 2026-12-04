import { View } from 'react-native';
import { Text } from 'react-native-paper';
import { displayDate } from '@financial-life/domain/input';
import { sharedTaxRules } from '@financial-life/domain/sale-tax';
import { Page } from '../components';

export function SharedTaxRules() {
  return <Page>
    <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', gap: 24 }}>
      <Text variant="bodyLarge">{sharedTaxRules.scope}</Text>
      {sharedTaxRules.periods.map(period => <View key={period.effectiveDate} style={{ gap: 12 }}>
        <Text variant="titleLarge" accessibilityRole="header">Effective {displayDate(period.effectiveDate)}</Text>
        {period.entries.map(entry => <View key={entry.title} style={{ gap: 4 }}>
          <Text variant="titleMedium" accessibilityRole="header">{entry.title}</Text>
          <Text variant="bodyMedium" selectable>{entry.description}</Text>
        </View>)}
      </View>)}
      <View style={{ gap: 4 }}>
        <Text variant="titleLarge" accessibilityRole="header">Manual rates</Text>
        <Text variant="titleMedium" accessibilityRole="header">{sharedTaxRules.manual.title}</Text>
        <Text variant="bodyMedium">{sharedTaxRules.manual.description}</Text>
      </View>
    </View>
  </Page>;
}
