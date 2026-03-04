import assert from "node:assert/strict";
import test from "node:test";

import {
	buildJsonResponse,
	buildResponseForRequest,
	buildTextResponse,
} from "../server.js";

function createMockRequest({
	method = "GET",
	url = "/",
	headers = {},
	body = "",
} = {}) {
	const chunks = body ? [Buffer.from(body)] : [];
	return {
		method,
		url,
		headers,
		async *[Symbol.asyncIterator]() {
			for (const chunk of chunks) {
				yield chunk;
			}
		},
	};
}

test("buildJsonResponse returns method/path/query/body", async () => {
	const request = createMockRequest({
		method: "POST",
		url: "/hello?format=json&foo=bar",
		headers: { host: "localhost:8000", "x-test": "yes" },
		body: "sample-body",
	});

	const response = await buildJsonResponse(request);
	assert.equal(response.statusCode, 200);
	assert.match(response.headers["Content-Type"], /application\/json/);

	const payload = JSON.parse(response.body);
	assert.equal(payload.method, "POST");
	assert.equal(payload.pathname, "/hello");
	assert.equal(payload.searchParams.format, "json");
	assert.equal(payload.searchParams.foo, "bar");
	assert.equal(payload.headers["x-test"], "yes");
	assert.equal(payload.body, "sample-body");
	assert.ok(payload.timestamp);
});

test("buildTextResponse returns request line, headers and body", async () => {
	const request = createMockRequest({
		method: "PUT",
		url: "/plain?format=text",
		headers: { host: "localhost:8000", "content-type": "text/plain" },
		body: "hello from text",
	});

	const response = await buildTextResponse(request);
	assert.equal(response.statusCode, 200);
	assert.match(response.headers["Content-Type"], /text\/plain/);
	assert.match(response.body, /^PUT \/plain\?format=text\n/);
	assert.match(response.body, /content-type: text\/plain/);
	assert.match(response.body, /hello from text/);
});

test("buildResponseForRequest defaults to text format", async () => {
	const request = createMockRequest({
		method: "GET",
		url: "/no-format",
		headers: { host: "localhost:8000" },
	});

	const response = await buildResponseForRequest(request);
	assert.equal(response.statusCode, 200);
	assert.match(response.headers["Content-Type"], /text\/plain/);
	assert.match(response.body, /^GET \/no-format\n/);
});

test("buildResponseForRequest selects json format when requested", async () => {
	const request = createMockRequest({
		method: "GET",
		url: "/status?format=json",
		headers: { host: "localhost:8000" },
	});

	const response = await buildResponseForRequest(request);
	assert.equal(response.statusCode, 200);
	assert.match(response.headers["Content-Type"], /application\/json/);

	const payload = JSON.parse(response.body);
	assert.equal(payload.pathname, "/status");
	assert.equal(payload.searchParams.format, "json");
});

test("buildResponseForRequest supports multipart file upload payloads", async () => {
	const boundary = "----EchoBoundary7MA4YWxkTrZu0gW";
	const multipartBody = [
		`--${boundary}`,
		'Content-Disposition: form-data; name="file"; filename="hello.txt"',
		"Content-Type: text/plain",
		"",
		"hello file content",
		`--${boundary}--`,
		"",
	].join("\r\n");

	const request = createMockRequest({
		method: "POST",
		url: "/upload?format=json",
		headers: {
			host: "localhost:8000",
			"content-type": `multipart/form-data; boundary=${boundary}`,
		},
		body: multipartBody,
	});

	const response = await buildResponseForRequest(request);
	assert.equal(response.statusCode, 200);
	assert.match(response.headers["Content-Type"], /application\/json/);

	const payload = JSON.parse(response.body);
	assert.equal(payload.method, "POST");
	assert.equal(payload.pathname, "/upload");
	assert.equal(payload.searchParams.format, "json");
	assert.match(payload.body, /filename="hello\.txt"/);
	assert.match(payload.body, /hello file content/);
});
