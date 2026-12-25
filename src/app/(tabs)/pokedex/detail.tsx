import { useLocalSearchParams } from 'expo-router';

import { PokemonDetailScreen } from '@/features/pokedex/pokemon-detail-screen';

export default function PokemonDetailRoute() {
  const { id, pokemon, form } = useLocalSearchParams<{ id?: string; pokemon?: string; form?: string }>();
  return (
    <PokemonDetailScreen
      speciesId={Number(id)}
      pokemonId={pokemon ? Number(pokemon) : null}
      formSlug={form ?? null}
    />
  );
}
