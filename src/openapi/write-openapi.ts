import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { openApiDocument } from './document';

async function writeOpenApiDocument() {
    const outputPath = path.resolve(process.cwd(), process.argv[2] ?? 'openapi.json');

    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, JSON.stringify(openApiDocument, null, 2));

    const relativeOutputPath = path.relative(process.cwd(), outputPath) || outputPath;
    console.log(`[openapi]: Wrote ${relativeOutputPath}`);
}

writeOpenApiDocument().catch((error) => {
    console.error('[openapi]: Failed to write OpenAPI document', error);
    process.exit(1);
});
