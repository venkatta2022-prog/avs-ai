import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const maxBodyBytes = 64 * 1024;
const rateLimitWindowMs = 60_000;
const rateLimitMaxRequests = 10;
const requestsByClient = new Map();
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.status = 400;
    throw error;
  }
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 20) {
    return "Send between 1 and 20 messages.";
  }
  let totalLength = 0;
  for (const message of messages) {
    if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") {
      return "Each message needs a user or assistant role and text content.";
    }
    if (message.content.trim().length === 0 || message.content.length > 8000) {
      return "Messages must contain 1 to 8,000 characters.";
    }
    totalLength += message.content.length;
  }
  if (totalLength > 40000) return "The conversation is too long. Start a new chat.";
  if (messages.at(-1).role !== "user") return "The last message must be from the user.";
  return null;
}

function enforceRateLimit(request, response) {
  const forwardedFor = request.headers["x-forwarded-for"];
  const clientAddress = (typeof forwardedFor === "string" ? forwardedFor.split(",")[0].trim() : "")
    || request.socket.remoteAddress
    || "unknown";
  const now = Date.now();
  let record = requestsByClient.get(clientAddress);

  if (!record || now - record.startedAt >= rateLimitWindowMs) {
    record = { startedAt: now, count: 0 };
    requestsByClient.set(clientAddress, record);
  }
  if (record.count >= rateLimitMaxRequests) {
    const retryAfter = Math.max(1, Math.ceil((record.startedAt + rateLimitWindowMs - now) / 1000));
    response.setHeader("Retry-After", String(retryAfter));
    sendJson(response, 429, { error: "Too many requests. Please wait a minute and try again." });
    return false;
  }

  record.count += 1;
  if (requestsByClient.size > 10_000) {
    for (const [address, entry] of requestsByClient) {
      if (now - entry.startedAt >= rateLimitWindowMs) requestsByClient.delete(address);
    }
  }
  return true;
}

async function handleChat(request, response) {
  if (!enforceRateLimit(request, response)) return;
  if (!process.env.OPENAI_API_KEY) {
    sendJson(response, 503, { error: "OpenAI is not configured. Set OPENAI_API_KEY in .env and restart the server." });
    return;
  }

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    sendJson(response, error.status || 400, { error: error.message });
    return;
  }

  const validationError = validateMessages(body?.messages);
  if (validationError) {
    sendJson(response, 400, { error: validationError });
    return;
  }

  const controller = new AbortController();
  response.on("close", () => {
    if (!response.writableEnded) controller.abort();
  });

  let upstream;
  try {
    upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream"
      },
      body: JSON.stringify({
        model,
        input: body.messages.map(({ role, content }) => ({ role, content })),
        stream: true,
        store: false
      }),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(90_000)])
    });
  } catch (error) {
    if (controller.signal.aborted) return;
    console.error("OpenAI request failed:", error.message);
    sendJson(response, 502, { error: "Could not connect to OpenAI. Check the server connection and try again." });
    return;
  }

  if (!upstream.ok) {
    const detail = (await upstream.text()).slice(0, 1000);
    console.error(`OpenAI returned ${upstream.status}: ${detail}`);
    sendJson(response, 502, {
      error: upstream.status === 401
        ? "OpenAI rejected the API key. Check OPENAI_API_KEY in .env."
        : `OpenAI request failed (${upstream.status}). Check the server log for details.`
    });
    return;
  }

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
    "X-Content-Type-Options": "nosniff"
  });

  try {
    for await (const chunk of upstream.body) {
      if (!response.write(chunk)) {
        await new Promise(resolve => response.once("drain", resolve));
      }
    }
    response.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error("OpenAI stream failed:", error.message);
      response.end();
    }
  }
}

async function serveStatic(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "Invalid URL path." });
    return;
  }

  const requestedPath = decodedPath === "/" ? "/index.html" : decodedPath;
  const filePath = path.resolve(root, `.${requestedPath}`);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }

  try {
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) {
      sendJson(response, 404, { error: "Not found." });
      return;
    }
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
      "Content-Length": fileInfo.size,
      "X-Content-Type-Options": "nosniff"
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    createReadStream(filePath).pipe(response);
  } catch (error) {
    if (error.code === "ENOENT") {
      sendJson(response, 404, { error: "Not found." });
      return;
    }
    throw error;
  }
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const server = createServer(async (request, response) => {
  let url;
  try {
    url = new URL(request.url, "http://localhost");
  } catch {
    sendJson(response, 400, { error: "Invalid request URL." });
    return;
  }

  if (url.pathname === "/api/health" && request.method === "GET") {
    sendJson(response, 200, { configured: Boolean(process.env.OPENAI_API_KEY) });
    return;
  }
  if (url.pathname === "/api/chat" && request.method === "POST") {
    await handleChat(request, response);
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "API route not found." });
    return;
  }

  try {
    await serveStatic(request, response, url.pathname);
  } catch (error) {
    console.error("Static file request failed:", error.message);
    if (!response.headersSent) sendJson(response, 500, { error: "Could not serve this file." });
    else response.destroy(error);
  }
});

server.listen(port, host, () => {
  console.log(`AVS AI listening at http://${host}:${port}`);
});
