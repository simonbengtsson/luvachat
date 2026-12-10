import { Directory, File, Paths } from "expo-file-system"
import * as Sharing from "expo-sharing"
import { Platform } from "react-native"
import { getCredentials } from "./auth"

type Attachment = { id: string; storageKey: string; contentType: string }

// Message attachments are served by the workspace at /files/<storage key>
export function getFileUrl(storageKey: string) {
  const path = storageKey.split("/").map(encodeURIComponent).join("/")
  return new URL(`/files/${path}`, getCredentials()!.serverUrl).toString()
}

// For expo-image: native sends its bearer token, web the session cookies
export function getFileSource(storageKey: string) {
  return { uri: getFileUrl(storageKey), headers: getAuthHeaders() }
}

function getAuthHeaders(): Record<string, string> | undefined {
  const { token } = getCredentials()!
  return token ? { authorization: `Bearer ${token}` } : undefined
}

// Downloads the attachments (once) and opens them in Quick Look on iOS,
// starting at `index` and swipeable between them, or the system viewer on
// Android. Falls back to the share sheet for files that can't be previewed.
export async function openAttachments(
  attachments: Attachment[],
  index: number,
) {
  // Android previews one file at a time
  if (Platform.OS === "android") {
    attachments = [attachments[index]]
    index = 0
  }
  const files = await Promise.all(attachments.map(downloadAttachment))
  if (await File.canPreview(files)) {
    await File.preview(files, { initialIndex: index })
  } else {
    await Sharing.shareAsync(files[index].uri, {
      mimeType: attachments[index].contentType,
    })
  }
}

async function downloadAttachment(attachment: Attachment) {
  // Keys are attachments/<id>-<file name>, so keep the file name for viewers
  const fileName = attachment.storageKey
    .split("/")
    .pop()!
    .slice(attachment.id.length + 1)
  const directory = new Directory(Paths.cache, "attachments", attachment.id)
  const file = new File(directory, fileName || "file")
  if (!file.exists) {
    directory.create({ intermediates: true, idempotent: true })
    await File.downloadFileAsync(getFileUrl(attachment.storageKey), file, {
      headers: getAuthHeaders(),
    })
  }
  return file
}
