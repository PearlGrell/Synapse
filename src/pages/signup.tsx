import AuthForm from "@/components/synapse/auth-form";
import { getUser } from "@/lib/auth";
import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async ({ req }) =>
  getUser(req) ? { redirect: { destination: "/", permanent: false } } : { props: {} };

export default function Page() {
  return <AuthForm mode="signup" />;
}
