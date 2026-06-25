import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "TEACHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { subject, topic, difficulty, numQuestions, typeMix, materialId } = body;

    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { questions: true }
    });

    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    let contextText = "";
    if (materialId) {
      const material = await prisma.material.findUnique({
        where: { id: materialId }
      });
      if (material && material.teacherId === (session.user as any).id) {
        contextText = material.extractedText.slice(0, 15000);
      }
    }

    const prompt = `
You are an expert educational test generator. Generate a quiz about the following topic:
Subject: ${subject || quiz.subject}
Topic: ${topic || quiz.topic}
Difficulty: ${difficulty || quiz.difficulty}
Number of Questions: ${numQuestions || 5}

Question Type Mix Requirements:
${typeMix || "A mix of Multiple Choice, True/False, and Short Answer"}

${contextText ? `Source Material (Base your questions strictly on this material):\n---\n${contextText}\n---\n` : ""}

You MUST return a strict JSON object with a single root property called "questions". The array should contain objects matching this exact format:
{
  "questions": [
    {
      "type": "MCQ",
      "text": "...",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "Exact text of the correct option",
      "explanation": "..."
    },
    {
      "type": "TRUE_FALSE",
      "text": "...",
      "correctAnswer": "True" // or "False"
    },
    {
      "type": "SHORT_ANSWER",
      "text": "...",
      "correctAnswer": "model answer / rubric",
      "explanation": "..."
    }
  ]
}

DO NOT include markdown code blocks, do not include any conversational text. Return ONLY the raw JSON string.
`;

    const modelName = "llama-3.1-8b-instant";

    let rawResponse = "";
    let parsedJson = null;
    let retryCount = 0;

    while (retryCount < 2) {
      try {
        const chatCompletion = await groq.chat.completions.create({
          messages: [
            {
              role: "system",
              content: "You are a JSON-only API. You output nothing but valid JSON.",
            },
            {
              role: "user",
              content: retryCount === 0 ? prompt : prompt + "\n\nCRITICAL: Your previous response was invalid JSON. DO NOT use markdown like ```json, just output the raw JSON object { \"questions\": [...] }.",
            },
          ],
          model: modelName,
          temperature: 0.7,
        });

        rawResponse = chatCompletion.choices[0]?.message?.content || "";
        
        if (rawResponse.includes("```json")) {
          rawResponse = rawResponse.replace(/```json/g, "").replace(/```/g, "").trim();
        }

        parsedJson = JSON.parse(rawResponse);
        
        if (parsedJson && parsedJson.questions && Array.isArray(parsedJson.questions)) {
          break;
        } else {
          throw new Error("Invalid schema: missing questions array");
        }
      } catch (e) {
        console.error("Groq JSON parsing failed", e);
        retryCount++;
        if (retryCount >= 2) {
          return NextResponse.json({ error: "Failed to generate valid questions. Try again." }, { status: 500 });
        }
      }
    }

    if (!parsedJson) {
      return NextResponse.json({ error: "Failed to generate valid questions" }, { status: 500 });
    }

    const startingOrder = quiz.questions.length;

    const createdQuestions = [];
    for (let i = 0; i < parsedJson.questions.length; i++) {
      const q = parsedJson.questions[i];
      const validTypes = ["MCQ", "TRUE_FALSE", "SHORT_ANSWER"];
      if (!validTypes.includes(q.type)) continue;

      const created = await prisma.question.create({
        data: {
          quizId: id,
          type: q.type,
          text: q.text,
          options: q.type === "MCQ" ? JSON.stringify(q.options || []) : null,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation || null,
          difficulty: difficulty || quiz.difficulty,
          order: startingOrder + i,
        }
      });
      createdQuestions.push(created);
    }

    return NextResponse.json({ questions: createdQuestions }, { status: 200 });

  } catch (error: any) {
    console.error("Error generating questions:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
