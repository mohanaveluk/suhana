import { ChatMessage, ChatReplyPreview } from '../../models/user.model';

/** Mirrors suhana-api `DELETE_FOR_EVERYONE_WINDOW_MS`: the sender may delete for everyone for an hour. */
export const DELETE_FOR_EVERYONE_WINDOW_MS = 60 * 60 * 1000;
/** API limits (`ForwardMessagesDto`). */
export const MAX_FORWARD_MESSAGES = 10;
export const MAX_FORWARD_CHATS = 5;

/**
 * Voice messages are named `voice-message-YYYYMMDD-HHMMSS.<ext>`: M4A from the mobile app, and
 * M4A, WebM or Ogg from the website, depending on the browser.
 */
const VOICE_MESSAGE = /(^|\/|-)voice-message-\d{8}-\d{6}\.(m4a|webm|ogg)$/i;

export function isVoiceMessage(nameOrUrl: string | null | undefined): boolean {
  return !!nameOrUrl && VOICE_MESSAGE.test(nameOrUrl.split('?')[0]);
}

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'heic'];
const VIDEO_EXT = ['mp4', 'webm', 'mov', 'avi', 'mkv', '3gp'];
const AUDIO_EXT = ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a', 'opus'];

export interface MessageSummary {
  icon: string | null;
  text: string;
}

/** Optimistic messages that the server hasn't confirmed yet have no actions. */
export function isLocalMessage(m: ChatMessage): boolean {
  return m.deliveryStatus === 'sending' || m.deliveryStatus === 'failed' || m.id.startsWith('msg_');
}

export function isDeletedMessage(m: Pick<ChatMessage, 'deletedAt' | 'isDeleted'>): boolean {
  return !!m.deletedAt || !!m.isDeleted;
}

export function canDeleteForEveryone(m: ChatMessage, myId: string, now = Date.now()): boolean {
  if (m.senderId !== myId || isDeletedMessage(m) || isLocalMessage(m)) return false;
  return now - new Date(m.timestamp).getTime() < DELETE_FOR_EVERYONE_WINDOW_MS;
}

export function canReply(m: ChatMessage): boolean {
  return !isLocalMessage(m) && !isDeletedMessage(m) && m.type !== 'system';
}

export function canForward(m: ChatMessage): boolean {
  return canReply(m);
}

export function canCopy(m: ChatMessage): boolean {
  return !isDeletedMessage(m) && m.type !== 'attachment' && !!m.content;
}

/** The original file name from an attachment URL (`.../<uuid>-<name>`). */
export function fileNameOf(url: string): string {
  let last = url.split('?')[0].split('/').pop() ?? '';
  try { last = decodeURIComponent(last); } catch { /* keep it as it is */ }
  // Uploads are stored as `<uuid>-<original name>`.
  return last.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i, '');
}

/** A readable file name: the stored name, unless it is really a URL. */
export function attachmentName(name: string | null | undefined, url: string | null | undefined): string {
  if (name && !name.includes('://') && !name.startsWith('blob:')) return name;
  return url ? fileNameOf(url) : '';
}

/** One-line description, for quotes, the chat list and the reply bar. */
export function messageSummary(
  m: Pick<ChatMessage, 'type' | 'content' | 'deletedAt' | 'isDeleted' | 'attachmentUrl' | 'attachments'> | ChatReplyPreview,
): MessageSummary {
  if (isDeletedMessage(m as ChatMessage)) return { icon: 'block', text: 'This message was deleted' };
  if (m.type !== 'attachment') return { icon: null, text: m.content ?? '' };

  const att = 'attachments' in m ? m.attachments?.[0] : undefined;
  const url = att?.url ?? m.attachmentUrl ?? '';
  const name = attachmentName(att?.name, url) || m.content || 'File';
  if (isVoiceMessage(name) || isVoiceMessage(url)) return { icon: 'mic', text: 'Voice message' };

  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const kind = att?.type
    ?? (IMAGE_EXT.includes(ext) ? 'image' : VIDEO_EXT.includes(ext) ? 'video' : AUDIO_EXT.includes(ext) ? 'audio' : 'document');
  switch (kind) {
    case 'image': return { icon: 'photo_camera', text: 'Photo' };
    case 'video': return { icon: 'videocam', text: 'Video' };
    case 'audio': return { icon: 'audiotrack', text: name };
    default: return { icon: 'description', text: name };
  }
}

export function messageSummaryText(m: Parameters<typeof messageSummary>[0]): string {
  return messageSummary(m).text;
}

/** The quote a locally sent reply shows until the server returns its own. */
export function replyPreviewOf(m: ChatMessage): ChatReplyPreview {
  return {
    id: m.id,
    senderId: m.senderId,
    type: m.type,
    content: (m.content ?? '').slice(0, 200),
    attachmentUrl: m.attachments?.[0]?.url ?? m.attachmentUrl ?? null,
    isDeleted: isDeletedMessage(m),
  };
}
