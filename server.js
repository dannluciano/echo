import http from "node:http";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";

const PORT = Number(process.env.PORT) || 8000;

async function readBody(request) {
	let body = "";

	for await (const chunk of request) {
		body += chunk;
	}
	return body;
}

export async function buildJsonResponse(request) {
	const method = request.method;
	const pathname = request.url.split("?")[0];
	const searchParams = new URLSearchParams(request.url.split("?")[1]);
	const headers = Object.fromEntries(Object.entries(request.headers));
	const body = await readBody(request);

	const payload = {
		method,
		pathname,
		searchParams: Object.fromEntries(searchParams.entries()),
		headers,
		body,
		timestamp: new Date().toISOString(),
	};

	return {
		statusCode: 200,
		headers: { "Content-Type": "application/json; charset=utf-8" },
		body: JSON.stringify(payload),
	};
}

export async function buildTextResponse(request) {
	const method = request.method;
	const url = request.url;
	const requestLine = `${method} ${url}`;
	const headerLines = Object.entries(request.headers)
		.map(([key, value]) => `${key}: ${value}`)
		.join("\n");
	const body = await readBody(request);

	return {
		statusCode: 200,
		headers: { "Content-Type": "text/plain; charset=utf-8" },
		body: `${requestLine}\n${headerLines}\n${body}\n\n`,
	};
}

const formatHandlers = {
	json: buildJsonResponse,
	text: buildTextResponse,
};

export async function buildResponseForRequest(request) {
	const url = new URL(
		request.url,
		`http://${request.headers.host || "localhost"}`,
	);
	const format = url.searchParams.get("format");
	const selectedFormat = format === "json" ? "json" : "text";

	return formatHandlers[selectedFormat](request);
}

export function createEchoServer() {
	return http.createServer(async (req, res) => {
		const startTime = Date.now();
		const response = await buildResponseForRequest(req);

		res.writeHead(response.statusCode, response.headers);
		res.end(response.body);
		const endTime = Date.now();
		console.log(
			`Request ${req.method} ${req.url}, Response in ${endTime - startTime}ms`,
		);
	});
}

export function startServer(port = PORT) {
	const server = createEchoServer();
	server.listen(port, () => {
		console.log(`ECHO server listening on http://localhost:${port}`);
	});
	return server;
}

const isMainModule =
	process.argv[1] &&
	fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMainModule) {
	startServer();
}
