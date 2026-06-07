import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { SidebarLeftIcon } from '@hugeicons/core-free-icons'
import { useQuery } from '@tanstack/react-query'
import type { Attachment } from '@/features/chat/types/attachments'
import { useAppStore } from '@/stores/app-store'
import { useCreateConversation } from '@/features/chat/data/mutations'
import { llmSettingsQueryOptions } from '@/features/llm-settings/data/queries'
import { ChatEmptyState, ChatInput } from '@/features/chat/components'
import { useSidebar } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/new')({
  component: NewChatPage,
  head: () => ({
    meta: [{ title: 'MRGB Chat' }],
  }),
})

/**
 * /new route - Shows empty chat UI with input
 * On first message: creates conversation, stores pending message, navigates to /chat/$id
 * The /chat/$id route handles sending to AI, persisting, and rendering response
 */
function NewChatPage() {
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [webSearchEnabled, setWebSearchEnabled] = useState(false)
  const [attachments, setAttachments] = useState<Array<Attachment>>([])
  const hasSubmitted = useRef(false)

  const setActiveConversationId = useAppStore(
    (state) => state.setActiveConversationId,
  )
  const setPendingNewChat = useAppStore((state) => state.setPendingNewChat)
  const newChatModelId = useAppStore((state) => state.newChatModelId)
  const setNewChatModelId = useAppStore((state) => state.setNewChatModelId)
  const setConversationModelOverride = useAppStore(
    (state) => state.setConversationModelOverride,
  )
  const createConversation = useCreateConversation()
  const { data: llmSettings } = useQuery(llmSettingsQueryOptions())
  const lastSettingsModelIdRef = useRef<string | undefined>(undefined)

  // Sidebar toggle for mobile or when sidebar is collapsed
  const {
    state: sidebarState,
    toggleSidebar,
    isMobile,
    openMobile,
  } = useSidebar()
  const showToggle = isMobile ? !openMobile : sidebarState === 'collapsed'

  useEffect(() => {
    setActiveConversationId(null)
  }, [setActiveConversationId])

  useEffect(() => {
    const settingsModelId = llmSettings?.modelId
    if (!settingsModelId) return
    if (
      lastSettingsModelIdRef.current &&
      lastSettingsModelIdRef.current !== settingsModelId
    ) {
      setNewChatModelId(null)
    }
    lastSettingsModelIdRef.current = settingsModelId
  }, [llmSettings?.modelId, setNewChatModelId])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!input.trim() || isSubmitting || hasSubmitted.current) return

      hasSubmitted.current = true
      setIsSubmitting(true)

      const userText = input.trim()
      const attachmentsToSend = attachments
      const conversationId = crypto.randomUUID()

      try {
        if (newChatModelId) {
          setConversationModelOverride(conversationId, newChatModelId)
        }
        await createConversation.mutateAsync({
          id: conversationId,
          title: 'New conversation',
          starred: false,
          archived: false,
          isPublic: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          lastMessageAt: new Date(),
        })

        // Store pending message in global state for /chat/$id to pick up
        setPendingNewChat({
          conversationId,
          initialMessage: userText,
          searchEnabled: webSearchEnabled,
          attachments: attachmentsToSend,
        })

        // Set as active and navigate - /chat/$id will handle the rest
        setActiveConversationId(conversationId)
        navigate({
          to: '/chat/$id',
          params: { id: conversationId },
          replace: true,
        })
      } catch (error) {
        console.error('Failed to create conversation:', error)
        hasSubmitted.current = false
        setIsSubmitting(false)
      }
    },
    [
      input,
      isSubmitting,
      createConversation,
      newChatModelId,
      setConversationModelOverride,
      setActiveConversationId,
      setPendingNewChat,
      navigate,
      webSearchEnabled,
      attachments,
    ],
  )

  const selectedModelId = newChatModelId ?? llmSettings?.modelId

  return (
    <div className="flex h-full flex-col relative">
      {/* Sidebar toggle when sidebar is collapsed or on mobile */}
      <div
        className={`absolute top-3 left-4 z-10 transition-opacity duration-150 ${
          showToggle ? 'opacity-100 delay-200' : 'opacity-0 pointer-events-none'
        }`}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className="h-8 w-8"
        >
          <HugeiconsIcon icon={SidebarLeftIcon} size={18} strokeWidth={2} />
        </Button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center">
        <ChatEmptyState />
      </div>
      <ChatInput
        input={input}
        onInputChange={setInput}
        onSubmit={handleSubmit}
        isLoading={isSubmitting}
        selectedModelId={selectedModelId}
        onModelChange={setNewChatModelId}
        webSearchEnabled={webSearchEnabled}
        onSearchToggle={setWebSearchEnabled}
        attachments={attachments}
        onAttachmentsChange={setAttachments}
      />
    </div>
  )
}
