import { useWorkspaceMembers } from "@/data/members"
import { orpcClient } from "@/lib/orpc"
import { Linking, Text, View } from "react-native"

// Shown when the worker runs in demo mode (no Luvabase or Cloudflare Access)
export function DemoBanner({ currentUserId }: { currentUserId: string }) {
  const { data: members = [] } = useWorkspaceMembers()

  async function switchUser(userId: string) {
    await orpcClient.switchDevUser({ userId })
    window.location.reload()
  }

  return (
    <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1 bg-[#f39c12] px-4 py-1.5">
      <Text className="text-sm text-white">
        <Text className="font-medium">Demo mode.</Text> Not connected to
        Cloudflare Access.{" "}
        <Text
          className="font-medium underline"
          onPress={() =>
            Linking.openURL("https://github.com/simonbengtsson/luvachat#cloudflare")
          }
        >
          Read more
        </Text>
      </Text>
      <Text className="text-sm text-white/70">|</Text>
      <Text className="text-sm font-medium text-white">Current user</Text>
      <select
        value={currentUserId}
        onChange={(event) => void switchUser(event.target.value)}
        style={{
          fontSize: 13,
          borderRadius: 6,
          padding: "2px 6px",
          color: "white",
          background: "rgba(255,255,255,0.1)",
          border: "1px solid rgba(255,255,255,0.4)",
        }}
      >
        {members.map((member) => (
          <option key={member.id} value={member.id} style={{ color: "black" }}>
            {member.name}
          </option>
        ))}
      </select>
    </View>
  )
}
