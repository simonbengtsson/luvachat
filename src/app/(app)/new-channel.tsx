import { ScreenHeader } from "@/components/screen-header"
import {
  sanitizeChannelName,
  useCreateChannel,
} from "@/data/conversation-actions"
import { automaticContentInset } from "@/lib/layout"
import { useState } from "react"
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"

export default function NewChannelScreen() {
  const [name, setName] = useState("")
  const createChannel = useCreateChannel()
  const channelName = sanitizeChannelName(name)
  const canCreate = Boolean(channelName) && !createChannel.isPending

  const create = () => {
    if (canCreate) createChannel.mutate(channelName)
  }

  return (
    <View className="flex-1">
      <ScreenHeader
        title="New channel"
        right={
          createChannel.isPending ? (
            <ActivityIndicator />
          ) : (
            <Pressable
              onPress={create}
              disabled={!canCreate}
              className="px-2 py-1"
            >
              <Text
                className={
                  canCreate
                    ? "text-base font-semibold text-primary"
                    : "text-base font-semibold text-muted-foreground"
                }
              >
                Create
              </Text>
            </Pressable>
          )
        }
      />
      <ScrollView
        {...automaticContentInset}
        className="flex-1"
        contentContainerClassName="gap-2 p-4"
        keyboardShouldPersistTaps="handled"
      >
        <TextInput
          className="rounded-lg border border-input px-3.5 py-2.5 text-base text-foreground"
          value={name}
          onChangeText={setName}
          onSubmitEditing={create}
          placeholder="Channel name"
          placeholderClassName="text-muted-foreground"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
        />
        <Text className="text-sm text-muted-foreground">
          {channelName
            ? `Creates # ${channelName}`
            : "Lowercase letters and numbers, like general"}
        </Text>
        {createChannel.error && (
          <Text className="text-sm text-destructive">
            Couldn't create the channel. Please try again.
          </Text>
        )}
      </ScrollView>
    </View>
  )
}
