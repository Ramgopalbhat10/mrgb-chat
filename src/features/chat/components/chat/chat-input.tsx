import { HugeiconsIcon } from '@hugeicons/react'
import {
  Attachment01Icon,
  SentIcon,
} from '@hugeicons/core-free-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ModelSelector } from './model-selector'
import { ContextUsage } from './context-usage'
import { SearchProviderPicker } from './search-provider-picker'
import type { UIMessage } from 'ai'
import type { ModelMetadata } from '@/features/chat/data/queries'
import type { Attachment } from '@/features/chat/types/attachments'
import { availableModelsQueryOptions } from '@/features/chat/data/queries'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface ChatInputProps {
  input: string
  onInputChange: (value: string) => void
  onSubmit: (e: React.FormEvent, modelId?: string) => void
  isLoading?: boolean
  messages?: Array<UIMessage>
  defaultModelId?: string
  selectedModelId?: string
  onModelChange?: (modelId: string) => void
  webSearchEnabled?: boolean
  onSearchToggle?: (next: boolean) => void
  attachments?: Array<Attachment>
  onAttachmentsChange?: (attachments: Array<Attachment>) => void
}

// Default model - Gemini 3 Flash
const DEFAULT_MODEL = 'google/gemini-3-flash'
const ALLOWED_ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]

export function ChatInput({
  input,
  onInputChange,
  onSubmit,
  isLoading,
  messages = [],
  defaultModelId,
  selectedModelId,
  onModelChange,
  webSearchEnabled = false,
  onSearchToggle,
  attachments = [],
  onAttachmentsChange,
}: ChatInputProps) {
  // Track if user has manually selected a model in this session
  const userSelectedRef = useRef(false)
  const [localModelId, setLocalModelId] = useState<string>(
    defaultModelId || DEFAULT_MODEL,
  )
  const formRef = useRef<HTMLFormElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const attachmentsRef = useRef<Array<Attachment>>(attachments)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)
  const effectiveModelId = selectedModelId ?? localModelId

  // Fetch available models to get context window for the selected model
  const { data: models = [] } = useQuery(availableModelsQueryOptions())

  // Get the metadata for the currently selected model in the dropdown
  const selectedModelMetadata = useMemo(() => {
    return models.find((m: ModelMetadata) => m.id === effectiveModelId)
  }, [models, effectiveModelId])
  const attachmentsSupported = selectedModelMetadata
    ? selectedModelMetadata.tags?.some(
        (tag) => tag === 'vision' || tag === 'file-input',
      ) === true
    : true
  const attachmentButtonTooltip = attachmentsSupported
    ? 'Attach image or PDF'
    : 'Selected model does not support attachments'

  useEffect(() => {
    attachmentsRef.current = attachments
  }, [attachments])

  // Handle model selection - mark as user-selected to prevent auto-reset
  const handleModelSelect = useCallback((modelId: string) => {
    userSelectedRef.current = true
    if (selectedModelId === undefined) {
      setLocalModelId(modelId)
    }
    onModelChange?.(modelId)
  }, [onModelChange, selectedModelId])

  // Only sync with defaultModelId on initial load or when conversation changes
  // Don't override user's manual selection
  const prevDefaultModelId = useRef(defaultModelId)
  useEffect(() => {
    if (selectedModelId !== undefined) return
    // Only sync if conversation changed (different defaultModelId) and user hasn't manually selected
    if (defaultModelId && defaultModelId !== prevDefaultModelId.current) {
      prevDefaultModelId.current = defaultModelId
      if (!userSelectedRef.current) {
        setLocalModelId(defaultModelId)
      }
    }
  }, [defaultModelId, selectedModelId])

  // Calculate token count from actual usage metadata when available
  // Falls back to estimation for messages without metadata
  const tokenCount = useMemo(() => {
    let actualTokens = 0
    let hasActualUsage = false

    // Sum up actual token usage from message metadata
    for (const m of messages) {
      const msg = m as any
      if (msg.metadata?.usage) {
        // Use totalTokens which includes input + output for that turn
        actualTokens += msg.metadata.usage.totalTokens || 0
        hasActualUsage = true
      }
    }

    // If we have actual usage data, use it plus estimation for current input
    if (hasActualUsage) {
      const inputEstimate = Math.ceil(input.length / 4)
      return actualTokens + inputEstimate
    }

    // Fallback: estimate all text at ~4 characters per token
    let totalChars = input.length
    for (const m of messages) {
      const msg = m as any
      if (typeof msg.content === 'string') {
        totalChars += msg.content.length
        continue
      }
      if (m.parts) {
        for (const part of m.parts) {
          if (part.type === 'text') {
            totalChars += (part as any).text?.length ?? 0
          }
        }
      }
    }
    return Math.ceil(totalChars / 4)
  }, [messages, input])

  // Use context window from the currently selected model (updates when dropdown changes)
  const contextWindow = selectedModelMetadata?.context_window || 128000

  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [])

  useEffect(() => {
    resizeTextarea()
  }, [input, resizeTextarea])

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(e, effectiveModelId)
  }

  const handleFilesSelected = useCallback(
    async (files: Array<File>) => {
      if (!attachmentsSupported) return
      const allowed = files.filter((file) =>
        ALLOWED_ATTACHMENT_TYPES.includes(file.type),
      )
      if (!allowed.length) return

      setUploadingCount((count) => count + allowed.length)
      for (const file of allowed) {
        const formData = new FormData()
        formData.append('file', file)
        try {
          const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
          })
          if (!response.ok) {
            throw new Error(`Upload failed: ${response.status}`)
          }
          const attachment = (await response.json()) as Attachment
          const next = [...attachmentsRef.current, attachment]
          attachmentsRef.current = next
          onAttachmentsChange?.(next)
        } catch (error) {
          console.error('Upload error:', error)
        } finally {
          setUploadingCount((count) => count - 1)
        }
      }
    },
    [attachmentsSupported, onAttachmentsChange],
  )

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = Array.from(e.clipboardData.items)
      const imageItems = items.filter((item) => item.type.startsWith('image/'))
      if (!imageItems.length) return
      e.preventDefault()
      const files = imageItems
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null)
      handleFilesSelected(files)
    },
    [handleFilesSelected],
  )

  const handleDragOver = (e: React.DragEvent) => {
    if (!attachmentsSupported) return
    e.preventDefault()
    setIsDraggingOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    const relatedTarget = e.relatedTarget
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget as Node)) {
      setIsDraggingOver(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    if (!attachmentsSupported) return
    e.preventDefault()
    setIsDraggingOver(false)
    const files = Array.from(e.dataTransfer.files)
    handleFilesSelected(files)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return
    if ((e.nativeEvent).isComposing) return
    e.preventDefault()
    if (isLoading || !input.trim()) return
    formRef.current?.requestSubmit()
  }

  return (
    <div
      className="relative p-4 max-w-3xl mx-auto w-full"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDraggingOver && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-primary/10 pointer-events-none">
          <p className="text-sm text-primary font-medium">Drop files here</p>
        </div>
      )}
      <div className="bg-card border border-border rounded-xl p-2 focus-within:border-primary/50 transition-colors shadow-sm">
        <form
          ref={formRef}
          onSubmit={handleFormSubmit}
          className="flex flex-col gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_ATTACHMENT_TYPES.join(',')}
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              handleFilesSelected(files)
              e.target.value = ''
            }}
          />
          {(attachments.length > 0 || uploadingCount > 0) && (
            <div className="flex flex-wrap gap-2 px-2 pt-2">
              {attachments.map((attachment) => (
                <div key={attachment.key} className="relative group">
                  {attachment.mimeType.startsWith('image/') ? (
                    <img
                      src={`/api/attachments?key=${encodeURIComponent(attachment.key)}`}
                      alt={attachment.name}
                      className="h-16 w-16 object-cover rounded-lg border border-border"
                    />
                  ) : (
                    <div className="h-16 w-16 flex items-center justify-center rounded-lg border border-border bg-muted text-xs text-center p-1">
                      {attachment.name}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const next = attachments.filter(
                        (item) => item.key !== attachment.key,
                      )
                      attachmentsRef.current = next
                      onAttachmentsChange?.(next)
                    }}
                    className="absolute -top-1 -right-1 hidden group-hover:flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs"
                    aria-label={`Remove ${attachment.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
              {uploadingCount > 0 && (
                <div className="h-16 w-16 flex items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                  Uploading...
                </div>
              )}
            </div>
          )}
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="Ask anything..."
            disabled={isLoading}
            rows={1}
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none p-2 min-h-10 max-h-48 resize-none overflow-y-auto overflow-x-hidden whitespace-pre-wrap wrap-break-words"
          />
          <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2 px-1">
            {/* Left side controls - stack on mobile */}
            <div className="flex items-center gap-1 flex-wrap min-w-0">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={!attachmentsSupported || isLoading}
                      aria-label={attachmentButtonTooltip}
                    >
                      <HugeiconsIcon
                        icon={Attachment01Icon}
                        size={18}
                        strokeWidth={2}
                      />
                    </Button>
                  }
                />
                <TooltipContent side="top" sideOffset={4}>
                  {attachmentButtonTooltip}
                </TooltipContent>
              </Tooltip>
              <ModelSelector
                selectedModelId={effectiveModelId}
                onSelect={handleModelSelect}
              />
              <SearchProviderPicker
                enabled={webSearchEnabled}
                onToggle={(next) => onSearchToggle?.(next)}
              />
            </div>
            {/* Right side - context usage and send */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:block">
                <ContextUsage used={tokenCount} total={contextWindow} />
              </div>
              <Button
                type="submit"
                disabled={isLoading || !input.trim() || uploadingCount > 0}
                size="icon"
                variant="default"
                className="h-8 w-8 shrink-0 text-foreground bg-primary disabled:opacity-30 rounded-lg"
              >
                <HugeiconsIcon icon={SentIcon} size={18} strokeWidth={2} />
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
