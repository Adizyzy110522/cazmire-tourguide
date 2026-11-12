import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, type, useTheme } from "../src/theme/brand";
import { Card, SearchField } from "../src/components/ui";
import { areas, places } from "../src/data/mock";

export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(q ?? "");

  // Matches place name, type (e.g. "resort") or area name
  const list = useMemo(() => {
    const s = query.trim().toLowerCase();
    if (!s) return [];
    const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "";
    return places.filter((p) =>
      `${p.name} ${p.category} ${areaName(p.areaId)}`.toLowerCase().includes(s),
    );
  }, [query]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <FlatList
        data={list}
        numColumns={2}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{
          padding: 24,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 24,
          gap: 12,
        }}
        ListHeaderComponent={
          <View style={{ marginBottom: 16, gap: 20 }}>
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              <Feather name="arrow-left" size={28} color={t.text} />
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 40,
                  letterSpacing: -1.6,
                  color: t.text,
                }}
              >
                Search
              </Text>
            </Pressable>
            <SearchField value={query} onChangeText={setQuery} />
            {query.trim() ? (
              <Text style={[type.label, { color: t.textTertiary }]}>
                {list.length} {list.length === 1 ? "result" : "results"}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <Text style={[type.body, { color: t.textSecondary }]}>
            {query.trim()
              ? `Nothing matches “${query.trim()}”. Try a place, an area, or a type like “resort”.`
              : "Type a place, an area, or a type like “resort”."}
          </Text>
        }
        renderItem={({ item }) => (
          <Card
            style={{ flex: 1, aspectRatio: 1.29 }}
            title={item.name}
            image={item.images[0]}
            onPress={() => router.push(`/place/${item.id}`)}
          />
        )}
      />
    </View>
  );
}
