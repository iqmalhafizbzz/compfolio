import { rulesPage } from "../../lib/generated/rules-page";
import { LINT_INTRO } from "../../lib/lint-intro";

export const dynamic = "force-static";

export const metadata = { title: "Rules" };

const prose =
  "flex flex-col gap-3 text-sm [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_h3]:text-base [&_h3]:font-semibold [&_h4]:font-medium [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5";

export default function RulesPage() {
  return (
    <main className="flex flex-col gap-6 p-6 text-sm">
      <h1 className="text-lg font-medium">Rules</h1>
      <section className="flex flex-col gap-3" aria-labelledby="layers">
        <h2 id="layers" className="text-lg font-medium">How rules layer</h2>
        <div className={prose} dangerouslySetInnerHTML={{ __html: rulesPage.layersHtml }} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="global">
        <h2 id="global" className="text-lg font-medium">Global rules</h2>
        <div className={prose} dangerouslySetInnerHTML={{ __html: rulesPage.globalHtml }} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="motion">
        <h2 id="motion" className="text-lg font-medium">Motion</h2>
        <div className={prose} dangerouslySetInnerHTML={{ __html: rulesPage.motionHtml }} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="lint">
        <h2 id="lint" className="text-lg font-medium">Lint rules</h2>
        <p>{LINT_INTRO}</p>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className="p-2 font-medium">Rule</th>
              <th className="p-2 font-medium">Message</th>
            </tr>
          </thead>
          <tbody>
            {rulesPage.lint.map((row, i) => (
              <tr key={i} className="border-t align-top">
                <td className="p-2"><code>{row.rule}</code></td>
                <td className="p-2">{row.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
