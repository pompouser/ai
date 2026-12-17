import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type AnswerRow = {
  id: string;
  question: string;
  mode: string;
  answer_text: string;
  covered: boolean;
  model_used: boolean;
  download_name: string | null;
  created_at: string;
};

export async function GET() {
  const rows = await sql<AnswerRow>(
    `select id, question, mode, answer_text, covered, model_used, download_name, created_at
     from answers
     order by created_at desc
     limit 20`,
  );
  return Response.json({ answers: rows }, { headers: { "cache-control": "no-store" } });
}
