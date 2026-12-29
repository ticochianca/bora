import Link from "next/link";

export default function NotFound() {
  return <div className="narrow page stack"><h1>Página não encontrada</h1><p>O projeto pode ter saído do ar. <Link href="/">Ver os projetos</Link></p></div>;
}
