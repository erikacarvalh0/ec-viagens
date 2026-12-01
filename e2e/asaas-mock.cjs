const http = require("node:http");
const { randomUUID } = require("node:crypto");

const links = new Map();
const payments = new Map();

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:3101");
  function send(status, data) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  }
  try {
    if (url.pathname === "/health") return send(200, {});
    if (req.headers.access_token !== "e2e-asaas-key") return send(401, {});
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    if (req.method === "POST" && url.pathname === "/v3/paymentLinks") {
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
    if (req.method === "POST" && url.pathname === "/fixtures/payments") {
      payments.set(body.id, body);
      return send(200, body);
    }
    return send(404, {});
  } catch {
    return send(400, {});
  }
}).listen(3101, "127.0.0.1");
