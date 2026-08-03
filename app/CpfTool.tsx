"use client";

import { useEffect, useMemo, useState } from "react";

const regions = [
  ["Aleatório — todo o Brasil", ""],
  ["Rio Grande do Sul", "0"],
  ["DF, GO, MS e TO", "1"],
  ["AC, AM, AP, PA, RO e RR", "2"],
  ["CE, MA e PI", "3"],
  ["AL, PB, PE e RN", "4"],
  ["Bahia e Sergipe", "5"],
  ["Minas Gerais", "6"],
  ["Espírito Santo e Rio de Janeiro", "7"],
  ["São Paulo", "8"],
  ["Paraná e Santa Catarina", "9"],
];

function randomDigit() {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint8Array(1))[0] % 10;
  }
  return Math.floor(Math.random() * 10);
}

function checkDigit(base: number[]) {
  let sum = 0;
  const weight = base.length + 1;
  base.forEach((digit, index) => { sum += digit * (weight - index); });
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

function createCpf(region: string) {
  let base: number[];
  do {
    base = Array.from({ length: 9 }, randomDigit);
    if (region) base[8] = Number(region);
  } while (base.every((digit) => digit === base[0]));
  const first = checkDigit(base);
  const second = checkDigit([...base, first]);
  return [...base, first, second].join("");
}

function formatCpf(value: string) {
  return value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function isValidCpf(raw: string) {
  const value = raw.replace(/\D/g, "");
  if (value.length !== 11 || /^(\d)\1{10}$/.test(value)) return false;
  const digits = value.split("").map(Number);
  return checkDigit(digits.slice(0, 9)) === digits[9]
    && checkDigit(digits.slice(0, 10)) === digits[10];
}

export function CpfTool() {
  const [tab, setTab] = useState<"generate" | "validate">("generate");
  const [quantity, setQuantity] = useState(1);
  const [region, setRegion] = useState("");
  const [punctuation, setPunctuation] = useState(true);
  const [results, setResults] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [inputCpf, setInputCpf] = useState("");
  const [validation, setValidation] = useState<null | boolean>(null);

  const visibleResults = useMemo(
    () => results.map((cpf) => punctuation ? formatCpf(cpf) : cpf),
    [results, punctuation],
  );

  useEffect(() => {
    setResults([createCpf("")]);
  }, []);

  function generate() {
    const next = Array.from({ length: quantity }, () => createCpf(region));
    setResults(next);
    setCopied(false);
  }

  async function copyAll() {
    await navigator.clipboard.writeText(visibleResults.join("\n"));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function copyOne(value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function downloadCsv() {
    const blob = new Blob(["cpf\n" + visibleResults.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cpfs-para-teste.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function handleCpfInput(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    setInputCpf(digits.length > 9 ? formatCpf(digits.padEnd(11, " ")).trim().replace(/[.\- ]+$/g, "") : digits);
    setValidation(null);
  }

  return (
    <div className="tool-card" id="gerador">
      <div className="tool-tabs" role="tablist" aria-label="Ferramentas de CPF">
        <button className={tab === "generate" ? "active" : ""} onClick={() => setTab("generate")} role="tab" aria-selected={tab === "generate"}>Gerar CPF</button>
        <button className={tab === "validate" ? "active" : ""} onClick={() => setTab("validate")} role="tab" aria-selected={tab === "validate"}>Validar CPF</button>
        <span className="tool-status"><i /> Processamento local</span>
      </div>

      {tab === "generate" ? (
        <div className="tool-body" role="tabpanel">
          <div className="control-grid">
            <label>
              <span>Quantidade</span>
              <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>
                <option value={1}>1 CPF</option><option value={10}>10 CPFs</option>
                <option value={50}>50 CPFs</option><option value={100}>100 CPFs</option>
              </select>
            </label>
            <label>
              <span>Região fiscal</span>
              <select value={region} onChange={(event) => setRegion(event.target.value)}>
                {regions.map(([label, value]) => <option value={value} key={label}>{label}</option>)}
              </select>
            </label>
            <fieldset>
              <legend>Formato</legend>
              <div className="segmented">
                <button className={punctuation ? "active" : ""} onClick={() => setPunctuation(true)} type="button">Com pontos</button>
                <button className={!punctuation ? "active" : ""} onClick={() => setPunctuation(false)} type="button">Só números</button>
              </div>
            </fieldset>
            <button className="generate-button" onClick={generate} type="button">Gerar agora <span>→</span></button>
          </div>

          <div className="result-box" aria-live="polite">
            <div className="result-heading">
              <span>{results.length > 1 ? `${results.length} CPFs gerados` : "Seu CPF de teste"}</span>
              <div>
                {results.length > 1 && <button onClick={downloadCsv} type="button">Baixar CSV</button>}
                <button onClick={copyAll} type="button">{copied ? "Copiado ✓" : "Copiar tudo"}</button>
              </div>
            </div>
            <div className={results.length > 1 ? "result-list multiple" : "result-list"}>
              {visibleResults.map((cpf, index) => (
                <button className="cpf-result" onClick={() => copyOne(cpf)} key={`${cpf}-${index}`} title="Clique para copiar" type="button">
                  <code>{cpf}</code><span>Copiar</span>
                </button>
              ))}
            </div>
            <p><i /> Válido pelo algoritmo. Use somente em ambientes de teste.</p>
          </div>
        </div>
      ) : (
        <div className="tool-body validator" role="tabpanel">
          <label htmlFor="cpf-input">Digite um CPF para conferir os dígitos</label>
          <div className="validator-row">
            <input id="cpf-input" inputMode="numeric" placeholder="000.000.000-00" value={inputCpf} onChange={(event) => handleCpfInput(event.target.value)} />
            <button className="generate-button" onClick={() => setValidation(isValidCpf(inputCpf))} type="button">Validar CPF <span>→</span></button>
          </div>
          {validation !== null && (
            <div className={`validation-message ${validation ? "valid" : "invalid"}`}>
              <b>{validation ? "CPF matematicamente válido" : "CPF inválido"}</b>
              <span>{validation ? "Os dígitos verificadores conferem. Isso não consulta a Receita Federal." : "Confira a quantidade de dígitos e tente novamente."}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
