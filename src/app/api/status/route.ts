import { MODEL_KEY_ENV, SUPPORTED_EXTENSIONS, modelKey } from "@/lib/limits";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      modelConfigured: modelKey() !== "",
      modelKeyEnv: MODEL_KEY_ENV,
      supportedExtensions: SUPPORTED_EXTENSIONS,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
