import { supabase } from '@/integrations/supabase/client';

export async function getSignedChatAttachmentUrl(path: string, expiresInSeconds: number = 60 * 60): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('chat_attachments')
    .createSignedUrl(path, expiresInSeconds);
  if (error) {
    console.error('Error getting signed URL for chat attachment:', error);
    return null;
  }
  return data?.signedUrl || null;
}

/**
 * Messages store either the file's path in the chat_attachments bucket or (older ones) a full URL to it.
 * Returns the path, or null when it is some other link.
 */
export function chatAttachmentPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith('http')) return raw;
  const m = raw.match(/\/chat_attachments\/([^?#]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

/** A link that opens the attachment right now (a signed link as it is, otherwise a freshly signed one). */
export async function signChatAttachment(raw: string | null | undefined): Promise<string | null> {
  if (!raw) return null;
  if (raw.startsWith('http') && raw.includes('token=')) return raw;
  const path = chatAttachmentPath(raw);
  if (!path) return raw.startsWith('http') ? raw : null;
  return getSignedChatAttachmentUrl(path);
}

/** Best effort: delete an unsent message's file. Failing to is harmless (the message itself is already cleared). */
export async function removeChatAttachment(raw: string | null | undefined): Promise<void> {
  const path = chatAttachmentPath(raw);
  if (!path) return;
  try {
    await supabase.storage.from('chat_attachments').remove([path]);
  } catch (err) {
    console.warn('Could not remove the unsent attachment from storage:', err);
  }
}
