//Quando o frontend envia um POST, PATCH, PUT ou DELETE, o backend verifica a origem informada pelo navegador.
//As origens autorizadas serão http://localhost:3000 e http://localhost:3001.
//A segunda mantém as chamadas feitas pelo Swagger hospedado no próprio backend.

import type { RequestHandler } from "express";

//Métodos que não devem modificar recursos.
const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS"
]);

//Protege operações de escrita feitas pelo navegador.
//Uma origem autorizada é necessária para POST, PUT, PATCH e DELETE.
//Requisições de navegadores com origem ausente ou não autorizada são recusadas.
export function requireTrustedOrigin(
  origins: string[]
): RequestHandler {
  const allowedOrigins = new Set(
    origins.map((origin) => new URL(origin).origin)
  );

  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const origin = req.get("Origin");
    const fetchSite = req.get("Sec-Fetch-Site");

    if (
      !origin ||
      !allowedOrigins.has(origin) ||
      fetchSite === "cross-site"
    ) {
      res.status(403).json({
        error: "Origem da requisição não autorizada."
      });
      return;
    }

    next();
  };
}