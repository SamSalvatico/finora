import { registerRootComponent } from 'expo';
import App from './App';
if (process.env.EXPO_PUBLIC_NATIVE_CHECKS === '1') {
  registerRootComponent(require('./src/native-checks').default);
} else {
  registerRootComponent(App);
}
