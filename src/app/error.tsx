"use client";

export default function ErrorPage() {
  return <div className="narrow page stack"><h1>Algo deu errado do nosso lado</h1><p>Tente de novo em instantes.</p><button className="btn" style={{ justifySelf: "start" }} onClick={() => location.reload()}>Tentar de novo</button></div>;
}
