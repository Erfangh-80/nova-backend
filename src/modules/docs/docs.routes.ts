import { Router } from "express";
import type { RequestHandler } from "express";
import swaggerUi from "swagger-ui-express";

import { getOpenApiDocument } from "./openapi-document.js";

const SWAGGER_OPTIONS = {
    customSiteTitle: "Nova API Documentation",
};

export function createDocsRouter(): Router {
    const router = Router();
    const document = getOpenApiDocument();

    const uiHandler = swaggerUi.setup(document, SWAGGER_OPTIONS);

    const html = swaggerUi
        .generateHTML(document, SWAGGER_OPTIONS)
        .replace("<head>", '<head>\n  <base href="/api-docs/" />');

    const sendUi: RequestHandler = (_req, res) => {
        res.type("html").send(html);
    };

    router.get("/api-docs.json", (_req, res) => {
        res.status(200).json(document);
    });

    router.get("/api-docs", sendUi);
    router.get("/api-docs/", sendUi);

    router.use("/api-docs", swaggerUi.serve, uiHandler);

    return router;
}
