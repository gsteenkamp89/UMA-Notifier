"use client";

import { SignupForm } from "@/components/signup/SignupForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export default function SignupPage() {
  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-lg">
        <Card>
          <CardHeader>
            <CardDescription>
              Get Telegram notifications when you need to commit or reveal votes
              during active UMA voting rounds.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignupForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
