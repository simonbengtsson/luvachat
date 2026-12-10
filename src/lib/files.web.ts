import { Linking } from "react-native"
import { getCredentials } from "./auth"

type Attachment = { id: string; storageKey: string; contentType: string }

// Message attachments are served by the workspace at /files/<storage key>
export function getFileUrl(storageKey: string) {
  const path = storageKey.split("/").map(encodeURIComponent).join("/")
  return new URL(`/files/${path}`, getCredentials()!.serverUrl).toString()
}

// Web sends the session cookies
export function getFileSource(storageKey: string) {
  return { uri: getFileUrl(storageKey) }
}

// Opens the file in a new tab: images show there, other files download (the
// server sends them as attachments)
export async function openAttachments(
  attachments: Attachment[],
  index: number,
) {
  await Linking.openURL(getFileUrl(attachments[index].storageKey))
}
