import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArrowRightIcon,
  BoldIcon,
  ChevronDownIcon,
  ItalicIcon,
  PlusIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { DemoKind, VariantId } from "../lib/options";

function Row({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label ? <span className="text-muted-foreground w-12 text-xs">{label}</span> : null}
      {children}
    </div>
  );
}

/**
 * The real Batch 1 components for one decision. `data-demo` marks a copy frozen in its hover or held state. Most
 * variants are CSS only; `variant` is read only where shadcn offers the choice as a prop (ToggleGroup's `spacing`).
 */
export function OptionDemo({ kind, variant }: { kind: DemoKind; variant: VariantId }) {
  switch (kind) {
    case "corners":
      return (
        <>
          <Row>
            <Badge>New</Badge>
            <Badge variant="outline">Draft</Badge>
            <Kbd>⌘K</Kbd>
            <Button>Save</Button>
            <Button variant="outline">Cancel</Button>
            <Toggle aria-label="Bold" defaultPressed>
              <BoldIcon />
            </Toggle>
          </Row>
          <Row>
            <ButtonGroup>
              <Button variant="outline">Day</Button>
              <Button variant="outline">Week</Button>
              <Button variant="outline">Month</Button>
            </ButtonGroup>
          </Row>
        </>
      );
    case "hover":
      return (
        <>
          <Row label="rest">
            <Button>Save</Button>
            <Button variant="outline">Cancel</Button>
            <Button variant="ghost">Skip</Button>
            <Toggle aria-label="Italic">
              <ItalicIcon />
            </Toggle>
          </Row>
          <Row label="hover">
            <Button data-demo="hover">Save</Button>
            <Button data-demo="hover" variant="outline">
              Cancel
            </Button>
            <Button data-demo="hover" variant="ghost">
              Skip
            </Button>
            <Toggle data-demo="hover" aria-label="Italic, hovered">
              <ItalicIcon />
            </Toggle>
          </Row>
        </>
      );
    case "press":
      return (
        <>
          <Row label="live">
            <Button>Save</Button>
            <Button variant="outline">Cancel</Button>
          </Row>
          <Row label="held">
            <Button data-demo="press">Save</Button>
            <Button data-demo="press" variant="outline">
              Cancel
            </Button>
          </Row>
        </>
      );
    case "toggle-press":
      return (
        <>
          <Row label="live">
            <Toggle aria-label="Bold">
              <BoldIcon />
            </Toggle>
            <Toggle variant="outline" aria-label="Italic">
              <ItalicIcon />
            </Toggle>
          </Row>
          <Row label="held">
            <Toggle data-demo="press" aria-label="Bold, held">
              <BoldIcon />
            </Toggle>
            <Toggle data-demo="press" variant="outline" aria-label="Italic, held">
              <ItalicIcon />
            </Toggle>
          </Row>
        </>
      );
    case "text":
      return (
        <Row>
          <Button>Save changes</Button>
          <Button variant="outline">Cancel</Button>
          <Toggle>Bold</Toggle>
          <ButtonGroup>
            <Button variant="outline">Copy</Button>
            <Button variant="outline">Paste</Button>
          </ButtonGroup>
        </Row>
      );
    case "group-spacing":
      return (
        <Row>
          <ToggleGroup spacing={variant === "b" ? 0 : 2} defaultValue={["left"]} aria-label="Alignment">
            <ToggleGroupItem value="left" aria-label="Left">
              <AlignLeftIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="center" aria-label="Center">
              <AlignCenterIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="right" aria-label="Right">
              <AlignRightIcon />
            </ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup variant="outline" spacing={variant === "b" ? 0 : 2} defaultValue={["bold"]} aria-label="Style">
            <ToggleGroupItem value="bold" aria-label="Bold">
              <BoldIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="italic" aria-label="Italic">
              <ItalicIcon />
            </ToggleGroupItem>
          </ToggleGroup>
        </Row>
      );
    case "weight":
      return (
        <Row>
          <Button>Save changes</Button>
          <Button variant="outline">Cancel</Button>
          <Toggle>Bold</Toggle>
          <Badge>New</Badge>
          <Kbd>⌘K</Kbd>
        </Row>
      );
    case "glyph":
      return (
        <Row>
          <Spinner />
          <Button size="icon" variant="outline" aria-label="Add">
            <PlusIcon />
          </Button>
          <Button>
            Next
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Toggle aria-label="Bold">
            <BoldIcon />
          </Toggle>
        </Row>
      );
    case "outline":
      return (
        <>
          <Row>
            <Button variant="outline">Cancel</Button>
            <Button variant="outline" size="icon" aria-label="More">
              <ChevronDownIcon />
            </Button>
            <Toggle variant="outline" aria-label="Bold">
              <BoldIcon />
            </Toggle>
          </Row>
          <Row>
            <ButtonGroup>
              <Button variant="outline">Copy</Button>
              <Button variant="outline">Paste</Button>
            </ButtonGroup>
            <ToggleGroup variant="outline" spacing={0} defaultValue={["left"]} aria-label="Alignment">
              <ToggleGroupItem value="left" aria-label="Left">
                <AlignLeftIcon />
              </ToggleGroupItem>
              <ToggleGroupItem value="center" aria-label="Center">
                <AlignCenterIcon />
              </ToggleGroupItem>
            </ToggleGroup>
          </Row>
        </>
      );
    case "chip":
      return (
        <Row>
          <Badge>New</Badge>
          <Badge variant="secondary">Beta</Badge>
          <Badge variant="outline">Draft</Badge>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
          <Button variant="outline">Save</Button>
        </Row>
      );
    case "toggle-on":
      return (
        <Row>
          <Toggle aria-label="Bold" defaultPressed>
            <BoldIcon />
          </Toggle>
          <Toggle aria-label="Italic">
            <ItalicIcon />
          </Toggle>
          <ToggleGroup defaultValue={["center"]} aria-label="Alignment">
            <ToggleGroupItem value="left" aria-label="Left">
              <AlignLeftIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="center" aria-label="Center">
              <AlignCenterIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="right" aria-label="Right">
              <AlignRightIcon />
            </ToggleGroupItem>
          </ToggleGroup>
        </Row>
      );
  }
}
