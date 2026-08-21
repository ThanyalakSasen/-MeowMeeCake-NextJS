import { redirect } from "next/navigation";

export default function Home() {
  const role = "owner"; // TODO: session หรือ API

  if (role === "owner") {
    redirect("/owner/dashboard");
  } else if (role === "employee") {
    redirect("/employee/dashboard");
  } else {
    redirect("/login");
  }
}
