"use client";

import { signOut } from "next-auth/react";

export default function LogoutButton() {
  return (
    <button 
      onClick={() => signOut({ callbackUrl: "/" })}
      className="text-red-600 hover:text-red-800 font-medium px-4 py-2"
    >
      Sign Out
    </button>
  );
}
