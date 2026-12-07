import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const links = new Map();
const payments = new Map();
// Participant name -> how many of her next links fail, to test retries.
const failingLinks = new Map();
// E-mails "sent" through the Resend stand-in (EMAIL_E2E_MOCK).
const emails = [];

createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:3101");
  function send(status, data) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  }
  try {
    if (url.pathname === "/health") return send(200, {});
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    if (req.method === "POST" && url.pathname === "/emails") {
      if (req.headers.authorization !== "Bearer e2e-resend-key") return send(401, {});
      const id = randomUUID();
      emails.push({ id, ...body });
      return send(200, { id });
    }
    if (req.headers.access_token !== "e2e-asaas-key") return send(401, {});
    if (req.method === "GET" && url.pathname === "/fixtures/emails") return send(200, emails);
    if (req.method === "POST" && url.pathname === "/v3/paymentLinks") {
      const name = String(body.description ?? "").replace(/^Participante: /, "");
      if (failingLinks.get(name) > 0) {
        failingLinks.set(name, failingLinks.get(name) - 1);
        return send(500, {});
      }
      // Like Asaas: no installment under R$ 5,00.
      if (body.chargeType === "INSTALLMENT" && body.value / body.maxInstallmentCount < 5) {
        return send(400, { errors: [{ code: "invalid_object" }] });
      }
      const id = randomUUID();
      const link = { ...body, id, active: true, url: "http://127.0.0.1:3101/pay/" + id };
      links.set(id, link);
      return send(200, link);
    }
    if (req.method === "PUT" && url.pathname.startsWith("/v3/paymentLinks/")) {
      const link = links.get(url.pathname.split("/").pop());
      if (!link) return send(404, {});
      Object.assign(link, body);
      return send(200, link);
    }
    if (req.method === "GET" && url.pathname === "/v3/payments") {
      return send(200, { data: [...payments.values()].filter(p => p.externalReference === url.searchParams.get("externalReference")) });
    }
    if (req.method === "POST" && url.pathname === "/fixtures/failing-links") {
      failingLinks.set(body.memberName, body.count);
      return send(200, {});
    }
    if (req.method === "POST" && url.pathname === "/fixtures/payments") {
      payments.set(body.id, body);
      return send(200, body);
    }
    return send(404, {});
  } catch {
    return send(400, {});
  }
}).listen(3101, "127.0.0.1");
