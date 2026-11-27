import { redirect } from "next/navigation";

// Field Force Employees was merged into the Employee Directory.
export default function FieldForceEmployeesRedirect() {
  redirect("/employees");
}
