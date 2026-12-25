import { useLocalSearchParams } from 'expo-router';

import { PokemonDetailScreen } from '@/features/pokedex/pokemon-detail-screen';

export default function PokemonDetailRoute() {
  const { id, pokemon } = useLocalSearchParams<{ id?: string; pokemon?: string }>();
  return <PokemonDetailScreen speciesId={Number(id)} pokemonId={pokemon ? Number(pokemon) : null} />;
}
