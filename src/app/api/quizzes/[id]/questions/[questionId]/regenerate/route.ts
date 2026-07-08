import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Groq from "groq-sdk";
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string, questionId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "TEACHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, questionId } = await params;
    const body = await request.json();
    const { materialId } = body;

    const quiz = await prisma.quiz.findUnique({
      where: { id },
    });

    if (!quiz || quiz.teacherId !== (session.user as any).id) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.quizId !== id) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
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
You are an expert educational test generator. Generate a SINGLE quiz question to replace an existing one.
Subject: ${quiz.subject}
Topic: ${quiz.topic}
Difficulty: ${question.difficulty || quiz.difficulty}
Question Type: ${question.type}

${contextText ? `Source Material (Base your question strictly on this material):\n---\n${contextText}\n---\n` : ""}

You MUST return a strict JSON object with a single root property called "question". The object should match this exact format depending on the type (${question.type}):

For MCQ:
{ "question": { "type": "MCQ", "text": "...", "options": ["A", "B", "C", "D"], "correctAnswer": "Exact text of correct option", "explanation": "..." } }

For TRUE_FALSE:
{ "question": { "type": "TRUE_FALSE", "text": "...", "correctAnswer": "True" /* or "False" */, "explanation": "..." } }

For SHORT_ANSWER:
{ "question": { "type": "SHORT_ANSWER", "text": "...", "correctAnswer": "model answer / rubric", "explanation": "..." } }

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
            { role: "system", content: "You are a JSON-only API. You output nothing but valid JSON." },
            { role: "user", content: retryCount === 0 ? prompt : prompt + "\n\nCRITICAL: Your previous response was invalid JSON. DO NOT use markdown, output only raw JSON object { \"question\": {...} }." },
          ],
          model: modelName,
          temperature: 0.7,
        });

        rawResponse = chatCompletion.choices[0]?.message?.content || "";
        
        if (rawResponse.includes("```json")) {
          rawResponse = rawResponse.replace(/```json/g, "").replace(/```/g, "").trim();
        }

        parsedJson = JSON.parse(rawResponse);
        if (parsedJson && parsedJson.question && parsedJson.question.type === question.type) {
          break;
        } else {
          throw new Error("Invalid schema: missing question object or type mismatch");
        }
      } catch (e) {
        retryCount++;
        if (retryCount >= 2) {
          return NextResponse.json({ error: "Failed to regenerate a valid question. Try again." }, { status: 500 });
        }
      }
    }

    if (!parsedJson) {
      return NextResponse.json({ error: "Failed to generate valid question" }, { status: 500 });
    }

    const newQ = parsedJson.question;
    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: {
        text: newQ.text,
        options: newQ.type === "MCQ" ? JSON.stringify(newQ.options || []) : null,
        correctAnswer: newQ.correctAnswer,
        explanation: newQ.explanation || null,
      }
    });

    return NextResponse.json({ question: updatedQuestion }, { status: 200 });

  } catch (error: any) {
    console.error("Error regenerating question:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
