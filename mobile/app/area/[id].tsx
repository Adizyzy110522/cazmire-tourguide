import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, type, useTheme } from "../../src/theme/brand";
import { Card, SearchField } from "../../src/components/ui";
import { areas, places } from "../../src/data/mock";

export default function AreaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const area = areas.find((a) => a.id === id);

  const list = useMemo(
    () =>
      places.filter(
        (p) =>
          p.areaId === id &&
          p.name.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [id, q],
  );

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
                {area?.name}
              </Text>
            </Pressable>
            <SearchField value={q} onChangeText={setQ} />
          </View>
        }
        ListEmptyComponent={
          <Text style={[type.body, { color: t.textSecondary }]}>
            No places match “{q}”. Try a different name.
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
