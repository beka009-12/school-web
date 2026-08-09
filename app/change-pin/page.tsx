import { redirect } from "next/navigation";
import { ApiError } from "@/src/lib/api-error";
import { requirePinChangeUser } from "@/src/lib/auth";
import { getRoleHomePath } from "@/src/lib/auth-policy";
import { ChangePinForm } from "./change-pin-form";
import scss from "./page.module.scss";

export default async function ChangePinPage() {
  try {
    const user = await requirePinChangeUser();
    if (!user.mustChangePin) redirect(getRoleHomePath(user.role));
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
