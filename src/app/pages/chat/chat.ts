import {
  Component, ChangeDetectionStrategy, inject, signal, computed,
  OnInit, OnDestroy, ViewChild, ElementRef, effect, DestroyRef, HostListener,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MaterialModule } from '../../shared/modules/material.module';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ChatService } from '../../services/chat.service';
import { AuthService } from '../../services/auth.service';
import { InterestService } from '../../services/interest.service';
import { ApiService } from '../../services/api.service';
import { CallingService } from '../../services/calling.service';
import { Conversation, InterestRequest, CallType, MessageDeliveryStatus, ChatMessage, ChatReplyPreview } from '../../models/user.model';
import { DeleteScope } from '../../services/chat.service';
import {
  MAX_FORWARD_MESSAGES, attachmentName, canCopy, canDeleteForEveryone, canForward, canReply,
  isDeletedMessage, isLocalMessage, isVoiceMessage, messageSummary,
} from './message-actions.util';
import { ChatAudioComponent, ChatVideoComponent, FileBadgeComponent, formatClock } from './chat-media';
import {
  METER_CEIL_DB, METER_FLOOR_DB, MAX_VOICE_MESSAGE_MS, MIN_VOICE_MESSAGE_MS, SILENCE_DB,
  VoiceRecorder, VoiceRecorderStartError, describeRecorderError,
} from './voice-recorder';
import {
  DeleteMessagesDialogComponent, DeleteMessagesDialogData, DeleteMessagesDialogResult,
  ForwardMessagesDialogComponent, ForwardMessagesDialogData,
  MessageInfoDialogComponent, MessageInfoDialogData,
  SendFilesDialogComponent, SendFilesDialogData,
} from './message-dialogs';

type SidebarTab = 'chats' | 'interests';

const ACCEPTED_IMAGE_VIDEO = 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm';
const ACCEPTED_DOCS = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip';
const ACCEPTED_AUDIO = 'audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/aac,.m4a';

@Component({
  selector: 'app-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe, MaterialModule, RouterLink, ChatVideoComponent, ChatAudioComponent, FileBadgeComponent],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class ChatComponent implements OnInit, OnDestroy {
  protected readonly chatService = inject(ChatService);
  protected readonly authService = inject(AuthService);
  protected readonly interestService = inject(InterestService);
  private readonly api = inject(ApiService);
  private readonly callingService = inject(CallingService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('messagesArea') private messagesAreaRef!: ElementRef<HTMLElement>;
  @ViewChild('imageFileInput') private imageFileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('docFileInput') private docFileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('audioFileInput') private audioFileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('messageInput') private messageInputRef?: ElementRef<HTMLTextAreaElement>;

  // ─── Sidebar state ───
  protected readonly activeTab = signal<SidebarTab>('chats');
  protected readonly searchQuery = signal('');
  protected readonly showSearch = signal(false);
  protected readonly mobileSidebarOpen = signal(true);

  // ─── Chat area state ───
  protected readonly activeConv = signal<Conversation | null>(null);
  /** Bound directly to the service's reactive map — updates on polling AND WS events. */
  protected readonly messages = this.chatService.activeMessages;
  protected readonly messageText = signal('');
  protected readonly showIcebreakers = signal(false);
  protected readonly isUploading = signal(false);
  protected readonly isLoadingMessages = signal(false);
  protected readonly isLoadingConversations = signal(true);

  // ─── Premium modal ───
  protected readonly showPremiumModal = signal(false);
  protected readonly premiumModalReason = signal('');

  // ─── Message actions (menu, reply, select, forward, delete, info) ───
  /** The message being replied to; shown above the input box. */
  protected readonly replyTo = signal<ChatMessage | null>(null);
  protected readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  protected readonly selecting = computed(() => this.selectedIds().size > 0);
  /** Briefly highlighted after jumping to a quoted message. */
  protected readonly highlightId = signal<string | null>(null);
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;
  protected readonly selectedMessages = computed(() => {
    const ids = this.selectedIds();
    return this.messages().filter(m => ids.has(m.id));
  });
  protected readonly selectionCanReply = computed(() =>
    this.selectedMessages().length === 1 && canReply(this.selectedMessages()[0]));
  protected readonly selectionCanCopy = computed(() => this.selectedMessages().some(canCopy));
  protected readonly selectionCanForward = computed(() => {
    const msgs = this.selectedMessages();
    return msgs.length > 0 && msgs.length <= MAX_FORWARD_MESSAGES && msgs.every(canForward);
  });
  protected readonly canReply = canReply;
  protected readonly canCopy = canCopy;
  protected readonly canForward = canForward;
  protected readonly isDeleted = isDeletedMessage;
  protected readonly isLocal = isLocalMessage;
  protected readonly summary = messageSummary;

  // ─── Voice message recording ───
  private recorder: VoiceRecorder | null = null;
  private recTimer: ReturnType<typeof setInterval> | null = null;
  protected readonly recording = signal(false);
  /** Starting: waiting for the microphone permission prompt. */
  protected readonly recStarting = signal(false);
  protected readonly recElapsedMs = signal(0);
  protected readonly recLevelDb = signal(-100);
  /** No sound for 2 s or more: probably a muted or wrong microphone. */
  protected readonly recQuiet = signal(false);
  private recPeakDb = -100;
  /** A stopped recording waiting to be listened to, then sent or discarded. */
  protected readonly recReview = signal<{ file: File; url: string; durationMs: number } | null>(null);
  private recQuietSince = 0;
  /** Five bars lit by the current level, like the app's meter. */
  protected readonly meterBars = computed(() => {
    const db = this.recLevelDb();
    const lit = Math.round(((db - METER_FLOOR_DB) / (METER_CEIL_DB - METER_FLOOR_DB)) * 5);
    return [0, 1, 2, 3, 4].map(i => i < lit);
  });
  protected readonly clock = formatClock;
  protected readonly isVoice = isVoiceMessage;
  protected readonly attName = attachmentName;

  // ─── Phone reveal ───
  protected readonly revealedPhone = signal<string | null>(null);

  // ─── Typing debounce ───
  private typingTimer: ReturnType<typeof setTimeout> | null = null;

  // ─── Computed ───
  protected readonly currentUserId = computed(() => this.authService.user()?.id ?? 'me');
  protected readonly isPremium = computed(() => this.authService.isPremium());

  protected readonly filteredConversations = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const convs = this.chatService.allConversations();
    if (!q) return convs;
    return convs.filter(c => {
      const p = c.partnerProfile;
      return p?.firstName?.toLowerCase().includes(q) ||
        p?.lastName?.toLowerCase().includes(q) ||
        p?.location?.city?.toLowerCase().includes(q) ||
        c.lastMessage?.content?.toLowerCase().includes(q);
    });
  });

  protected readonly pendingInterests = computed(() =>
    this.interestService.pendingReceived(),
  );

  protected readonly pendingInterestsCount = computed(() =>
    this.interestService.pendingReceivedCount(),
  );

  protected readonly canSend = computed(() =>
    (!!this.messageText().trim() || false) && !!this.activeConv(),
  );

  /**
   * Merges the stable profile snapshot (partnerProfile, id) from activeConv
   * with the live real-time status (isTyping, isOnline, lastSeen) from the
   * service's reactive conversations list. This ensures the chat header and
   * typing bubble re-render whenever the service updates those fields.
   */
  protected readonly activeConvLive = computed(() => {
    const snapshot = this.activeConv();
    if (!snapshot) return null;
    const live = this.chatService.activeConversationLive();
    if (!live) return snapshot;
    return {
      ...snapshot,
      isTyping: live.isTyping,
      isOnline: live.isOnline,
      lastSeen: live.lastSeen,
      unreadCount: live.unreadCount,
    };
  });

  protected readonly acceptedFileTypes = {
    image: ACCEPTED_IMAGE_VIDEO,
    doc: ACCEPTED_DOCS,
    audio: ACCEPTED_AUDIO,
  };

  constructor() {
    // Scroll to the bottom when a message arrives at the end — not when one is deleted or selected.
    let lastId: string | undefined;
    effect(() => {
      const msgs = this.messages();
      const id = msgs[msgs.length - 1]?.id;
      if (id && id !== lastId) setTimeout(() => this.scrollToBottom(), 50);
      lastId = id;
    });
  }

  async ngOnInit(): Promise<void> {
    // Connect WebSocket with JWT
    const token = localStorage.getItem('suhana_token');
    if (token) {
      this.chatService.connectWebSocket(token);
    }

    // Load interests and conversations in parallel
    await Promise.allSettled([
      this.interestService.loadInterests(),
      this.chatService.loadConversations(),
    ]);
    this.isLoadingConversations.set(false);

    // Deep-link support: /chat?profileId=... preselects that partner's conversation
    // (e.g. the "Start Chat" button on profile-view/profile-match). Subscribing —
    // rather than only reading the snapshot once — also handles navigating to
    // /chat?profileId=... again while this component instance is still alive.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const profileId = params.get('profileId');
        if (profileId) void this.openConversationForProfile(profileId);
      });

    // No profileId requested — fall back to the most recent conversation, as before.
    if (!this.route.snapshot.queryParamMap.get('profileId')) {
      const convs = this.chatService.allConversations();
      if (convs.length > 0) {
        await this.openConversation(convs[0]);
      }
    }
  }

  /** Opens the conversation whose partner matches the ?profileId=... from the URL. */
  private async openConversationForProfile(profileId: string): Promise<void> {
    const conv = this.chatService.allConversations().find(c =>
      c.partnerProfile?.id === profileId || c.partnerProfile?.userId === profileId,
    );
    if (!conv) {
      this.snackBar.open('No existing conversation with this profile yet.', 'OK', { duration: 3000 });
      return;
    }
    if (this.activeConv()?.id === conv.id) return; // already open
    await this.openConversation(conv);
  }

  ngOnDestroy(): void {
    this.cancelRecording();
    if (this.typingTimer) clearTimeout(this.typingTimer);
    if (this.highlightTimer) clearTimeout(this.highlightTimer);
    this.chatService.disconnectWebSocket();
  }

  async openConversation(conv: Conversation): Promise<void> {
    this.cancelRecording();
    this.activeConv.set(conv);
    this.replyTo.set(null);
    this.selectedIds.set(new Set());
    this.mobileSidebarOpen.set(false);
    this.isLoadingMessages.set(true);
    this.revealedPhone.set(null);

    await this.chatService.setActiveConversation(conv.id);
    const msgs = await this.chatService.loadMessages(conv.id);
    this.isLoadingMessages.set(false);
    this.showIcebreakers.set(msgs.length === 0);
    this.scrollToBottom();
  }

  async sendMessage(): Promise<void> {
    const text = this.messageText().trim();
    if (!text || !this.activeConv()) return;

    const conv = this.activeConv()!;
    const partnerId = conv.partnerProfile?.userId ?? conv.participants.find(p => p !== this.currentUserId()) ?? '';

    const replyTo = this.replyTo();
    this.messageText.set('');
    this.replyTo.set(null);
    this.showIcebreakers.set(false);
    this.stopTypingIndicator(conv.id);

    const refused = await this.chatService.sendTextMessage(conv.id, this.currentUserId(), partnerId, text, 'text', replyTo);
    if (refused) {
      this.snackBar.open(refused, 'OK', { duration: 6000 });
      if (!this.messageText() && this.activeConv()?.id === conv.id) this.messageText.set(text);
    }
  }

  async sendIcebreaker(text: string): Promise<void> {
    this.messageText.set(text);
    await this.sendMessage();
  }

  onMessageInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.messageText.set(value);
    this.autoResizeTextarea(event.target as HTMLTextAreaElement);

    const conv = this.activeConv();
    if (!conv) return;

    this.chatService.sendTypingIndicator(conv.id, true);

    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.stopTypingIndicator(conv.id), 2500);
  }

  onEnterKey(event: Event): void {
    const ke = event as KeyboardEvent;
    if (!ke.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  triggerFileInput(type: 'image' | 'doc' | 'audio'): void {
    const map = {
      image: this.imageFileInput,
      doc: this.docFileInput,
      audio: this.audioFileInput,
    };
    map[type]?.nativeElement.click();
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files || files.length === 0 || !this.activeConv()) return;

    const conv = this.activeConv()!;
    const partnerId = conv.partnerProfile?.userId ?? conv.participants.find(p => p !== this.currentUserId()) ?? '';
    const picked = Array.from(files);
    input.value = '';
    const tooBig = picked.filter(f => f.size > 25 * 1024 * 1024);
    tooBig.forEach(f => this.snackBar.open(`${f.name} is over the 25 MB limit`, 'OK', { duration: 3000 }));
    const toSend = picked.filter(f => f.size <= 25 * 1024 * 1024 && f.size > 0);
    if (!toSend.length) return;

    const confirmed = await new Promise<boolean | undefined>(resolve =>
      this.dialog.open<SendFilesDialogComponent, SendFilesDialogData, boolean>(SendFilesDialogComponent, {
        data: { files: toSend, partnerName: conv.partnerProfile?.firstName ?? 'them' },
        autoFocus: 'dialog', width: '460px', maxWidth: '95vw',
      }).afterClosed().subscribe(resolve));
    if (!confirmed || this.activeConv()?.id !== conv.id) return;

    this.isUploading.set(true);
    // A reply applies to the first file only, as in other chat apps.
    let replyTo = this.replyTo();
    this.replyTo.set(null);
    try {
      for (const file of toSend) {
        await this.chatService.sendAttachment(conv.id, this.currentUserId(), partnerId, file, replyTo);
        replyTo = null;
      }
    } finally {
      this.isUploading.set(false);
    }
  }

  async initiateCall(type: CallType): Promise<void> {
    if (!this.isPremium()) {
      this.premiumModalReason.set(type === 'video' ? 'video calling' : 'audio calling');
      this.showPremiumModal.set(true);
      return;
    }
    const conv = this.activeConv();
    const partner = conv?.partnerProfile;
    if (!conv || !partner) return;

    const photo = partner.photos?.find(p => p.isPrimary) ?? partner.photos?.[0];
    await this.callingService.initiateCall(conv.id, type, {
      id: partner.userId,
      name: `${partner.firstName} ${partner.lastName ?? ''}`.trim(),
      photoUrl: photo?.url,
    });
  }

  async revealPhone(): Promise<void> {
    if (!this.isPremium()) {
      this.premiumModalReason.set('viewing phone numbers');
      this.showPremiumModal.set(true);
      return;
    }
    const partnerId = this.activeConv()?.partnerProfile?.userId;
    if (!partnerId) return;
    try {
      const { firstValueFrom } = await import('rxjs');
      const res = await firstValueFrom(this.api.revealPhoneNumber(partnerId));
      this.revealedPhone.set(res?.mobile ?? res?.data?.mobile ?? 'Not available');
    } catch(error: any) {
      const message =
        error?.error?.message ||   // NestJS HttpException
        error?.message ||          // Generic JS Error
        'Could not fetch phone number';

      this.snackBar.open(message, 'OK', { duration: 3000 });
    }
  }

  async acceptInterest(interest: InterestRequest): Promise<void> {
    try {
      await this.interestService.acceptInterest(interest.id);
      if (interest.fromUser?.profile) {
        this.chatService.addConversationFromInterest(interest.fromUser);
      }
      this.snackBar.open(`Connected with ${interest.fromUser?.profile?.firstName ?? 'user'}!`, undefined, { duration: 3000 });
      this.activeTab.set('chats');
    } catch {
      this.snackBar.open('Could not accept interest', 'OK', { duration: 3000 });
    }
  }

  async declineInterest(interest: InterestRequest): Promise<void> {
    try {
      await this.interestService.declineInterest(interest.id);
    } catch {
      this.snackBar.open('Could not decline interest', 'OK', { duration: 3000 });
    }
  }

  // ─── Message actions ───

  isMine(m: { senderId: string }): boolean {
    return m.senderId === this.currentUserId();
  }

  /** "You" or the partner's first name, for quotes and the reply bar. */
  authorOf(senderId: string): string {
    if (senderId === this.currentUserId()) return 'You';
    return this.activeConv()?.partnerProfile?.firstName ?? 'Them';
  }

  quoteSummary(q: ChatReplyPreview): string {
    return messageSummary(q).text;
  }

  startReply(m: ChatMessage): void {
    if (!canReply(m)) return;
    this.replyTo.set(m);
    this.selectedIds.set(new Set());
    setTimeout(() => this.messageInputRef?.nativeElement.focus());
  }

  async copy(msgs: ChatMessage[]): Promise<void> {
    const texts = msgs.filter(canCopy).map(m => m.content);
    if (!texts.length) return;
    try {
      await navigator.clipboard.writeText(texts.join('\n'));
      this.selectedIds.set(new Set());
      this.snackBar.open(texts.length === 1 ? 'Message copied' : `${texts.length} messages copied`, undefined, { duration: 2000 });
    } catch {
      this.snackBar.open("Couldn't copy — your browser blocked clipboard access.", 'OK', { duration: 4000 });
    }
  }

  startSelect(m: ChatMessage): void {
    if (isLocalMessage(m)) return;
    this.selectedIds.set(new Set([m.id]));
  }

  toggleSelected(m: ChatMessage): void {
    if (isLocalMessage(m)) return;
    this.selectedIds.update(set => {
      const next = new Set(set);
      if (!next.delete(m.id)) next.add(m.id);
      return next;
    });
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  /** While selecting, a click anywhere on a message row ticks or unticks it. */
  onRowClick(m: ChatMessage, event: Event): void {
    if (!this.selecting()) return;
    event.preventDefault();
    event.stopPropagation();
    this.toggleSelected(m);
  }

  deleteFromSelection(): void {
    void this.delete(this.selectedMessages());
  }

  async delete(msgs: ChatMessage[]): Promise<void> {
    const conv = this.activeConv();
    const list = msgs.filter(m => !isLocalMessage(m));
    if (!conv || !list.length) return;
    const me = this.currentUserId();
    const data: DeleteMessagesDialogData = {
      count: list.length,
      canDeleteForEveryone: list.every(m => canDeleteForEveryone(m, me)),
    };
    const scope = await new Promise<DeleteMessagesDialogResult>(resolve =>
      this.dialog.open<DeleteMessagesDialogComponent, DeleteMessagesDialogData, DeleteScope>(
        DeleteMessagesDialogComponent, { data, autoFocus: 'dialog', maxWidth: '440px' },
      ).afterClosed().subscribe(resolve));
    if (!scope) return;
    const ids = list.map(m => m.id);
    this.selectedIds.set(new Set());
    if (this.replyTo() && ids.includes(this.replyTo()!.id)) this.replyTo.set(null);
    const ok = await this.chatService.deleteMessages(conv.id, ids, scope);
    if (ok) {
      this.snackBar.open(
        ids.length === 1 ? 'Message deleted' : `${ids.length} messages deleted`,
        undefined, { duration: 2000 },
      );
    }
  }

  async forward(msgs: ChatMessage[]): Promise<void> {
    const list = msgs.filter(canForward);
    if (!list.length) return;
    if (list.length > MAX_FORWARD_MESSAGES) {
      this.snackBar.open(`You can forward up to ${MAX_FORWARD_MESSAGES} messages at a time.`, 'OK', { duration: 4000 });
      return;
    }
    const data: ForwardMessagesDialogData = {
      count: list.length,
      conversations: this.chatService.allConversations(),
    };
    const targets = await new Promise<string[] | undefined>(resolve =>
      this.dialog.open<ForwardMessagesDialogComponent, ForwardMessagesDialogData, string[]>(
        ForwardMessagesDialogComponent, { data, autoFocus: 'dialog', width: '480px', maxWidth: '95vw' },
      ).afterClosed().subscribe(resolve));
    if (!targets?.length) return;
    this.selectedIds.set(new Set());
    const sent = await this.chatService.forwardMessages(list.map(m => m.id), targets);
    if (sent !== null) {
      this.snackBar.open(
        targets.length === 1 ? 'Forwarded' : `Forwarded to ${targets.length} chats`,
        undefined, { duration: 2500 },
      );
    }
  }

  showInfo(m: ChatMessage): void {
    this.dialog.open<MessageInfoDialogComponent, MessageInfoDialogData>(MessageInfoDialogComponent, {
      data: {
        message: m,
        mine: this.isMine(m),
        partnerName: this.activeConv()?.partnerProfile?.firstName ?? 'them',
      },
      autoFocus: 'dialog',
    });
  }

  /** Saves an attachment. Fetched as a blob so cross-origin files keep their name. */
  async download(m: ChatMessage): Promise<void> {
    const att = m.attachments?.[0];
    const url = att?.url ?? m.attachmentUrl;
    if (!url) return;
    const name = att?.name || messageSummary(m).text || 'attachment';
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blobUrl = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
    } catch {
      // The storage host may not allow fetches from this site; open it instead.
      window.open(url, '_blank', 'noopener');
    }
  }

  /** Scrolls to a quoted message and highlights it for a moment. */
  jumpTo(id: string): void {
    const el = document.getElementById(`msg-${id}`);
    if (!el) {
      this.snackBar.open('That message is no longer in this chat.', undefined, { duration: 2500 });
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    this.highlightId.set(id);
    if (this.highlightTimer) clearTimeout(this.highlightTimer);
    this.highlightTimer = setTimeout(() => this.highlightId.set(null), 1600);
  }

  // ─── Voice messages ───

  async startRecording(): Promise<void> {
    if (this.recording() || this.recStarting() || !this.activeConv()) return;
    const recorder = new VoiceRecorder();
    this.recStarting.set(true);
    try {
      await recorder.start();
    } catch (e: unknown) {
      this.recStarting.set(false);
      const reason = e instanceof VoiceRecorderStartError ? e.reason : 'failed';
      this.snackBar.open(describeRecorderError(reason), 'OK', { duration: 8000 });
      return;
    }
    this.recStarting.set(false);
    this.recorder = recorder;
    this.recPeakDb = -100;
    this.recQuietSince = Date.now();
    this.recElapsedMs.set(0);
    this.recLevelDb.set(-100);
    this.recQuiet.set(false);
    this.recording.set(true);
    this.recTimer = setInterval(() => this.onRecordingTick(), 250);
  }

  private onRecordingTick(): void {
    const rec = this.recorder;
    if (!rec) return;
    const db = rec.level();
    this.recLevelDb.set(db);
    this.recPeakDb = Math.max(this.recPeakDb, db);
    if (db >= SILENCE_DB) this.recQuietSince = Date.now();
    this.recQuiet.set(Date.now() - this.recQuietSince >= 2000);
    this.recElapsedMs.set(rec.elapsedMs);
    // At the 5-minute limit, stop and let the member listen before sending.
    if (rec.elapsedMs >= MAX_VOICE_MESSAGE_MS) void this.stopRecording();
  }

  /** Stops the recorder and checks the result; null (with a note) when it is too short or silent. */
  private async finishRecording(): Promise<{ file: File; durationMs: number } | null> {
    const rec = this.recorder;
    if (!rec) return null;
    const peak = this.recPeakDb;
    this.stopRecordingUi();
    const result = await rec.stop();
    if (!result) return null;
    if (result.durationMs < MIN_VOICE_MESSAGE_MS) {
      this.snackBar.open('That was too short to send. Record for at least a second.', 'OK', { duration: 4000 });
      return null;
    }
    if (peak < SILENCE_DB) {
      this.snackBar.open(
        'No sound was picked up, so the voice message wasn’t sent. Check that the microphone isn’t muted or being used by another app, then try again.',
        'OK', { duration: 8000 },
      );
      return null;
    }
    return result;
  }

  /** ■ Stop: ends the recording so it can be played back before sending. */
  async stopRecording(): Promise<void> {
    const result = await this.finishRecording();
    if (!result) return;
    this.recReview.set({ ...result, url: URL.createObjectURL(result.file) });
  }

  /**
   * Send: while recording, stops and sends at once (no extra step, as in WhatsApp);
   * after Stop, sends the recording that was just played back.
   */
  async sendRecording(): Promise<void> {
    const conv = this.activeConv();
    let file: File | null = null;
    const review = this.recReview();
    if (review) {
      file = review.file;
      this.discardReview();
    } else {
      file = (await this.finishRecording())?.file ?? null;
    }
    if (!file || !conv) return;
    const partnerId = conv.partnerProfile?.userId ?? conv.participants.find(p => p !== this.currentUserId()) ?? '';
    const replyTo = this.replyTo();
    this.replyTo.set(null);
    this.showIcebreakers.set(false);
    await this.chatService.sendAttachment(conv.id, this.currentUserId(), partnerId, file, replyTo);
  }

  /** Discards a recording in progress or waiting to be sent (🗑, Esc, leaving the page or the chat). */
  cancelRecording(): void {
    this.discardReview();
    if (!this.recorder) return;
    this.recorder.cancel();
    this.stopRecordingUi();
  }

  private discardReview(): void {
    const review = this.recReview();
    if (!review) return;
    URL.revokeObjectURL(review.url);
    this.recReview.set(null);
  }

  private stopRecordingUi(): void {
    if (this.recTimer) clearInterval(this.recTimer);
    this.recTimer = null;
    this.recorder = null;
    this.recording.set(false);
    this.recQuiet.set(false);
  }

  /** Leaving the page mid-recording discards it, like leaving the app. */
  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.visibilityState === 'hidden' && this.recorder) {
      this.cancelRecording();
      this.snackBar.open('Recording discarded because you left the page.', 'OK', { duration: 4000 });
    }
  }

  /** Esc discards a recording, leaves selection, then cancels a reply (when no dialog or menu is open). */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.dialog.openDialogs.length) return;
    if (this.recorder || this.recReview()) this.cancelRecording();
    else if (this.selecting()) this.clearSelection();
    else if (this.replyTo()) this.replyTo.set(null);
  }

  toggleSearch(): void {
    this.showSearch.update(v => !v);
    if (!this.showSearch()) this.searchQuery.set('');
  }

  openMobileSidebar(): void {
    this.mobileSidebarOpen.set(true);
    this.activeConv.set(null);
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  deliveryIcon(status?: MessageDeliveryStatus): string {
    switch (status) {
      case 'sending': return 'schedule';
      case 'sent': return 'done';
      case 'delivered': return 'done_all';
      case 'read': return 'done_all';
      case 'failed': return 'error_outline';
      default: return 'done';
    }
  }

  deliveryClass(status?: MessageDeliveryStatus): string {
    if (status === 'read') return 'status-read';
    if (status === 'failed') return 'status-failed';
    return '';
  }

  isSameDay(a: Date | string, b: Date | string): boolean {
    const da = new Date(a);
    const db = new Date(b);
    return da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate();
  }

  isToday(d: Date | string): boolean {
    return this.isSameDay(d, new Date());
  }

  isYesterday(d: Date | string): boolean {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return this.isSameDay(d, yesterday);
  }

  dateLabel(d: Date | string): string {
    if (this.isToday(d)) return 'Today';
    if (this.isYesterday(d)) return 'Yesterday';
    return new DatePipe('en-IN').transform(d, 'MMMM d, y') ?? '';
  }

  shouldShowDateSeparator(index: number): boolean {
    const msgs = this.messages();
    if (index === 0) return true;
    return !this.isSameDay(msgs[index - 1].timestamp, msgs[index].timestamp);
  }

  get icebreakers(): string[] {
    return this.chatService.icebreakers;
  }

  private stopTypingIndicator(convId: string): void {
    this.chatService.sendTypingIndicator(convId, false);
    if (this.typingTimer) {
      clearTimeout(this.typingTimer);
      this.typingTimer = null;
    }
  }

  private scrollToBottom(): void {
    const el = this.messagesAreaRef?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }

  private autoResizeTextarea(el: HTMLTextAreaElement): void {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }
}
