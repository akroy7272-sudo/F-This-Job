import Link from "next/link";

type Props = {
  number: string;
  emoji: string;
  title: string;
  description: string;
  href: string;
  tone?: "red" | "green" | "lilac" | "yellow";
  cta?: string;
};

export function RoomCard({
  number, emoji, title, description, href, tone, cta = "ENTER THE ROOM →"
}: Props) {
  return (
    <Link href={href} className={`desk-card ${tone ?? ""}`}>
      <span className="number">ROOM {number} · AUTHORIZED NONSENSE</span>
      <span className="emoji" aria-hidden="true">{emoji}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      <span className="card-cta">{cta}</span>
    </Link>
  );
}
