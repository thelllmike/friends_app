// Native builds use the regular "Continue with Google" Button; this web-only button renders nothing here.
export function GoogleWebButton(_: { ready: boolean; busy: boolean; onBlocked: () => void; onToken: (idToken: string) => void; onError: (e: unknown) => void }) {
  return null;
}
