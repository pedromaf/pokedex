import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { useFonts } from 'expo-font';

export const fonts = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  displaySemibold: 'Outfit_600SemiBold',
  display: 'Outfit_700Bold',
} as const;

export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    [fonts.regular]: DMSans_400Regular,
    [fonts.medium]: DMSans_500Medium,
    [fonts.semibold]: DMSans_600SemiBold,
    [fonts.bold]: DMSans_700Bold,
    [fonts.displaySemibold]: Outfit_600SemiBold,
    [fonts.display]: Outfit_700Bold,
  });
  return loaded || !!error;
}
