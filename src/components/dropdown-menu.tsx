import type { LucideIcon } from "lucide-react-native"
import { useRef, useState, type ComponentRef } from "react"
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native"
import { cn } from "@/lib/utils"

export type DropdownMenuItem = {
  label: string
  onPress: () => void
  destructive?: boolean
}

// Icon button opening a small menu below it. Used where there's no native
// header menu (wide screens, web, Android).
export function DropdownMenu({
  icon: Icon,
  accessibilityLabel,
  items,
}: {
  icon: LucideIcon
  accessibilityLabel: string
  items: DropdownMenuItem[]
}) {
  const triggerRef = useRef<ComponentRef<typeof Pressable>>(null)
  const [position, setPosition] = useState<{ top: number; right: number }>()
  const { width } = useWindowDimensions()

  return (
    <>
      <Pressable
        ref={triggerRef}
        accessibilityLabel={accessibilityLabel}
        className="rounded-lg p-2 active:bg-accent"
        onPress={() =>
          triggerRef.current?.measureInWindow((x, y, triggerWidth, height) =>
            setPosition({ top: y + height + 4, right: width - x - triggerWidth }),
          )
        }
      >
        <Icon size={20} className="text-foreground" />
      </Pressable>
      <Modal
        visible={Boolean(position)}
        transparent
        animationType="fade"
        onRequestClose={() => setPosition(undefined)}
      >
        <Pressable className="flex-1" onPress={() => setPosition(undefined)}>
          <View
            className="absolute min-w-48 rounded-lg border border-border bg-background p-1 shadow-lg"
            style={position}
          >
            {items.map((item) => (
              <Pressable
                key={item.label}
                className="rounded-md px-3 py-2 active:bg-accent"
                onPress={() => {
                  setPosition(undefined)
                  item.onPress()
                }}
              >
                <Text
                  className={cn(
                    "text-sm",
                    item.destructive ? "text-destructive" : "text-foreground",
                  )}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  )
}
