import { redirect } from "next/navigation";
import { ApiError } from "@/src/lib/api-error";
import { requireUser } from "@/src/lib/auth";
import { ChangePinForm } from "./change-pin-form";
import scss from "./page.module.scss";

export default async function ChangePinPage() {
  try {
    const user = await requireUser({ allowPinChangeRequired: true });
    if (!user.mustChangePin) redirect(user.role === "ADMIN" ? "/admin" : "/");
  } catch (error: unknown) {
    if (error instanceof ApiError) redirect("/login");
    throw error;
  }

  return (
    <main className={scss.page}>
      <ChangePinForm />
    </main>
  );
}
