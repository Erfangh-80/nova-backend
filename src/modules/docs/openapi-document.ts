import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parse } from "yaml";

export type OpenApiDocument = Record<string, unknown>;

const ENTRY_FILE = fileURLToPath(
    new URL("../../../docs/openapi/openapi.yaml", import.meta.url),
);

const fileCache = new Map<string, unknown>();
const resolvedReferenceCache = new Map<string, unknown>();

function isRecord(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function loadYamlFile(filePath: string): unknown {
    const cached = fileCache.get(filePath);

    if (cached !== undefined) {
        return cached;
    }

    const text = readFileSync(filePath, "utf8");
    const parsed: unknown = parse(text);

    fileCache.set(filePath, parsed);

    return parsed;
}

function resolvePointer(
    document: unknown,
    pointer: string,
    ref: string,
): unknown {
    if (!pointer || pointer === "/") {
        return document;
    }

    const segments = pointer
        .replace(/^#/, "")
        .split("/")
        .slice(1)
        .map((segment) =>
            segment.replace(/~1/g, "/").replace(/~0/g, "~"),
        );

    let current: unknown = document;

    for (const segment of segments) {
        if (Array.isArray(current)) {
            const index = Number(segment);

            if (!Number.isInteger(index) || index < 0 || index >= current.length) {
                throw new Error(`Cannot resolve $ref "${ref}": invalid array index "${segment}"`);
            }

            current = current[index];
            continue;
        }

        if (!isRecord(current) || !(segment in current)) {
            throw new Error(`Cannot resolve $ref "${ref}": missing segment "${segment}"`);
        }

        current = current[segment];
    }

    return current;
}

function splitReference(ref: string): { filePart: string; pointerPart: string } {
    const hashIndex = ref.indexOf("#");

    if (hashIndex === -1) {
        return { filePart: ref, pointerPart: "" };
    }

    return {
        filePart: ref.slice(0, hashIndex),
        pointerPart: ref.slice(hashIndex),
    };
}

function resolveReference(
    ref: string,
    currentFile: string,
    stack: Set<string>,
): unknown {
    const { filePart, pointerPart } = splitReference(ref);
    const targetFile = filePart
        ? resolve(dirname(currentFile), filePart)
        : currentFile;
    const cacheKey = `${targetFile}${pointerPart || "#"}`;

    const cached = resolvedReferenceCache.get(cacheKey);

    if (cached !== undefined) {
        return cached;
    }

    if (stack.has(cacheKey)) {
        throw new Error(`Circular $ref detected: ${ref}`);
    }

    stack.add(cacheKey);

    try {
        const source = loadYamlFile(targetFile);
        const target = resolvePointer(source, pointerPart, ref);
        const resolved = resolveNode(target, targetFile, stack);

        resolvedReferenceCache.set(cacheKey, resolved);

        return resolved;
    } finally {
        stack.delete(cacheKey);
    }
}

function resolveNode(
    node: unknown,
    currentFile: string,
    stack: Set<string>,
): unknown {
    if (Array.isArray(node)) {
        return node.map((item) => resolveNode(item, currentFile, stack));
    }

    if (!isRecord(node)) {
        return node;
    }

    if (typeof node.$ref === "string") {
        const target = resolveReference(node.$ref, currentFile, stack);
        const siblingEntries = Object.entries(node).filter(
            ([key]) => key !== "$ref",
        );

        if (siblingEntries.length === 0) {
            return target;
        }

        if (!isRecord(target)) {
            throw new Error(
                `Cannot merge siblings into non-object $ref "${node.$ref}"`,
            );
        }

        return resolveNode(
            { ...target, ...Object.fromEntries(siblingEntries) },
            currentFile,
            stack,
        );
    }

    const resolved: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(node)) {
        resolved[key] = resolveNode(value, currentFile, stack);
    }

    return resolved;
}

let cachedDocument: OpenApiDocument | null = null;

export function getOpenApiDocument(): OpenApiDocument {
    if (cachedDocument === null) {
        const entry = loadYamlFile(ENTRY_FILE);
        const resolved = resolveNode(entry, ENTRY_FILE, new Set());

        if (!isRecord(resolved)) {
            throw new Error("docs/openapi/openapi.yaml must contain an object");
        }

        cachedDocument = resolved;
    }

    return cachedDocument;
}
