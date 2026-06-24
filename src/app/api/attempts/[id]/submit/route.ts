import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const studentId = (session.user as any).id;
    const resolvedParams = await params;
    const attemptId = resolvedParams.id;

    // Verify attempt belongs to student and is in progress
    const attempt = await prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        answers: {
          include: {
            question: true
          }
        }
      }
    });

    if (!attempt || attempt.studentId !== studentId) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Attempt already submitted" }, { status: 400 });
    }

    // Auto-grade MCQ and TRUE_FALSE answers
    let runningScore = 0;

    for (const answer of attempt.answers) {
      const question = answer.question;
      if (question.type === "MCQ" || question.type === "TRUE_FALSE") {
        const isCorrect = answer.studentAnswer === question.correctAnswer;
        if (isCorrect) {
          runningScore += 1;
        }

        await prisma.answer.update({
          where: { id: answer.id },
          data: { isCorrect }
        });
      } else if (question.type === "SHORT_ANSWER") {
        const prompt = `
You are an expert AI grader. Evaluate the following student's short answer against the provided question and model answer/rubric.
Question: ${question.text}
Model Answer/Rubric: ${question.correctAnswer}
Student's Answer: ${answer.studentAnswer}

Evaluate the student's answer based on correctness, completeness, and adherence to the rubric.
You MUST return a strict JSON object with this exact format:
{
  "score": 0.0,
  "feedback": "short explanation of grading decision"
}
DO NOT include markdown code blocks, do not include any conversational text. Return ONLY the raw JSON string.
`;

        const modelName = "llama-3.1-8b-instant";
        let aiGradeScore = 0;
        let aiGradeFeedback = "Failed to grade automatically.";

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
                  content: retryCount === 0 ? prompt : prompt + "\n\nCRITICAL: Your previous response was invalid JSON. DO NOT use markdown like \`\`\`json, just output the raw JSON object { \"score\": 0.0, \"feedback\": \"...\" }.",
                },
              ],
              model: modelName,
              temperature: 0.1,
            });

            let rawResponse = chatCompletion.choices[0]?.message?.content || "";
            if (rawResponse.includes("\`\`\`json")) {
              rawResponse = rawResponse.replace(/\`\`\`json/g, "").replace(/\`\`\`/g, "").trim();
            }

            const parsedJson = JSON.parse(rawResponse);
            if (typeof parsedJson.score === "number" && typeof parsedJson.feedback === "string") {
              aiGradeScore = parsedJson.score;
              aiGradeFeedback = parsedJson.feedback;
              break;
            } else {
              throw new Error("Invalid schema");
            }
          } catch (e) {
            console.error("Groq JSON parsing failed for grading", e);
            retryCount++;
          }
        }

        runningScore += aiGradeScore;

        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            aiGradeScore,
            aiGradeFeedback
          }
        });
      }
    }

    const maxScore = JSON.parse(attempt.questionOrder).length;

    // Mark as submitted and save partial score
    await prisma.attempt.update({
      where: { id: attemptId },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        score: runningScore,
        maxScore: maxScore
      }
    });

    return NextResponse.json({ success: true, score: runningScore, maxScore: maxScore });
  } catch (error) {
    console.error("Submit error:", error);
    return NextResponse.json({ error: "Submission failed" }, { status: 500 });
  }
}
