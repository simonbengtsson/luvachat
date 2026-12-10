import { File as FsFile } from "expo-file-system"
import * as ImagePicker from "expo-image-picker"
import { Platform } from "react-native"

// What sendMessage accepts: Files on web, base64 on native (React Native
// can't send Files through oRPC)
export type AttachmentInput =
  | File
  | { fileName: string; contentType: string; base64: string }

export type PickedAttachment = {
  uri: string
  fileName: string
  contentType: string
  file?: File
}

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
  return result.canceled ? [] : result.assets.map(toPickedAttachment)
}

export async function takePhoto(): Promise<PickedAttachment[]> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync()
  if (!granted) return []
  const result = await ImagePicker.launchCameraAsync(pickerOptions)
  return result.canceled ? [] : result.assets.map(toPickedAttachment)
}

function toPickedAttachment(
  asset: ImagePicker.ImagePickerAsset,
): PickedAttachment {
  const contentType = asset.mimeType ?? "image/jpeg"
  return {
    uri: asset.uri,
    fileName:
      asset.fileName ?? `photo-${Date.now()}.${contentType.split("/")[1]}`,
    contentType,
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
