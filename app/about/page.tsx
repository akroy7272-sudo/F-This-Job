import { SiteShell } from "@/components/SiteShell";

export default function AboutPage() {
  return (
    <SiteShell>
      <div className="content">
        <section className="section-heading"><div><h2>The tiny print.</h2><p>Because somebody has to be the adult here.</p></div></section>
        <div className="game-panel">
          <h3 style={{fontFamily:"Impact",fontSize:27}}>THIS IS SATIRE. BREATHE.</h3>
          <p style={{font:"13px/1.7 Courier New"}}>
            FUCK THIS JOB is an entertainment project. The rage room is fictional and all destruction is virtual.
            The Bitching Booth sends your text to this app&apos;s server and configured OpenAI API to generate a reply.
            This app does not intentionally save raw rants, but the AI provider may process requests under its own
            terms. Do not submit passwords, private customer data, trade secrets, names or other sensitive details.
          </p>
          <p style={{font:"13px/1.7 Courier New"}}>
            Resignation Simulator outputs are jokes and drafts, not legal or employment advice. Think carefully,
            review any real communication, and make your own decisions.
          </p>
        </div>
      </div>
    </SiteShell>
  );
}
