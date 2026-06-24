import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import mammoth from "mammoth";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const materials = await prisma.material.findMany({
    where: { teacherId: (session.user as any).id },
    orderBy: { uploadedAt: "desc" },
    select: { id: true, filename: true, fileType: true, uploadedAt: true, extractedText: true },
  });

  // Don't send the entire extracted text, just a preview
  const materialsWithPreview = materials.map(m => ({
    id: m.id,
    filename: m.filename,
    fileType: m.fileType,
    uploadedAt: m.uploadedAt,
    preview: m.extractedText.substring(0, 150) + (m.extractedText.length > 150 ? "..." : "")
  }));

  return NextResponse.json(materialsWithPreview);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const fileType = file.name.split('.').pop()?.toLowerCase() || '';
    const buffer = Buffer.from(await file.arrayBuffer());
    let extractedText = "";

    if (fileType === "pdf") {
      const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
      const pdfParse = pdfParseModule.default || pdfParseModule;
      const data = await pdfParse(buffer);
      extractedText = data.text;
    } else if (fileType === "docx") {
      const result = await mammoth.extractRawText({ buffer });
      extractedText = result.value;
    } else if (fileType === "txt") {
      extractedText = buffer.toString("utf-8");
    } else {
      return NextResponse.json({ error: "Unsupported file type. Only .pdf, .docx, and .txt are allowed." }, { status: 400 });
    }

    if (!extractedText.trim()) {
      return NextResponse.json({ error: "Could not extract text from file or file is empty." }, { status: 400 });
    }

    const material = await prisma.material.create({
      data: {
        teacherId: (session.user as any).id,
        filename: file.name,
        fileType: fileType,
        extractedText: extractedText.trim(),
      }
    });

    return NextResponse.json({ success: true, materialId: material.id });
  } catch (error: any) {
    console.error("Material upload error:", error);
    return NextResponse.json({ error: "Failed to process file: " + (error.message || "Unknown error") }, { status: 500 });
  }
}
