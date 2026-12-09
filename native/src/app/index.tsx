import { orpcClient, signOut } from "@/lib/orpc"
import { useQuery } from "@tanstack/react-query"
import { Stack, useTheme } from "expo-router"
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native"

export default function HomeScreen() {
  const { colors } = useTheme()
  const sessionQuery = useQuery({
    queryKey: ["session"],
    queryFn: () => orpcClient.getSession(),
  })
  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: () => orpcClient.getConversations(),
  })

  return (
    <>
      <Stack.Screen
        options={{
          // Web sign out is handled by the web auth provider
          headerRight:
            Platform.OS === "web"
              ? undefined
              : () => (
                  <Pressable onPress={signOut}>
                    <Text style={{ color: colors.primary }}>Sign out</Text>
                  </Pressable>
                ),
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={conversationsQuery.data ?? []}
        keyExtractor={(conversation) => conversation.id}
        ListHeaderComponent={
          <Text style={[styles.header, { color: colors.text }]}>
            Signed in as {sessionQuery.data?.name ?? "…"}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderColor: colors.border }]}>
            <Text style={[styles.rowText, { color: colors.text }]}>
              {item.type === "channel" ? `# ${item.name}` : item.name}
            </Text>
          </View>
        )}
      />
    </>
  )
}

const styles = StyleSheet.create({
  header: { padding: 16, fontSize: 14, opacity: 0.7 },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { fontSize: 16 },
})
