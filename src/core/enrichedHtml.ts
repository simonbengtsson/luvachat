// Messages from the native composer (react-native-enriched-html) are HTML. The
// library doesn't sanitize on iOS/Android, so the server keeps only the tags
// and attributes it produces, and derives the plain text and mentions from it.

// Tag → allowed attributes
const ALLOWED_TAGS: Record<string, string[]> = {
  html: [],
  p: [],
  br: [],
  b: [],
  i: [],
  u: [],
  s: [],
  code: [],
  a: ["href"],
  // e.g. <mention indicator="@" data-user-id="…">@Alice</mention>
  mention: ["indicator", "text", "data-user-id"],
  h1: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  blockquote: [],
  codeblock: [],
  ul: ["data-type"],
  ol: [],
  li: ["checked"],
}

// Removed with their content, other unknown tags keep their text
const DROPPED_TAGS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "template",
  "svg",
  "math",
  "noscript",
  "head",
  "title",
]

// Tags ending a line in the plain text version
const LINE_TAGS = new Set([
  "p",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
])

export async function parseEnrichedHtml(html: string) {
  const sanitizedHtml = await sanitize(html)
  const { text, mentionedUserIds } = await extractTextAndMentions(sanitizedHtml)
  return { html: sanitizedHtml, text, mentionedUserIds }
}

async function sanitize(html: string) {
  return new HTMLRewriter()
    .onDocument({
      comments(comment) {
        comment.remove()
      },
    })
    .on(DROPPED_TAGS.join(","), {
      element(element) {
        element.remove()
      },
    })
    .on("*", {
      element(element) {
        if (element.removed) return
        const allowedAttributes = ALLOWED_TAGS[element.tagName]
        if (!allowedAttributes) {
          element.removeAndKeepContent()
          return
        }
        // Copied, since attributes are removed while iterating
        const attributes = [
          ...(element.attributes as unknown as Iterable<[string, string]>),
        ]
        for (const [name, value] of attributes) {
          const isAllowed =
            allowedAttributes.includes(name) &&
            (name !== "href" || /^(https?:|mailto:)/i.test(value.trim()))
          if (!isAllowed) element.removeAttribute(name)
        }
      },
    })
    .transform(new Response(html))
    .text()
}

async function extractTextAndMentions(html: string) {
  let text = ""
  const mentionedUserIds = new Set<string>()

  await new HTMLRewriter()
    .onDocument({
      text(chunk) {
        text += decodeEntities(chunk.text)
      },
    })
    .on("*", {
      element(element) {
        if (element.tagName === "br") {
          text += "\n"
        } else if (LINE_TAGS.has(element.tagName)) {
          element.onEndTag(() => {
            text += "\n"
          })
        }
      },
    })
    .on("mention[data-user-id]", {
      element(element) {
        mentionedUserIds.add(element.getAttribute("data-user-id")!)
      },
    })
    .transform(new Response(html))
    .text()

  return {
    text: text.replace(/\n{3,}/g, "\n\n").trim(),
    mentionedUserIds: [...mentionedUserIds],
  }
}

// HTMLRewriter passes text as written in the source, so entities are encoded
function decodeEntities(value: string) {
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,
    (match, entity: string) => {
      const lower = entity.toLowerCase()
      if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16))
      if (lower.startsWith("#")) return String.fromCodePoint(parseInt(lower.slice(1), 10))
      return (
        { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[lower] ??
        match
      )
    },
  )
}
