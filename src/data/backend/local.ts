import { createLocalBackend } from '../local/backend';
import { localContext } from '../local/open-native';

export const localBackend = createLocalBackend(localContext);
