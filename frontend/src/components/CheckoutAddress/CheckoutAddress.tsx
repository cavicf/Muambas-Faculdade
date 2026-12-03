
"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent
} from "react";

import { apiRequest } from "@/services/api";

import type {
  Address,
  AddressInput
} from "@/services/checkout";

interface CheckoutAddressProps {
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  disabled?: boolean;
}

// Campos retornados pela API ViaCEP.
interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
}

// Valores iniciais do formulário.
const EMPTY_ADDRESS: AddressInput = {
  recipientName: "",
  street: "",
  streetNumber: "",
  complement: null,
  neighborhood: null,
  city: "",
  state: "",
  postalCode: ""
};

// Remove caracteres não numéricos e formata o CEP.
function formatCep(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);

  if (digits.length > 5) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }

  return digits;
}

export default function CheckoutAddress({
  selectedId,
  onSelect,
  disabled = false
}: CheckoutAddressProps) {
  // ==========================================
  // ESTADOS DO COMPONENTE
  // ==========================================

  const [addresses, setAddresses] =
    useState<Address[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // Dados controlados do novo endereço.
  const [form, setForm] = useState<AddressInput>({
    ...EMPTY_ADDRESS
  });

  // Controle da consulta de CEP.
  const [cepLoading, setCepLoading] =
    useState(false);

  const [cepMessage, setCepMessage] =
    useState<string | null>(null);

  const [cepFound, setCepFound] =
    useState(false);

  // Permite cancelar consultas antigas.
  const cepController = useRef<AbortController | null>(
    null
  );

  // Aguarda um pequeno intervalo após digitar o CEP.
  const cepTimer = useRef<
    ReturnType<typeof setTimeout> | null
  >(null);

  // ==========================================
  // 1. CARREGAR ENDEREÇOS DO POSTGRESQL
  // ==========================================

  useEffect(() => {
    let active = true;

    void apiRequest<Address[]>("/api/addresses")
      .then((result) => {
        if (!active) return;

        setAddresses(result);
        setError(null);

        if (result.length > 0) {
          onSelect(result[0].id);
        } else {
          onSelect(null);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os endereços."
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [onSelect]);

  // Cancela requisições e temporizadores
  // caso o componente seja desmontado.
  useEffect(() => {
    return () => {
      if (cepTimer.current !== null) {
        clearTimeout(cepTimer.current);
      }

      cepController.current?.abort();
    };
  }, []);

  // ==========================================
  // 2. ATUALIZAR CAMPOS DO FORMULÁRIO
  // ==========================================

  function updateField(
    field: keyof AddressInput,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  // ==========================================
  // 3. CONSULTAR A API VIACEP
  // ==========================================

  async function lookupCep(
    digits: string
  ) {
    if (digits.length !== 8) {
      return;
    }

    const controller = new AbortController();

    cepController.current = controller;

    try {
      const response = await fetch(
        `https://viacep.com.br/ws/${digits}/json/`,
        {
          signal: controller.signal,
          cache: "no-store"
        }
      );

      if (!response.ok) {
        throw new Error(
          "O serviço de consulta de CEP não respondeu."
        );
      }

      const data =
        (await response.json()) as ViaCepResponse;

      if (controller.signal.aborted) {
        return;
      }

      // CEP com formato válido, mas inexistente.
      if (data.erro) {
        setCepFound(false);

        setCepMessage(
          "CEP não encontrado. Confira o número ou preencha o endereço manualmente."
        );

        return;
      }

      // Preenche automaticamente os campos
      // retornados pelo ViaCEP.
      setForm((current) => ({
        ...current,
        postalCode: formatCep(digits),
        street: data.logradouro ?? "",
        neighborhood: data.bairro ?? "",
        city: data.localidade ?? "",
        state: data.uf ?? ""
      }));

      setCepFound(true);

      setCepMessage(
        "CEP encontrado! Confira os dados e informe o número do endereço."
      );
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }

      console.error(
        "Erro ao consultar ViaCEP:",
        err
      );

      setCepFound(false);

      setCepMessage(
        "Não foi possível consultar o CEP. Você pode preencher o endereço manualmente."
      );
    } finally {
      if (!controller.signal.aborted) {
        setCepLoading(false);
      }
    }
  }

  // ==========================================
  // 4. DETECTAR DIGITAÇÃO DO CEP
  // ==========================================

  function handleCepChange(value: string) {
    const digits = value
      .replace(/\D/g, "")
      .slice(0, 8);

    // Atualiza o campo com máscara.
    updateField(
      "postalCode",
      formatCep(digits)
    );

    // Cancela consultas anteriores.
    if (cepTimer.current !== null) {
      clearTimeout(cepTimer.current);
    }

    cepController.current?.abort();

    setCepMessage(null);
    setCepFound(false);
    setCepLoading(false);

    // Consulta automaticamente ao completar 8 dígitos.
    if (digits.length === 8) {
      setCepLoading(true);

      cepTimer.current = setTimeout(() => {
        void lookupCep(digits);
      }, 400);
    }
  }

  // Permite tentar novamente a consulta.
  function retryCepLookup() {
    const digits = form.postalCode.replace(/\D/g, "");

    if (digits.length !== 8) {
      return;
    }

    if (cepTimer.current !== null) {
      clearTimeout(cepTimer.current);
    }

    cepController.current?.abort();

    setCepLoading(true);
    setCepMessage(null);
    setCepFound(false);

    void lookupCep(digits);
  }

  // ==========================================
  // 5. CADASTRAR ENDEREÇO NO POSTGRESQL
  // ==========================================

  async function handleCreateAddress(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving || disabled || cepLoading) {
      return;
    }

    const address: AddressInput = {
      recipientName: form.recipientName.trim(),
      street: form.street.trim(),
      streetNumber: form.streetNumber.trim(),
      complement:
        form.complement?.trim() || null,
      neighborhood:
        form.neighborhood?.trim() || null,
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
      postalCode: form.postalCode.replace(/\D/g, "")
    };

    setSaving(true);
    setError(null);

    try {
      const created = await apiRequest<Address>(
        "/api/addresses",
        {
          method: "POST",
          body: JSON.stringify(address)
        }
      );

      // Adiciona o endereço à lista.
      setAddresses((current) => [
        ...current,
        created
      ]);

      // Seleciona automaticamente o endereço criado.
      onSelect(created.id);

      // Limpa o formulário.
      setForm({ ...EMPTY_ADDRESS });
      setCepMessage(null);
      setCepFound(false);
      setShowForm(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível cadastrar o endereço."
      );
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // 6. INTERFACE
  // ==========================================

  return (
    <section>
      <h3>Endereço de entrega</h3>

      {loading && (
        <p style={{ marginTop: 12 }}>
          Carregando endereços...
        </p>
      )}

      {error && (
        <p
          role="alert"
          style={{
            color: "var(--vermelho)",
            marginTop: 12
          }}
        >
          {error}
        </p>
      )}

      {/* ENDEREÇOS JÁ CADASTRADOS */}

      {!loading && addresses.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            marginTop: 12
          }}
        >
          {addresses.map((address) => (
            <label
              key={address.id}
              style={{
                display: "flex",
                gap: 10,
                cursor: "pointer",
                padding: 12,
                border: "1px solid var(--borda)",
                borderRadius: 6
              }}
            >
              <input
                type="radio"
                name="deliveryAddress"
                checked={selectedId === address.id}
                disabled={disabled}
                onChange={() => onSelect(address.id)}
              />

              <span>
                <strong>
                  {address.recipientName}
                </strong>

                <span
                  style={{
                    display: "block",
                    marginTop: 4
                  }}
                >
                  {address.street},{" "}
                  {address.streetNumber}

                  {address.complement
                    ? ` - ${address.complement}`
                    : ""}
                </span>

                <span
                  style={{
                    display: "block",
                    marginTop: 4
                  }}
                >
                  {address.neighborhood
                    ? `${address.neighborhood}, `
                    : ""}

                  {address.city}/{address.state}
                  {" - CEP "}
                  {address.postalCode}
                </span>
              </span>
            </label>
          ))}
        </div>
      )}

      {/* BOTÃO PARA CADASTRAR OUTRO ENDEREÇO */}

      {!loading &&
        addresses.length > 0 &&
        !showForm && (
          <button
            type="button"
            className="botao"
            disabled={disabled}
            style={{ marginTop: 12 }}
            onClick={() => setShowForm(true)}
          >
            Cadastrar outro endereço
          </button>
        )}

      {/* MENSAGEM PARA QUEM NÃO TEM ENDEREÇO */}

      {!loading && addresses.length === 0 && (
        <p style={{ marginTop: 12 }}>
          Nenhum endereço cadastrado.
          Preencha os dados abaixo para continuar.
        </p>
      )}

      {/* FORMULÁRIO DE NOVO ENDEREÇO */}

      {!loading &&
        (showForm || addresses.length === 0) && (
          <form
            onSubmit={(event) => {
              void handleCreateAddress(event);
            }}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              marginTop: 16
            }}
          >
            <h4>Novo endereço</h4>

            {/* NOME DO DESTINATÁRIO */}

            <input
              className="campoBusca"
              type="text"
              placeholder="Nome do destinatário"
              aria-label="Nome do destinatário"
              autoComplete="name"
              maxLength={150}
              required
              disabled={saving || disabled}
              value={form.recipientName}
              onChange={(event) =>
                updateField(
                  "recipientName",
                  event.target.value
                )
              }
            />

            {/* CEP COM CONSULTA AUTOMÁTICA */}

            <input
              className="campoBusca"
              type="text"
              inputMode="numeric"
              placeholder="CEP (00000-000)"
              aria-label="CEP"
              autoComplete="postal-code"
              maxLength={9}
              pattern="[0-9]{5}-?[0-9]{3}"
              title="Informe um CEP de 8 dígitos."
              required
              disabled={saving || disabled}
              value={form.postalCode}
              onChange={(event) =>
                handleCepChange(
                  event.target.value
                )
              }
            />

            {cepLoading && (
              <p
                role="status"
                style={{
                  color: "var(--texto-claro)",
                  fontSize: 12
                }}
              >
                Consultando CEP...
              </p>
            )}

            {cepMessage && (
              <p
                role="status"
                style={{
                  fontSize: 12,
                  lineHeight: 1.5,
                  color: cepFound
                    ? "#206837"
                    : "var(--vermelho)"
                }}
              >
                {cepMessage}
              </p>
            )}

            {!cepLoading &&
              !cepFound &&
              form.postalCode.replace(/\D/g, "").length === 8 && (
                <button
                  type="button"
                  disabled={saving || disabled}
                  onClick={retryCepLookup}
                  style={{
                    alignSelf: "flex-start",
                    border: "none",
                    background: "none",
                    color: "var(--azul)",
                    cursor: "pointer",
                    textDecoration: "underline",
                    fontSize: 12
                  }}
                >
                  Consultar CEP novamente
                </button>
              )}

            {/* RUA */}

            <input
              className="campoBusca"
              type="text"
              placeholder="Rua ou avenida"
              aria-label="Rua ou avenida"
              autoComplete="address-line1"
              maxLength={200}
              required
              disabled={saving || disabled}
              value={form.street}
              onChange={(event) =>
                updateField(
                  "street",
                  event.target.value
                )
              }
            />

            {/* NÚMERO */}

            <input
              className="campoBusca"
              type="text"
              placeholder="Número"
              aria-label="Número"
              maxLength={20}
              required
              disabled={saving || disabled}
              value={form.streetNumber}
              onChange={(event) =>
                updateField(
                  "streetNumber",
                  event.target.value
                )
              }
            />

            {/* COMPLEMENTO */}

            <input
              className="campoBusca"
              type="text"
              placeholder="Complemento (opcional)"
              aria-label="Complemento"
              autoComplete="address-line2"
              maxLength={120}
              disabled={saving || disabled}
              value={form.complement ?? ""}
              onChange={(event) =>
                updateField(
                  "complement",
                  event.target.value
                )
              }
            />

            {/* BAIRRO */}

            <input
              className="campoBusca"
              type="text"
              placeholder="Bairro (opcional)"
              aria-label="Bairro"
              maxLength={120}
              disabled={saving || disabled}
              value={form.neighborhood ?? ""}
              onChange={(event) =>
                updateField(
                  "neighborhood",
                  event.target.value
                )
              }
            />

            {/* CIDADE */}

            <input
              className="campoBusca"
              type="text"
              placeholder="Cidade"
              aria-label="Cidade"
              autoComplete="address-level2"
              maxLength={120}
              required
              disabled={saving || disabled}
              value={form.city}
              onChange={(event) =>
                updateField(
                  "city",
                  event.target.value
                )
              }
            />

            {/* UF */}

            <input
              className="campoBusca"
              type="text"
              placeholder="UF (ex.: MG)"
              aria-label="Estado"
              autoComplete="address-level1"
              maxLength={2}
              pattern="[A-Za-z]{2}"
              title="Informe a sigla do estado com duas letras."
              required
              disabled={saving || disabled}
              value={form.state}
              onChange={(event) =>
                updateField(
                  "state",
                  event.target.value.toUpperCase()
                )
              }
            />

            {/* SALVAR */}

            <button
              type="submit"
              className="botao"
              disabled={
                saving ||
                disabled ||
                cepLoading
              }
            >
              {saving
                ? "Salvando endereço..."
                : "Salvar endereço"}
            </button>

            {/* CANCELAR */}

            {addresses.length > 0 && (
              <button
                type="button"
                disabled={saving || disabled}
                onClick={() => {
                  cepController.current?.abort();

                  if (cepTimer.current !== null) {
                    clearTimeout(cepTimer.current);
                  }

                  setCepLoading(false);
                  setShowForm(false);
                  setForm({ ...EMPTY_ADDRESS });
                  setCepMessage(null);
                  setCepFound(false);
                }}
              >
                Cancelar
              </button>
            )}
          </form>
        )}
    </section>
  );
}
