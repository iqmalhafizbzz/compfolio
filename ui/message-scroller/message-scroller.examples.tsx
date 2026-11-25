"use client"

import { Example } from "@/components/example"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@/components/ui/marker"
import { Message, MessageContent } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Spinner } from "@/components/ui/spinner"
import { ArrowUpIcon } from "lucide-react"

type SampleMessage = { id: string; role: "user" | "assistant"; text: string }

const MESSAGES: SampleMessage[] = [
  { id: "m1", role: "user", text: "Hello there!" },
  { id: "m2", role: "assistant", text: "Hey, how's it going?" },
  {
    id: "m3",
    role: "user",
    text: "I'm prototyping an AI chat surface for our product docs.\n\nCan you sketch a sensible component breakdown and call out anything I'd regret baking into v1?",
  },
  {
    id: "m4",
    role: "assistant",
    text: "Treat the chat as three layers so scrolling and the composer never fight each other:\n\n- Shell: card or page frame, title, status indicator\n- Transcript: an overflow-y-auto message list\n- Composer: input group, send, stop\n\nUser messages are right-aligned with a muted background. Assistant messages take the full column width and use whitespace-pre-wrap for text.\n\nPitfalls to avoid in v1: inlining transport logic in the UI, a fixed transcript height without overflow-hidden on the parent, and not pinning long replies to the bottom unless the user scrolls up.",
  },
  {
    id: "m5",
    role: "user",
    text: "What about message spacing when one reply is short and the next is really long?",
  },
  {
    id: "m6",
    role: "assistant",
    text: "The scroll container should own vertical rhythm, not individual bubbles.\n\nUse a consistent gap on the message list so short and long messages sit on the same grid. For assistant replies that span many paragraphs, keep everything in one bubble rather than splitting on every line break.\n\nWhen a long reply streams in, pin the viewport to the bottom until the user scrolls up. If they have scrolled away, show a scroll-to-bottom affordance instead of yanking them back mid-read.",
  },
  { id: "m7", role: "user", text: "Thanks, that helps." },
  {
    id: "m8",
    role: "assistant",
    text: "Happy to help. Send another message when you're ready to keep going.",
  },
]

export function MessageScrollerDemo() {
  return (
    <Example title="Chat" containerClassName="self-start">
      <Card className="h-140">
        <CardHeader>
          <CardTitle>How can I help you today?</CardTitle>
          <CardDescription>Status: ready</CardDescription>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-hidden p-0">
          <MessageScrollerProvider>
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent className="p-(--card-spacing)">
                  {MESSAGES.map((message) => (
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                      scrollAnchor={message.role === "user"}
                    >
                      <Message align={message.role === "user" ? "end" : "start"}>
                        <MessageContent>
                          <Bubble variant={message.role === "user" ? "default" : "muted"}>
                            <BubbleContent className="whitespace-pre-wrap">
                              {message.text}
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                  ))}
                  <MessageScrollerItem scrollAnchor={false}>
                    <Marker role="status">
                      <MarkerIcon>
                        <Spinner />
                      </MarkerIcon>
                      <MarkerContent>Thinking...</MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </MessageScrollerProvider>
        </CardContent>
        <CardFooter>
          <form onSubmit={(e) => e.preventDefault()} className="w-full" id="chat-form">
            <InputGroup>
              <InputGroupTextarea
                placeholder="Ask me anything..."
                className="h-10 min-h-10 overflow-y-auto"
                readOnly
              />
              <InputGroupAddon align="block-end" className="p-2">
                <InputGroupButton variant="default" size="icon-sm" type="submit" className="ml-auto">
                  <ArrowUpIcon />
                  <span className="sr-only">Send</span>
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        </CardFooter>
      </Card>
    </Example>
  )
}
