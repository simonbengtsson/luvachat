import { Image } from "expo-image"
import { Text, View } from "react-native"

export function Avatar({
  name,
  imageUrl,
  size = 36,
}: {
  name: string
  imageUrl?: string | null
  size?: number
}) {
  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={{ width: size, height: size, borderRadius: size / 4.5 }}
      />
    )
  }
  return (
    <View
      className="items-center justify-center bg-muted"
      style={{ width: size, height: size, borderRadius: size / 4.5 }}
    >
      <Text className="font-medium text-muted-foreground">
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  )
}
