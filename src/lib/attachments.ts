import * as DocumentPicker from "expo-document-picker"
import { File as FsFile } from "expo-file-system"
import * as ImagePicker from "expo-image-picker"
import { Alert, Linking, Platform } from "react-native"

// What sendMessage accepts: Files on web, base64 on native (React Native
// can't send Files through oRPC)
export type AttachmentInput =
  | File
  | { fileName: string; contentType: string; base64: string }

export type PickedAttachment = {
  uri: string
  fileName: string
  contentType: string
  sizeBytes: number | undefined
  file?: File
}

// The server takes up to about 10 MB per file (sent as base64 on native)
const MAX_FILE_BYTES = 10 * 1024 * 1024

const pickerOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  quality: 0.8,
}

export async function pickImages(): Promise<PickedAttachment[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    ...pickerOptions,
    allowsMultipleSelection: true,
    selectionLimit: 10,
  })
  return result.canceled ? [] : withinSizeLimit(result.assets.map(toPickedImage))
}

export async function takePhoto(): Promise<PickedAttachment[]> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync()
  if (!granted) return []
  const result = await ImagePicker.launchCameraAsync(pickerOptions)
  return result.canceled ? [] : withinSizeLimit(result.assets.map(toPickedImage))
}

export async function pickFiles(): Promise<PickedAttachment[]> {
  const result = await DocumentPicker.getDocumentAsync({ multiple: true })
  if (result.canceled) return []
  return withinSizeLimit(
    result.assets.map((asset) => ({
      uri: asset.uri,
      fileName: asset.name,
      contentType: asset.mimeType ?? "application/octet-stream",
      sizeBytes: asset.size,
      file: asset.file,
    })),
  )
}

// For workspaces whose worker has no R2 bucket. With a setup URL (workspaces
// from Luvaflare), offers to open it for whoever manages the workspace.
export function alertAttachmentsNotSetUp(setupUrl: string | null) {
  const title = "Attachments aren't available"
  const intro = "File attachments aren't turned on for this workspace yet."
  if (!setupUrl) {
    const message = `${intro} Ask whoever set it up to turn them on.`
    if (Platform.OS === "web") {
      window.alert(message)
    } else {
      Alert.alert(title, message)
    }
    return
  }

  const message = `${intro} If you manage it, you can turn them on in Luvaflare.`
  if (Platform.OS === "web") {
    if (window.confirm(`${message} Open Luvaflare?`)) {
      window.open(setupUrl, "_blank")
    }
  } else {
    Alert.alert(title, message, [
      { text: "Not now", style: "cancel" },
      { text: "Open Luvaflare", onPress: () => Linking.openURL(setupUrl) },
    ])
  }
}

function withinSizeLimit(attachments: PickedAttachment[]) {
  const tooLarge = attachments.filter(
    (attachment) => (attachment.sizeBytes ?? 0) > MAX_FILE_BYTES,
  )
  if (tooLarge.length > 0) {
    const message = `${tooLarge.map((a) => a.fileName).join(", ")} ${tooLarge.length === 1 ? "is" : "are"} over 10 MB.`
    if (Platform.OS === "web") {
      window.alert(message)
    } else {
      Alert.alert("File too large", message)
    }
  }
  return attachments.filter((attachment) => !tooLarge.includes(attachment))
}

function toPickedImage(
  asset: ImagePicker.ImagePickerAsset,
): PickedAttachment {
  const contentType = asset.mimeType ?? "image/jpeg"
  return {
    uri: asset.uri,
    fileName:
      asset.fileName ?? `photo-${Date.now()}.${contentType.split("/")[1]}`,
    contentType,
    sizeBytes: asset.fileSize,
    file: asset.file,
  }
}

export async function toAttachmentInput(
  attachment: PickedAttachment,
): Promise<AttachmentInput> {
  if (Platform.OS === "web") {
    return attachment.file!
  }
  return {
    fileName: attachment.fileName,
    contentType: attachment.contentType,
    base64: await new FsFile(attachment.uri).base64(),
  }
}
