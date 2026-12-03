import { describe, expect, it } from "vitest";
import { deriveLayer, layerReason } from "./layer";

describe("deriveLayer", () => {
  it("is system when the piece imports nothing from System or ui", () => {
    expect(deriveLayer([])).toBe("system");
    expect(deriveLayer(["react", "@base-ui/react/button", "./local"])).toBe("system");
  });

  it("is ui when the piece imports System pieces only", () => {
    expect(deriveLayer(["react", "@/lib/utils"])).toBe("ui");
    expect(deriveLayer(["@/hooks/use-mobile", "@/lib/utils"])).toBe("ui");
  });

  it("is composite when the piece imports a ui piece", () => {
    expect(deriveLayer(["@/lib/utils", "@/components/ui/button"])).toBe("composite");
    expect(deriveLayer(["@/components/ui/button"])).toBe("composite");
  });
});

describe("layerReason", () => {
  it("names the imports that decide the layer", () => {
    expect(layerReason(["@/lib/utils", "@/components/ui/button", "@/components/ui/input"])).toBe(
      "this piece imports @/components/ui/button, @/components/ui/input, so its layer is composite",
    );
    expect(layerReason(["react", "@/lib/utils"])).toBe("this piece imports @/lib/utils, so its layer is ui");
    expect(layerReason(["react"])).toBe("this piece imports nothing from System or ui, so its layer is system");
  });
});
