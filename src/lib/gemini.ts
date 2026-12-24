import { GoogleGenAI, Type } from "@google/genai";

export interface GeminiExtractedMCQ {
  question_number: number | null;
  question_text: string;
  options: { key: string; text: string }[];
  correct_option: string | null;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
  has_diagram: boolean;
  diagram_description: string | null;
  is_verified: boolean;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && !key.includes("your-gemini"));
}

/**
 * Extracts Sri Lankan GCE A/L Physics or Chemistry MCQs from a PDF buffer
 * using Google Gemini API (supports both text-based and scanned PDFs).
 */
export async function extractMcqsFromPdfBuffer(
  pdfBuffer: Buffer,
  subjectName: string
): Promise<GeminiExtractedMCQ[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes("your-gemini")) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = `You are an expert Sri Lankan GCE Advanced Level (A/L) ${subjectName} examiner and educational content parser.
Carefully inspect the attached PDF document (which may be text-based or scanned) and extract all Multiple Choice Questions (MCQs) present in it.

STRICT EXTRACTION RULES:
1. NEVER invent, fabricate, or hallucinate missing questions, options, or answers.
2. Preserve exact question numbers as shown in the PDF.
3. Preserve all mathematical expressions, physics equations, units, and chemical symbols/equations accurately using standard LaTeX inline math ($...$) where appropriate (e.g., $v = u + at$, $H_2SO_4$, $\\Delta H = -286\\text{ kJ mol}^{-1}$).
4. Extract all answer options (typically 1, 2, 3, 4, 5 in Sri Lankan A/L MCQs, or A, B, C, D, E). Keep the option keys clean ("1", "2", "3", "4", "5" or "A", "B", "C", "D", "E").
5. ONLY populate "correct_option" if an explicit answer key or marked answer exists in the PDF. If no answer key is present in the PDF, set "correct_option" to null and "is_verified" to false.
6. Only include "explanation" if an explanation is present in the PDF or if the answer key is explicitly given; otherwise leave it as an empty string "".
7. If a question references a diagram, graph, circuit, or chemical structure image, set "has_diagram" to true and provide a concise "diagram_description" describing what the diagram shows.
8. Estimate difficulty as "easy", "medium", or "hard" based on GCE A/L standards.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: pdfBuffer.toString("base64"),
            },
          },
          { text: prompt },
        ],
      },
    ],
    config: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question_number: { type: Type.INTEGER, nullable: true },
            question_text: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ["key", "text"],
              },
            },
            correct_option: { type: Type.STRING, nullable: true },
            explanation: { type: Type.STRING },
            difficulty: { type: Type.STRING },
            has_diagram: { type: Type.BOOLEAN },
            diagram_description: { type: Type.STRING, nullable: true },
            is_verified: { type: Type.BOOLEAN },
          },
          required: [
            "question_text",
            "options",
            "has_diagram",
            "is_verified",
          ],
        },
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(text) as GeminiExtractedMCQ[];
  return parsed.map((q) => ({
    question_number: q.question_number ?? null,
    question_text: q.question_text,
    options: Array.isArray(q.options) ? q.options : [],
    correct_option: q.correct_option || null,
    explanation: q.explanation || "",
    difficulty:
      q.difficulty === "easy" || q.difficulty === "hard" ? q.difficulty : "medium",
    has_diagram: Boolean(q.has_diagram),
    diagram_description: q.diagram_description || null,
    is_verified: Boolean(q.correct_option && q.is_verified),
  }));
}
