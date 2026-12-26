import { useEffect, useRef, useState } from "preact/hooks";

import { messageOf, signIn } from "./api.ts";

export function Login({ onDone }: { onDone: () => void }) {
  const password = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => password.current?.focus(), []);
  return (
    <form
      id="login"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await signIn(password.current?.value ?? "");
          onDone();
        } catch (err) {
          setError(messageOf(err));
          setBusy(false);
        }
      }}
    >
      <h1>torrentd</h1>
      <input name="username" autocomplete="username" value="torrentd" hidden />
      <label for="password">Password</label>
      <input
        id="password"
        ref={password}
        type="password"
        autocomplete="current-password"
        required
      />
      <p class="error" id="login-error" role="alert">
        {error}
      </p>
      <button class="main" disabled={busy}>
        Sign in
      </button>
    </form>
  );
}
