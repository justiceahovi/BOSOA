import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function Home() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect("/api/auth/signin")
  }

  if ((session.user as any).role === "TEACHER") {
    redirect("/teacher/dashboard")
  } else {
    redirect("/student/dashboard")
  }
}
