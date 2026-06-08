"use client";

import {
  ArrowUpRight,
  CaretDown,
  CaretUp,
  Check,
  CircleNotch,
  Microphone,
  PaperPlaneTilt,
  Sparkle,
  Stop,
  TerminalWindow,
  Warning,
  X,
} from "@phosphor-icons/react";
import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

export type AssistantLocale = "en" | "ko" | "zh";

export type AssistantVoiceState =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "error";

export type AssistantArtifact = {
  id: string;
  kind: "invoice" | "report" | "product" | "link";
  title: string;
  description?: string;
  href?: string;
};

export type AssistantMessage = {
  id: string;
  role: "assistant" | "user" | "system";
  content: string;
  timestamp?: string;
  artifacts?: AssistantArtifact[];
};

export type AssistantToolEvent = {
  id: string;
  name: string;
  status: "queued" | "running" | "complete" | "error";
  summary?: string;
  timestamp?: string;
  durationMs?: number;
  input?: unknown;
  output?: unknown;
};

export type AssistantCopy = {
  title: string;
  eyebrow: string;
  welcome: string;
  open: string;
  close: string;
  connected: string;
  connecting: string;
  offline: string;
  connectionError: string;
  placeholder: string;
  send: string;
  suggestions: string;
  voiceStart: string;
  voiceStop: string;
  voiceConnecting: string;
  voiceListening: string;
  voiceSpeaking: string;
  voiceError: string;
  developerMode: string;
  developerDescription: string;
  toolActivity: string;
  noToolActivity: string;
  session: string;
  thinking: string;
  tryAgain: string;
  demoReply: string;
  artifactLabels: Record<AssistantArtifact["kind"], string>;
};

export type AssistantCopyOverrides = Partial<
  Omit<AssistantCopy, "artifactLabels">
> & {
  artifactLabels?: Partial<AssistantCopy["artifactLabels"]>;
};

export type ShoppingAssistantProps = {
  locale?: AssistantLocale;
  copy?: AssistantCopyOverrides;
  messages?: AssistantMessage[];
  initialMessages?: AssistantMessage[];
  suggestions?: string[];
  toolEvents?: AssistantToolEvent[];
  sessionId?: string;
  connectionState?: "offline" | "connecting" | "connected" | "error";
  voiceState?: AssistantVoiceState;
  isResponding?: boolean;
  disabled?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  developerMode?: boolean;
  defaultDeveloperMode?: boolean;
  className?: string;
  onOpenChange?: (open: boolean) => void;
  onDeveloperModeChange?: (enabled: boolean) => void;
  onSendMessage?: (message: string) => void | Promise<void>;
  onSuggestionSelect?: (suggestion: string) => void;
  onVoiceToggle?: (active: boolean) => void | Promise<void>;
};

const copyByLocale: Record<AssistantLocale, AssistantCopy> = {
  en: {
    title: "Atlier Concierge",
    eyebrow: "Private shopping assistant",
    welcome:
      "Tell me how you live, what you collect, or the room you are shaping. I can find pieces, compare materials, prepare a shortlist, or create an invoice.",
    open: "Ask Atlier",
    close: "Close assistant",
    connected: "Connected",
    connecting: "Connecting",
    offline: "Offline",
    connectionError: "Connection issue",
    placeholder: "Ask about a room, material, or piece...",
    send: "Send message",
    suggestions: "Begin with a detail",
    voiceStart: "Start a voice conversation",
    voiceStop: "End voice conversation",
    voiceConnecting: "Opening a private voice session",
    voiceListening: "I am listening",
    voiceSpeaking: "Concierge is speaking",
    voiceError: "Voice is unavailable",
    developerMode: "Developer mode",
    developerDescription: "Realtime events and tool calls",
    toolActivity: "Tool activity",
    noToolActivity: "No tool calls in this session yet.",
    session: "Session",
    thinking: "Considering your request",
    tryAgain: "The request could not be completed. Please try again.",
    demoReply:
      "I would begin with proportion and material. Share the room dimensions or a piece you already own, and I will build a considered shortlist around it.",
    artifactLabels: {
      invoice: "Invoice",
      report: "Comparison report",
      product: "Product",
      link: "Reference",
    },
  },
  ko: {
    title: "아틀리에 컨시어지",
    eyebrow: "프라이빗 쇼핑 도우미",
    welcome:
      "생활 방식과 취향, 꾸미고 있는 공간을 알려주세요. 제품 탐색과 소재 비교, 쇼트리스트 작성, 인보이스 생성까지 도와드릴게요.",
    open: "아틀리에에 묻기",
    close: "쇼핑 도우미 닫기",
    connected: "연결됨",
    connecting: "연결 중",
    offline: "오프라인",
    connectionError: "연결 오류",
    placeholder: "공간, 소재 또는 제품에 관해 물어보세요...",
    send: "메시지 보내기",
    suggestions: "이런 이야기로 시작해보세요",
    voiceStart: "음성 대화 시작",
    voiceStop: "음성 대화 종료",
    voiceConnecting: "비공개 음성 세션 연결 중",
    voiceListening: "듣고 있어요",
    voiceSpeaking: "컨시어지가 답변 중입니다",
    voiceError: "음성을 사용할 수 없습니다",
    developerMode: "개발자 모드",
    developerDescription: "Realtime 이벤트와 도구 호출",
    toolActivity: "도구 활동",
    noToolActivity: "아직 실행된 도구가 없습니다.",
    session: "세션",
    thinking: "요청을 살펴보고 있어요",
    tryAgain: "요청을 완료하지 못했습니다. 다시 시도해주세요.",
    demoReply:
      "비례와 소재부터 살펴보는 것이 좋겠습니다. 공간 치수나 이미 가지고 있는 가구를 알려주시면 조화로운 쇼트리스트를 구성할게요.",
    artifactLabels: {
      invoice: "인보이스",
      report: "비교 리포트",
      product: "상품",
      link: "참고 자료",
    },
  },
  zh: {
    title: "Atlier 私人顾问",
    eyebrow: "专属购物助理",
    welcome:
      "告诉我您的生活方式、收藏偏好或正在布置的空间。我可以帮您挑选家具、比较材质、制作清单或生成发票。",
    open: "咨询 Atlier",
    close: "关闭购物助理",
    connected: "已连接",
    connecting: "连接中",
    offline: "离线",
    connectionError: "连接异常",
    placeholder: "询问空间、材质或家具...",
    send: "发送消息",
    suggestions: "从一个细节开始",
    voiceStart: "开始语音对话",
    voiceStop: "结束语音对话",
    voiceConnecting: "正在建立私人语音会话",
    voiceListening: "我在听",
    voiceSpeaking: "顾问正在回答",
    voiceError: "语音暂不可用",
    developerMode: "开发者模式",
    developerDescription: "Realtime 事件与工具调用",
    toolActivity: "工具活动",
    noToolActivity: "本次会话尚无工具调用。",
    session: "会话",
    thinking: "正在分析您的需求",
    tryAgain: "无法完成请求，请重试。",
    demoReply:
      "建议先从比例和材质开始。告诉我空间尺寸或您已有的一件家具，我会据此整理一份协调的候选清单。",
    artifactLabels: {
      invoice: "发票",
      report: "比较报告",
      product: "商品",
      link: "参考资料",
    },
  },
};

const suggestionsByLocale: Record<AssistantLocale, string[]> = {
  en: [
    "Find a quiet reading chair",
    "Compare oak and walnut dining tables",
    "Build a living room under $8,000",
  ],
  ko: [
    "차분한 독서용 의자 찾아줘",
    "오크와 월넛 식탁을 비교해줘",
    "800만 원 이하 거실 구성을 제안해줘",
  ],
  zh: [
    "帮我找一把安静舒适的阅读椅",
    "比较橡木与胡桃木餐桌",
    "规划一套预算 8,000 美元以内的客厅家具",
  ],
};

const connectionTone = {
  connected: "bg-[#777342]",
  connecting: "bg-[#a56f38] animate-pulse",
  offline: "bg-[#8a867e]",
  error: "bg-[#a04d36]",
} as const;

const toolStatusIcon = {
  queued: CircleNotch,
  running: CircleNotch,
  complete: Check,
  error: Warning,
} as const;

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function stringifyValue(value: unknown) {
  if (value === undefined) return "";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function mergeCopy(locale: AssistantLocale, copy?: AssistantCopyOverrides) {
  const base = copyByLocale[locale];
  return {
    ...base,
    ...copy,
    artifactLabels: {
      ...base.artifactLabels,
      ...copy?.artifactLabels,
    },
  };
}

function VoiceBars({ active }: { active: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-4 items-center gap-[2px]">
      {[5, 12, 8, 15, 7].map((height, index) => (
        <span
          className={active ? "assistant-wave-bar" : "bg-current/45"}
          key={`${height}-${index}`}
          style={{
            animationDelay: `${index * 90}ms`,
            height,
            width: 1,
          }}
        />
      ))}
    </span>
  );
}

function ArtifactCard({
  artifact,
  label,
}: {
  artifact: AssistantArtifact;
  label: string;
}) {
  const content = (
    <>
      <span className="min-w-0">
        <span className="block text-[8px] font-semibold uppercase tracking-[0.22em] text-[#7a766e]">
          {label}
        </span>
        <span className="mt-1.5 block truncate font-serif text-[17px] leading-tight tracking-[-0.01em] text-[#22231f]">
          {artifact.title}
        </span>
        {artifact.description ? (
          <span className="mt-1 block text-[10px] leading-4 text-[#706d66]">
            {artifact.description}
          </span>
        ) : null}
      </span>
      <ArrowUpRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
    </>
  );

  const className =
    "mt-3 flex w-full items-start justify-between gap-4 border border-[#c5c0b5] bg-[#f7f4ed] px-4 py-3 text-left transition-colors hover:bg-[#e9e5da] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#777342]";

  return artifact.href ? (
    <a className={className} href={artifact.href} rel="noreferrer" target="_blank">
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

function MessageItem({
  message,
  copy,
}: {
  message: AssistantMessage;
  copy: AssistantCopy;
}) {
  if (message.role === "system") {
    return (
      <div className="my-4 flex items-center gap-3 text-[8px] uppercase tracking-[0.2em] text-[#858178]">
        <span className="h-px flex-1 bg-[#cec9bf]" />
        <span>{message.content}</span>
        <span className="h-px flex-1 bg-[#cec9bf]" />
      </div>
    );
  }

  if (message.role === "user") {
    return (
      <article className="ml-auto max-w-[88%]">
        {message.timestamp ? (
          <p className="mb-1.5 text-right text-[8px] uppercase tracking-[0.16em] text-[#87837b]">
            {message.timestamp}
          </p>
        ) : null}
        <div className="border-r-2 border-[#777342] bg-[#252620] px-4 py-3.5 text-[13px] leading-5 text-[#f4f0e8]">
          {message.content}
        </div>
      </article>
    );
  }

  return (
    <article className="grid grid-cols-[22px_minmax(0,1fr)] gap-3">
      <span className="mt-0.5 grid h-[22px] w-[22px] place-items-center border border-[#9a968b] font-serif text-[11px] italic text-[#676837]">
        A
      </span>
      <div className="min-w-0">
        {message.timestamp ? (
          <p className="mb-1.5 text-[8px] uppercase tracking-[0.16em] text-[#87837b]">
            {message.timestamp}
          </p>
        ) : null}
        <p className="whitespace-pre-wrap font-serif text-[16px] leading-[1.55] tracking-[-0.01em] text-[#2b2c27]">
          {message.content}
        </p>
        {message.artifacts?.map((artifact) => (
          <ArtifactCard
            artifact={artifact}
            key={artifact.id}
            label={copy.artifactLabels[artifact.kind]}
          />
        ))}
      </div>
    </article>
  );
}

function ToolEventItem({ event }: { event: AssistantToolEvent }) {
  const [expanded, setExpanded] = useState(false);
  const StatusIcon = toolStatusIcon[event.status];
  const detail = stringifyValue({
    ...(event.input === undefined ? {} : { input: event.input }),
    ...(event.output === undefined ? {} : { output: event.output }),
  });
  const hasDetail = detail !== "{}";

  return (
    <article className="border-t border-white/10 py-3 first:border-t-0">
      <button
        aria-expanded={expanded}
        className="group flex w-full items-start gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c0bd85]"
        disabled={!hasDetail}
        onClick={() => setExpanded((value) => !value)}
        type="button"
      >
        <StatusIcon
          aria-hidden="true"
          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
            event.status === "error"
              ? "text-[#e49880]"
              : event.status === "complete"
                ? "text-[#babc7d]"
                : "animate-spin text-[#d8d4ca]"
          }`}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <code className="break-all text-[10px] text-[#f0ece2]">{event.name}</code>
            <span className="text-[8px] uppercase tracking-[0.15em] text-[#88877f]">
              {event.durationMs !== undefined ? `${event.durationMs} ms` : event.timestamp}
            </span>
          </span>
          {event.summary ? (
            <span className="mt-1 block text-[10px] leading-4 text-[#aaa79e]">
              {event.summary}
            </span>
          ) : null}
        </span>
        {hasDetail ? (
          expanded ? (
            <CaretUp aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 text-[#85847c]" />
          ) : (
            <CaretDown aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 text-[#85847c]" />
          )
        ) : null}
      </button>
      {expanded && hasDetail ? (
        <pre className="mt-3 max-h-48 overflow-auto border-l border-[#777342] bg-black/15 py-2 pl-3 pr-2 text-[9px] leading-4 text-[#c9c5ba]">
          {detail}
        </pre>
      ) : null}
    </article>
  );
}

export function ShoppingAssistant({
  locale = "en",
  copy: copyOverrides,
  messages,
  initialMessages,
  suggestions,
  toolEvents,
  sessionId = "local-preview",
  connectionState = "connected",
  voiceState,
  isResponding = false,
  disabled = false,
  open,
  defaultOpen = false,
  developerMode,
  defaultDeveloperMode = false,
  className = "",
  onOpenChange,
  onDeveloperModeChange,
  onSendMessage,
  onSuggestionSelect,
  onVoiceToggle,
}: ShoppingAssistantProps) {
  const copy = useMemo(
    () => mergeCopy(locale, copyOverrides),
    [copyOverrides, locale],
  );
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [internalDeveloperMode, setInternalDeveloperMode] = useState(
    defaultDeveloperMode,
  );
  const [internalVoiceState, setInternalVoiceState] =
    useState<AssistantVoiceState>("idle");
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sendError, setSendError] = useState("");
  const [internalMessages, setInternalMessages] = useState<AssistantMessage[]>(
    () =>
      initialMessages ?? [
        {
          id: "assistant-welcome",
          role: "assistant",
          content: copy.welcome,
        },
      ],
  );
  const [internalToolEvents, setInternalToolEvents] = useState<AssistantToolEvent[]>([
    {
      id: "preview-session",
      name: "realtime.session.ready",
      status: "complete",
      summary: "Client tools registered",
      durationMs: 284,
      output: { tools: "available", history: "synchronized" },
    },
  ]);
  const isOpen = open ?? internalOpen;
  const panelTitleId = useId();
  const conversationId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const previousOpenRef = useRef(isOpen);

  const isDeveloperMode = developerMode ?? internalDeveloperMode;
  const currentVoiceState = voiceState ?? internalVoiceState;
  const localizedInternalMessages =
    initialMessages === undefined
      ? internalMessages.map((message) =>
          message.id === "assistant-welcome"
            ? { ...message, content: copy.welcome }
            : message,
        )
      : internalMessages;
  const displayedMessages = messages ?? localizedInternalMessages;
  const displayedToolEvents = toolEvents ?? internalToolEvents;
  const displayedSuggestions = suggestions ?? suggestionsByLocale[locale];
  const waiting = isResponding || submitting;

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (open === undefined) setInternalOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [onOpenChange, open],
  );

  const setDeveloperMode = useCallback(
    (enabled: boolean) => {
      if (developerMode === undefined) setInternalDeveloperMode(enabled);
      onDeveloperModeChange?.(enabled);
    },
    [developerMode, onDeveloperModeChange],
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    window.requestAnimationFrame(() => composerRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, setOpen]);

  useEffect(() => {
    if (previousOpenRef.current && !isOpen) {
      window.requestAnimationFrame(() => launcherRef.current?.focus());
    }
    previousOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [displayedMessages.length, waiting]);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  async function submitMessage(rawMessage: string) {
    const message = rawMessage.trim();
    if (!message || disabled || waiting) return;

    setDraft("");
    setSendError("");
    setSubmitting(true);

    if (messages === undefined) {
      setInternalMessages((current) => [
        ...current,
        { id: makeId("user"), role: "user", content: message },
      ]);
    }

    try {
      if (onSendMessage) {
        await onSendMessage(message);
      } else {
        const eventId = makeId("tool");
        setInternalToolEvents((current) => [
          ...current,
          {
            id: eventId,
            name: "catalog.search",
            status: "running",
            summary: message,
            input: { query: message, locale },
          },
        ]);
        await new Promise<void>((resolve) => {
          timeoutRef.current = window.setTimeout(resolve, 720);
        });
        setInternalToolEvents((current) =>
          current.map((event) =>
            event.id === eventId
              ? {
                  ...event,
                  status: "complete" as const,
                  durationMs: 718,
                  output: { mode: "preview", results: 3 },
                }
              : event,
          ),
        );
        setInternalMessages((current) => [
          ...current,
          { id: makeId("assistant"), role: "assistant", content: copy.demoReply },
        ]);
      }
    } catch {
      setSendError(copy.tryAgain);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage(draft);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage(draft);
    }
  }

  async function handleVoiceToggle() {
    const nextActive = currentVoiceState === "idle" || currentVoiceState === "error";
    if (voiceState === undefined) {
      setInternalVoiceState(nextActive ? "connecting" : "idle");
    }

    try {
      await onVoiceToggle?.(nextActive);
      if (voiceState === undefined) {
        setInternalVoiceState(nextActive ? "listening" : "idle");
      }
    } catch {
      if (voiceState === undefined) setInternalVoiceState("error");
    }
  }

  const connectionLabel = {
    connected: copy.connected,
    connecting: copy.connecting,
    offline: copy.offline,
    error: copy.connectionError,
  }[connectionState];

  const voiceLabel = {
    idle: copy.voiceStart,
    connecting: copy.voiceConnecting,
    listening: copy.voiceListening,
    speaking: copy.voiceSpeaking,
    error: copy.voiceError,
  }[currentVoiceState];

  const voiceActive = currentVoiceState !== "idle" && currentVoiceState !== "error";

  return (
    <div className={className}>
      {!isOpen ? (
        <button
          aria-controls={conversationId}
          aria-expanded="false"
          className="assistant-launcher fixed bottom-5 right-4 z-[60] flex h-14 items-center bg-[#22231f] text-[#f4f0e8] shadow-[0_14px_35px_rgba(31,31,27,0.2)] transition-colors hover:bg-[#777342] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#777342] sm:bottom-7 sm:right-7"
          onClick={() => setOpen(true)}
          ref={launcherRef}
          type="button"
        >
          <span className="grid h-14 w-14 place-items-center border-r border-white/15">
            <Sparkle aria-hidden="true" className="h-[18px] w-[18px]" weight="thin" />
          </span>
          <span className="hidden px-5 text-[9px] font-semibold uppercase tracking-[0.22em] sm:block">
            {copy.open}
          </span>
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 bg-[#c3c686]" />
        </button>
      ) : null}

      {isOpen ? (
        <>
          <button
            aria-label={copy.close}
            className="assistant-backdrop fixed inset-0 z-[69] cursor-default bg-[#171813]/25 backdrop-blur-[1px] focus-visible:outline-none"
            onClick={() => setOpen(false)}
            type="button"
          />
          <aside
            aria-labelledby={panelTitleId}
            aria-modal="true"
            className="assistant-panel fixed inset-y-0 right-0 z-[70] grid w-full max-w-[30rem] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden border-l border-[#aaa69b] bg-[#f1eee6] text-[#22231f] shadow-[-22px_0_60px_rgba(34,35,31,0.16)]"
            id={conversationId}
            ref={panelRef}
            role="dialog"
          >
            <header className="border-b border-[#bdb8ad] px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-7 sm:pb-6 sm:pt-7">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[8px] font-semibold uppercase tracking-[0.24em] text-[#747068]">
                    <span className={`h-1.5 w-1.5 ${connectionTone[connectionState]}`} />
                    {connectionLabel}
                  </p>
                  <h2
                    className="mt-3 text-balance font-serif text-[clamp(1.9rem,8vw,2.7rem)] font-normal leading-[0.92] tracking-[-0.035em]"
                    id={panelTitleId}
                  >
                    {copy.title}
                  </h2>
                  <p className="mt-2 text-[8px] uppercase tracking-[0.22em] text-[#858178]">
                    {copy.eyebrow}
                  </p>
                </div>
                <button
                  aria-label={copy.close}
                  className="grid h-10 w-10 shrink-0 place-items-center border border-[#aaa69b] transition-colors hover:bg-[#dedad0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#777342]"
                  onClick={() => setOpen(false)}
                  type="button"
                >
                  <X aria-hidden="true" className="h-4 w-4" weight="thin" />
                </button>
              </div>
            </header>

            <div
              aria-live="polite"
              className="min-h-0 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7 sm:py-7"
              ref={scrollRef}
            >
              <div className="space-y-7">
                {displayedMessages.map((message) => (
                  <MessageItem copy={copy} key={message.id} message={message} />
                ))}

                {waiting ? (
                  <div className="grid grid-cols-[22px_minmax(0,1fr)] gap-3">
                    <span className="grid h-[22px] w-[22px] place-items-center border border-[#9a968b] font-serif text-[11px] italic text-[#676837]">
                      A
                    </span>
                    <div>
                      <p className="text-[8px] uppercase tracking-[0.18em] text-[#817d75]">
                        {copy.thinking}
                      </p>
                      <div aria-hidden="true" className="mt-3 flex gap-1.5">
                        {[0, 1, 2].map((index) => (
                          <span
                            className="assistant-thinking-dot h-1.5 w-1.5 bg-[#777342]"
                            key={index}
                            style={{ animationDelay: `${index * 130}ms` }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                {displayedMessages.length <= 1 && !waiting ? (
                  <section className="border-t border-[#cbc6bb] pt-5">
                    <h3 className="text-[8px] font-semibold uppercase tracking-[0.22em] text-[#7d7971]">
                      {copy.suggestions}
                    </h3>
                    <div className="mt-3 divide-y divide-[#d0cbc0] border-b border-t border-[#d0cbc0]">
                      {displayedSuggestions.map((suggestion, index) => (
                        <button
                          className="group flex w-full items-center justify-between gap-4 py-3 text-left text-[12px] leading-5 transition-colors hover:text-[#676837] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#777342]"
                          key={suggestion}
                          onClick={() => {
                            onSuggestionSelect?.(suggestion);
                            void submitMessage(suggestion);
                          }}
                          type="button"
                        >
                          <span>
                            <span className="mr-3 text-[8px] tabular-nums text-[#969188]">
                              0{index + 1}
                            </span>
                            {suggestion}
                          </span>
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          />
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </div>

            {isDeveloperMode ? (
              <section className="max-h-[min(16rem,34vh)] overflow-y-auto bg-[#20211d] px-5 py-4 text-[#ece8de] sm:px-7">
                <div className="flex items-end justify-between gap-4 border-b border-white/15 pb-3">
                  <div>
                    <p className="flex items-center gap-2 text-[8px] font-semibold uppercase tracking-[0.2em] text-[#c0bd85]">
                      <TerminalWindow aria-hidden="true" className="h-3.5 w-3.5" />
                      {copy.toolActivity}
                    </p>
                    <p className="mt-1.5 font-mono text-[9px] text-[#8f8d85]">
                      {copy.session}: {sessionId}
                    </p>
                  </div>
                  <span className="text-[8px] tabular-nums text-[#8f8d85]">
                    {String(displayedToolEvents.length).padStart(2, "0")}
                  </span>
                </div>
                {displayedToolEvents.length ? (
                  <div>
                    {displayedToolEvents.map((event) => (
                      <ToolEventItem event={event} key={event.id} />
                    ))}
                  </div>
                ) : (
                  <p className="py-5 text-[10px] leading-5 text-[#98968e]">
                    {copy.noToolActivity}
                  </p>
                )}
              </section>
            ) : null}

            <footer className="border-t border-[#bdb8ad] bg-[#ebe7de] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-7 sm:pb-5">
              <button
                aria-label={voiceActive ? copy.voiceStop : copy.voiceStart}
                className={`mb-3 flex w-full items-center justify-between gap-4 border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#777342] ${
                  voiceActive
                    ? "border-[#777342] bg-[#dedfc9] text-[#4f5129]"
                    : currentVoiceState === "error"
                      ? "border-[#a04d36]/45 bg-[#ead4cc] text-[#813a28]"
                      : "border-[#bcb7ac] bg-[#f4f0e8] hover:bg-[#e2ded4]"
                }`}
                disabled={disabled || currentVoiceState === "connecting"}
                onClick={() => void handleVoiceToggle()}
                type="button"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center border border-current/30">
                    {voiceActive ? (
                      <Stop aria-hidden="true" className="h-3.5 w-3.5" weight="fill" />
                    ) : (
                      <Microphone aria-hidden="true" className="h-4 w-4" weight="thin" />
                    )}
                  </span>
                  <span className="truncate text-[9px] font-semibold uppercase tracking-[0.17em]">
                    {voiceLabel}
                  </span>
                </span>
                <VoiceBars active={voiceActive} />
              </button>

              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-[minmax(0,1fr)_44px] border border-[#aaa69b] bg-[#f7f4ed] focus-within:border-[#777342] focus-within:ring-1 focus-within:ring-[#777342]">
                  <textarea
                    aria-label={copy.placeholder}
                    className="max-h-28 min-h-12 resize-none bg-transparent px-3.5 py-3 text-[13px] leading-5 outline-none placeholder:text-[#8f8a81]"
                    disabled={disabled}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={copy.placeholder}
                    ref={composerRef}
                    rows={1}
                    value={draft}
                  />
                  <button
                    aria-label={copy.send}
                    className="grid place-items-center border-l border-[#bdb8ad] bg-[#262721] text-[#f4f0e8] transition-colors hover:bg-[#777342] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#c0bd85] disabled:cursor-not-allowed disabled:bg-[#aaa69b]"
                    disabled={disabled || waiting || !draft.trim()}
                    type="submit"
                  >
                    {waiting ? (
                      <CircleNotch aria-hidden="true" className="h-4 w-4 animate-spin" />
                    ) : (
                      <PaperPlaneTilt aria-hidden="true" className="h-4 w-4" weight="thin" />
                    )}
                  </button>
                </div>
                {sendError ? (
                  <p className="mt-2 text-[10px] leading-4 text-[#963e2c]" role="alert">
                    {sendError}
                  </p>
                ) : null}
              </form>

              <div className="mt-3 flex items-center justify-between gap-4">
                <span className="text-[8px] uppercase tracking-[0.16em] text-[#858178]">
                  Realtime + tools
                </span>
                <label className="flex cursor-pointer items-center gap-2.5">
                  <span className="text-right">
                    <span className="block text-[8px] font-semibold uppercase tracking-[0.15em]">
                      {copy.developerMode}
                    </span>
                    <span className="hidden text-[8px] text-[#858178] sm:block">
                      {copy.developerDescription}
                    </span>
                  </span>
                  <input
                    checked={isDeveloperMode}
                    className="peer sr-only"
                    onChange={(event) => setDeveloperMode(event.target.checked)}
                    type="checkbox"
                  />
                  <span className="relative h-[18px] w-8 border border-[#8f8b82] bg-[#d4d0c7] transition-colors peer-checked:border-[#777342] peer-checked:bg-[#777342] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#777342]">
                    <span
                      className={`absolute left-0.5 top-0.5 h-3 w-3 bg-[#f6f2e9] transition-transform ${
                        isDeveloperMode ? "translate-x-3.5" : ""
                      }`}
                    />
                  </span>
                </label>
              </div>
            </footer>
          </aside>
        </>
      ) : null}

      <style jsx global>{`
        @keyframes assistant-panel-in {
          from {
            opacity: 0;
            transform: translateX(28px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes assistant-backdrop-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes assistant-wave {
          0%,
          100% {
            opacity: 0.45;
            transform: scaleY(0.45);
          }
          50% {
            opacity: 1;
            transform: scaleY(1);
          }
        }

        @keyframes assistant-thinking {
          0%,
          70%,
          100% {
            opacity: 0.28;
            transform: translateY(0);
          }
          35% {
            opacity: 1;
            transform: translateY(-3px);
          }
        }

        .assistant-panel {
          animation: assistant-panel-in 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .assistant-backdrop {
          animation: assistant-backdrop-in 220ms ease-out both;
        }

        .assistant-wave-bar {
          animation: assistant-wave 820ms ease-in-out infinite;
          background: currentColor;
          transform-origin: center;
        }

        .assistant-thinking-dot {
          animation: assistant-thinking 1.1s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .assistant-panel,
          .assistant-backdrop,
          .assistant-wave-bar,
          .assistant-thinking-dot {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}

export default ShoppingAssistant;
