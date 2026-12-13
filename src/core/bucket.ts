// R2 is optional: without a MAIN_BUCKET binding the workspace runs without
// attachments
export function getBucket(env: Cloudflare.Env): R2Bucket | undefined {
  return (env as Partial<Cloudflare.Env>).MAIN_BUCKET
}

export const ATTACHMENTS_SETUP_MESSAGE =
  "File attachments aren't turned on for this workspace yet. Ask whoever set it up to turn them on."
