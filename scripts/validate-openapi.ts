import { resolve } from "node:path";

import SwaggerParser from "@apidevtools/swagger-parser";

const HTTP_METHODS = [
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "options",
    "head",
    "trace",
] as const;

async function main(): Promise<void> {
    const specPath = resolve(process.cwd(), "docs/openapi/openapi.yaml");
    const api = await SwaggerParser.validate(specPath);

    let operationCount = 0;

    for (const pathItem of Object.values(api.paths ?? {})) {
        if (!pathItem || typeof pathItem !== "object") {
            continue;
        }

        for (const method of HTTP_METHODS) {
            if (method in pathItem) {
                operationCount += 1;
            }
        }
    }

    console.log(
        `OpenAPI validation passed: version ${api.openapi}, ${Object.keys(api.paths ?? {}).length} paths, ${operationCount} operations`,
    );
}

main().catch((error: unknown) => {
    console.error("OpenAPI validation failed:", error);
    process.exitCode = 1;
});
