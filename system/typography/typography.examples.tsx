import { typeClass, typeScale, type TypeScaleRole } from "@/lib/type-scale"

const roles = Object.keys(typeScale) as TypeScaleRole[]

export function Roles() {
  return (
    <div className="flex flex-col gap-6">
      {(["default", "compact"] as const).map((step) => (
        <div key={step} data-size={step === "compact" ? "compact" : undefined} className="flex flex-col gap-2">
          <code className="text-xs text-muted-foreground">{step}</code>
          {roles.map((role) => (
            <div key={role} className={typeClass(role, step)}>
              {role} {typeScale[role][step][0]}/{typeScale[role][step][1]} The quick brown fox
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
