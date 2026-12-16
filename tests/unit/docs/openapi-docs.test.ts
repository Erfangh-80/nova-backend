import { resolve } from "node:path";

import SwaggerParser from "@apidevtools/swagger-parser";
import request from "supertest";
import { describe, expect, it } from "vitest";

import app from "../../../src/app.js";

const HTTP_METHODS = ["get", "post", "patch", "delete"] as const;

const EXPECTED_OPERATIONS: Record<string, string[]> = {
    "/": ["get"],
    "/health": ["get"],
    "/health/db": ["get"],
    "/auth/register": ["post"],
    "/auth/login": ["post"],
    "/auth/refresh": ["post"],
    "/auth/logout": ["post"],
    "/users/me": ["get", "patch"],
    "/users/me/password": ["patch"],
    "/users/me/email-verification": ["post"],
    "/users/email-verification/verify": ["post"],
    "/users/me/addresses": ["get", "post"],
    "/users/me/addresses/{addressId}": ["get", "patch", "delete"],
    "/users/me/addresses/{addressId}/default": ["patch"],
    "/categories": ["get", "post"],
    "/categories/slug/{slug}": ["get"],
    "/categories/{id}": ["get", "patch", "delete"],
    "/products": ["get", "post"],
    "/products/{id}": ["get", "patch", "delete"],
    "/products/{productId}/images": ["get", "post"],
    "/products/{productId}/images/{imageId}": ["get", "patch", "delete"],
    "/products/{productId}/images/{imageId}/primary": ["patch"],
    "/favorites": ["get", "post"],
    "/favorites/{productId}": ["delete"],
    "/cart": ["get", "delete"],
    "/cart/items": ["post"],
    "/cart/items/{productId}": ["patch", "delete"],
    "/orders": ["get", "post"],
    "/orders/{orderId}": ["get"],
    "/orders/{orderId}/cancel": ["post"],
    "/admin/dashboard": ["get"],
    "/admin/orders/{orderId}/status": ["patch"],
};

type JsonObject = Record<string, unknown>;

function isRecord(value: unknown): value is JsonObject {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function findReferences(value: unknown, path = "$"): string[] {
    if (Array.isArray(value)) {
        return value.flatMap((item, index) =>
            findReferences(item, `${path}[${index}]`),
        );
    }

    if (!isRecord(value)) {
        return [];
    }

    const refs: string[] = [];

    for (const [key, child] of Object.entries(value)) {
        if (key === "$ref" && typeof child === "string") {
            refs.push(`${path}.$ref=${child}`);
            continue;
        }

        refs.push(...findReferences(child, `${path}.${key}`));
    }

    return refs;
}

function getPathItem(
    document: JsonObject,
    path: string,
): JsonObject {
    const paths = document.paths;

    if (!isRecord(paths)) {
        throw new Error("Document has no paths object");
    }

    const pathItem = paths[path];

    if (!isRecord(pathItem)) {
        throw new Error(`Missing path item: ${path}`);
    }

    return pathItem;
}

async function fetchDocument(): Promise<JsonObject> {
    const response = await request(app).get("/api-docs.json");

    expect(response.status).toBe(200);

    return response.body as JsonObject;
}

describe("OpenAPI documentation", () => {
    it("serves the raw OpenAPI JSON document", async () => {
        const response = await request(app).get("/api-docs.json");

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("application/json");
        expect(response.body.openapi).toMatch(/^3\.1\./);
        expect(response.body.info).toMatchObject({
            title: "Nova API",
            version: "1.0.0",
        });
    });

    it("serves Swagger UI at /api-docs", async () => {
        const response = await request(app).get("/api-docs");

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("text/html");
        expect(response.text).toContain("swagger-ui");
        expect(response.text).toContain("Nova API Documentation");
    });

    it("serves Swagger UI initialization script", async () => {
        const response = await request(app).get(
            "/api-docs/swagger-ui-init.js",
        );

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain(
            "application/javascript",
        );
        expect(response.text).toContain("Nova API");
    });

    it("documents all 49 endpoints with the expected methods", async () => {
        const document = await fetchDocument();
        const paths = document.paths;

        if (!isRecord(paths)) {
            throw new Error("Document has no paths object");
        }

        const actualOperations: Record<string, string[]> = {};

        for (const [path, rawPathItem] of Object.entries(paths)) {
            if (!isRecord(rawPathItem)) {
                continue;
            }

            const methods = HTTP_METHODS.filter(
                (method) => method in rawPathItem,
            );

            if (methods.length > 0) {
                actualOperations[path] = methods;
            }
        }

        const operationCount = Object.values(actualOperations).reduce(
            (sum, methods) => sum + methods.length,
            0,
        );

        expect(operationCount).toBe(49);
        expect(Object.keys(actualOperations)).toHaveLength(32);
        expect(actualOperations).toEqual(EXPECTED_OPERATIONS);
    });

    it("resolves every reference in the served document and source spec", async () => {
        const document = await fetchDocument();

        expect(findReferences(document)).toEqual([]);

        const validated = await SwaggerParser.validate(
            resolve(process.cwd(), "docs/openapi/openapi.yaml"),
        );

        expect(validated.openapi).toBe("3.1.0");

        const apiPaths = validated.paths ?? {};
        let operationCount = 0;

        for (const pathItem of Object.values(apiPaths)) {
            for (const method of HTTP_METHODS) {
                if (pathItem && method in pathItem) {
                    operationCount += 1;
                }
            }
        }

        expect(operationCount).toBe(49);
    });

    it("declares the expected security requirements", async () => {
        const document = await fetchDocument();

        const health = getPathItem(document, "/health");
        const healthOperation = health.get as JsonObject;
        expect(healthOperation.security).toEqual([]);

        const login = getPathItem(document, "/auth/login");
        const loginOperation = login.post as JsonObject;
        expect(loginOperation.security).toEqual([]);

        const refresh = getPathItem(document, "/auth/refresh");
        const refreshOperation = refresh.post as JsonObject;
        expect(refreshOperation.security).toEqual([
            { refreshCookie: [] },
        ]);

        const logout = getPathItem(document, "/auth/logout");
        const logoutOperation = logout.post as JsonObject;
        expect(logoutOperation.security).toEqual([
            { refreshCookie: [] },
            {},
        ]);

        const me = getPathItem(document, "/users/me");
        const meGet = me.get as JsonObject;
        const mePatch = me.patch as JsonObject;
        expect(meGet.security).toEqual([{ bearerAuth: [] }]);
        expect(mePatch.security).toEqual([{ bearerAuth: [] }]);

        const adminDashboard = getPathItem(document, "/admin/dashboard");
        const dashboardGet = adminDashboard.get as JsonObject;
        expect(dashboardGet.security).toEqual([{ bearerAuth: [] }]);

        const products = getPathItem(document, "/products");
        const productsPost = products.post as JsonObject;
        expect(productsPost.security).toEqual([{ bearerAuth: [] }]);

        const components = document.components as JsonObject;
        const securitySchemes = components.securitySchemes as JsonObject;

        expect(securitySchemes).toMatchObject({
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
            },
            refreshCookie: {
                type: "apiKey",
                in: "cookie",
                name: "refreshToken",
            },
        });
    });
});
