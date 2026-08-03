import type { Metadata } from "next";
import { CpfTool } from "./CpfTool";

export const metadata: Metadata = {
  title: "Gerador de CPF Grátis — CPF válido para testes | CPF Lab",
  description:
    "Gerador de CPF online gratuito para desenvolvimento e QA. Gere CPF válido com ou sem pontuação, por região, em lote e direto no navegador.",
  keywords: [
    "gerador de cpf",
    "CPF",
    "cpf generator",
    "gerador cpf",
    "gerar cpf",
    "cpf para testes",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Gerador de CPF grátis para testes — CPF Lab",
    description:
      "Gere CPFs válidos em lote, por região e no formato que seu teste precisa.",
    type: "website",
    locale: "pt_BR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gerador de CPF grátis para testes — CPF Lab",
    description: "CPF válido em um clique. Rápido, local e sem cadastro.",
  },
};

const faq = [
  {
    question: "O CPF gerado é real?",
    answer:
      "Não é possível garantir que um número aleatório nunca coincida com um cadastro existente. A ferramenta apenas cria números que passam na validação matemática. Use-os exclusivamente em desenvolvimento, homologação e estudos.",
  },
  {
    question: "O que significa CPF válido?",
    answer:
      "Significa que os 11 dígitos têm formato correto e os dois dígitos verificadores conferem pelo cálculo de módulo 11. Isso não confirma existência, titularidade ou situação cadastral na Receita Federal.",
  },
  {
    question: "Posso gerar CPF sem pontos?",
    answer:
      "Sim. Escolha “Somente números” para receber 11 dígitos sem pontos nem hífen, ideal para bancos de dados, APIs e testes automatizados.",
  },
  {
    question: "Os dados saem do meu navegador?",
    answer:
      "Não. A geração e a validação matemática acontecem localmente no seu navegador. O CPF digitado no validador não é enviado para consulta externa.",
  },
];

export default function Home() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <div className="hero-shell">
        <nav className="nav container" aria-label="Navegação principal">
          <a className="brand" href="#top" aria-label="CPF Lab — início">
            <span className="brand-mark" aria-hidden="true">11</span>
            <span>CPF<span>LAB</span></span>
          </a>
          <div className="nav-links">
            <a href="#gerador">Gerador</a>
            <a href="#como-funciona">Como funciona</a>
            <a href="#faq">Dúvidas</a>
          </div>
          <span className="local-pill"><i /> 100% local</span>
        </nav>

        <section className="hero container" id="top">
          <div className="eyebrow"><span>●</span> FERRAMENTA GRATUITA PARA DEV &amp; QA</div>
          <h1>Gerador de CPF<br /><em>rápido, simples e seguro.</em></h1>
          <p className="hero-copy">
            Gere CPF válido para testes de software, formulários e APIs. Escolha
            o formato, a região e a quantidade — sem cadastro e sem enviar dados.
          </p>
          <CpfTool />
          <div className="trust-row" aria-label="Benefícios da ferramenta">
            <span><b>✓</b> Algoritmo módulo 11</span>
            <span><b>✓</b> Geração no navegador</span>
            <span><b>✓</b> Copie ou baixe em CSV</span>
          </div>
        </section>
      </div>

      <section className="section container" id="como-funciona">
        <div className="section-heading">
          <span className="kicker">FEITO PARA O SEU FLUXO</span>
          <h2>De um clique ao seu ambiente de teste.</h2>
          <p>Menos tempo preparando dados. Mais tempo encontrando o que realmente importa.</p>
        </div>
        <div className="feature-grid">
          <article className="feature featured">
            <span className="feature-number">01</span>
            <div className="code-window" aria-hidden="true">
              <div><i /><i /><i /></div>
              <code><span>cpf</span>: <b>&quot;438.729.018-40&quot;</b><br />status: <strong>&quot;válido&quot;</strong></code>
            </div>
            <h3>Pronto para usar</h3>
            <p>Um CPF generator que entrega dados no formato exato do seu formulário, API ou banco de dados.</p>
          </article>
          <article className="feature">
            <span className="feature-number">02</span>
            <div className="mini-icon">100×</div>
            <h3>Gere em lote</h3>
            <p>Crie até 100 CPFs de uma vez, copie a lista inteira ou faça download em CSV.</p>
          </article>
          <article className="feature">
            <span className="feature-number">03</span>
            <div className="mini-icon shield">◈</div>
            <h3>Privado por padrão</h3>
            <p>Tudo é calculado localmente. Nenhum número digitado ou gerado é salvo por nós.</p>
          </article>
        </div>
      </section>

      <section className="explain-section">
        <div className="container explain-grid">
          <div>
            <span className="kicker light">CPF SEM MISTÉRIO</span>
            <h2>O que este gerador de CPF realmente valida?</h2>
          </div>
          <div className="explain-copy">
            <p>
              O CPF tem nove dígitos-base e dois verificadores. Ao gerar CPF,
              aplicamos o cálculo de módulo 11 para produzir uma sequência
              matematicamente válida — a mesma regra usada em validações de formulário.
            </p>
            <div className="cpf-anatomy" aria-label="Anatomia de um CPF">
              <span>438</span><i>.</i><span>729</span><i>.</i><span>018</span><i>-</i><b>40</b>
            </div>
            <div className="anatomy-labels"><span>9 dígitos-base</span><span>2 verificadores</span></div>
            <p className="warning"><b>Importante:</b> validade matemática não comprova que o CPF existe, está regular ou pertence a alguém.</p>
          </div>
        </div>
      </section>

      <section className="section container faq-section" id="faq">
        <div className="section-heading">
          <span className="kicker">PERGUNTAS FREQUENTES</span>
          <h2>Dúvidas sobre gerar CPF.</h2>
        </div>
        <div className="faq-list">
          {faq.map((item, index) => (
            <details key={item.question} open={index === 0}>
              <summary>{item.question}<span aria-hidden="true">+</span></summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <footer>
        <div className="container footer-inner">
          <div className="brand footer-brand"><span className="brand-mark">11</span><span>CPF<span>LAB</span></span></div>
          <p>Ferramenta gratuita para desenvolvimento, QA e estudos.<br />Não possui vínculo com a Receita Federal.</p>
          <a href="#top">Voltar ao topo ↑</a>
        </div>
      </footer>
    </main>
  );
}
